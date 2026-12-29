# Signetix

Signetix is a web based video calling application with real time Pakistan Sign Language (PSL) recognition built in. During a call, each person's webcam is read on their own device, their hand signs are recognized, and the recognized words appear as live captions for the other people in the call. On top of that core it ships a full messaging app: accounts, contacts, one to one chat, call history, presence, and settings.

The goal is simple to state and hard to do well: let a person who signs and a person who does not share the same video call and still understand each other.

## Table of contents

- [What it does](#what-it-does)
- [How the system fits together](#how-the-system-fits-together)
- [How the sign recognition works](#how-the-sign-recognition-works)
- [Technology stack](#technology-stack)
- [Repository layout](#repository-layout)
- [Running it locally](#running-it-locally)
- [Environment variables](#environment-variables)
- [Scripts and testing](#scripts-and-testing)
- [Deployment](#deployment)
- [Notes and gotchas](#notes-and-gotchas)
- [License](#license)

## What it does

- Real time video calls between registered users, with an incoming call dialog to accept or decline.
- Live PSL captions during a call. Recognition runs on each person's local camera, and every finalized sign is shared with the rest of the call, so you see the other person's signs captioned on their tile.
- Text to speech for recognized signs, and English or Urdu caption and speech output based on the signed in user's language setting.
- A standalone recognition test page that uses only the local camera, with no call attached, for quickly trying the model.
- Accounts with login by phone number or email, JWT access and refresh tokens, and email one time password verification.
- Chat with text and image or video attachments, message reactions, forward, edit, delete, pin, and read receipts.
- Contacts, per user online presence, report and block, call history, and opt in web push notifications.
- Settings for light or dark theme, caption and speech language, profile name and status, and profile picture upload.

## How the system fits together

Three processes run side by side. Each one has a single clear job.

```text
Browser (frontend, Vite dev server on port 5173)
  |
  |  REST over HTTP        ->  backend API (port 8080)        accounts, chat, contacts, settings, call history
  |  Socket.io             ->  backend API (port 8080)        call signaling, chat relay, presence
  |  WebSocket             ->  ML inference server (port 8000) sends hand features, receives recognized words
  |  WebRTC (via VideoSDK) ->  VideoSDK cloud                  the actual audio and video of the call
```

- The browser talks to the backend for everything that needs to be stored or routed between users.
- The live audio and video of the call are carried by VideoSDK over WebRTC, not by our own servers.
- The sign recognition is its own Python service. The browser extracts hand landmarks locally and streams small numeric feature vectors to it, and the service streams back recognized words.

Keeping recognition in a separate service means the heavy machine learning work never blocks the web API, and the call itself keeps working even if the recognition service is down. In that case you simply do not get captions.

## How the sign recognition works

This is the heart of the project, so here is the full pipeline from a raw camera frame to a caption.

### 1. Hand landmarks

Each video frame is passed through MediaPipe Tasks HandLandmarker, which returns 21 landmark points per hand (up to two hands) as x, y, z coordinates. In the browser this runs as WebAssembly so it happens on the user's own machine. The same landmark model is also available on the Python side for processing recorded clips during training.

### 2. Per frame feature vector (158 numbers)

Landmarks on their own are noisy and camera dependent, so each frame is turned into a fixed length feature vector:

- For one hand: 21 landmarks times 3 coordinates gives 63 values, plus 15 inter joint angles computed from the finger bone vectors, for 78 values per hand.
- A full frame holds two hand slots, a left slot and a right slot, assigned by the detected handedness. Each slot is 78 values.
- Two presence flags are appended, one per slot, marking whether that hand was actually seen.
- Total: 78 plus 78 plus 2, which is 158 values per frame.

The joint angles give the model scale and rotation robustness, while the raw coordinates keep the location of the sign. The browser feature builder and the Python feature builder are kept byte for byte identical and are checked by a parity test, because any drift between training and serving would quietly wreck accuracy.

### 3. Turning clips into training samples

Training clips are long recordings where a signer repeats one sign many times, with a short rest between repetitions where both hands drop. The pipeline segments each clip on those rest gaps: a run of frames with no hand detected that lasts at least half a second closes the current sign. Short dropouts do not split a sign. Each resulting span is kept only if it is long enough, short enough, and has hands present in a reasonable fraction of its frames. This turns a handful of long clips per word into many clean samples.

### 4. Sequence normalization and the model

Every variable length span is linearly resampled to a fixed 30 time steps, so the model always sees the same shape. The classifier is a compact bidirectional LSTM built with Keras 3 on TensorFlow, with a normalization layer baked into the model and adapted on the training split only, so the preprocessing is identical at training and inference time. A dilated temporal convolution variant is also included and selectable.

Training uses a grouped split, where whole clips are assigned to train, validation, or test so that no clip leaks across splits, and every word appears in each split. Augmentation is applied on the fly: horizontal mirroring with a left and right hand swap, scaling, translation, time warping, and small coordinate noise. This is why training accuracy reads lower than validation accuracy; training is measured on a heavily augmented stream while validation and test are clean.

### 5. Streaming recognition during a call

At call time the recognizer is fed frames one at a time and emits one word per completed sign. It works like this:

- While a hand is present, features accumulate and per frame movement is tracked.
- A sign is finalized when the hands drop for at least half a second (the natural end of a sign), or when an optional motion settle timer decides the hands have gone still, or when a maximum length is reached.
- Before a finalized span is allowed to become a caption, it must pass several gates: a peak movement gate that rejects a span where the hand barely moved, a confidence floor, a margin gate that requires a clear gap between the top two predictions, and a dedicated none class that absorbs transition and junk spans so they are dropped instead of guessed. Softmax outputs are temperature calibrated so those thresholds mean what they say. A short duplicate suppression window stops a single sign from being captioned twice.

These gates exist because the hardest problem in streaming recognition is not classifying a clean sign, it is refusing to classify the messy moments between signs.

### 6. Feature streaming instead of video

Rather than send webcam images to the server, the browser does the landmark extraction itself and sends only the 158 number feature vector per frame, which is roughly one kilobyte of JSON. This cuts the uplink per frame by a large factor compared to sending JPEG frames, removes the per frame image work from the shared server so several participants no longer compete for one CPU, and guarantees the exact same feature pipeline on both ends.

### Current model and vocabulary

The model in use recognizes 20 words and phrases plus a none class, is trained on three signers, and reaches about 97.5 percent accuracy on a held out test split. The vocabulary is:

congratulations, excuse me, good bye, good morning, hello, how are you, how can i help you, yes, thank you, welcome, doesnt matter, dont touch, have a nice day, have you eaten, how do you feel, how long, i am learning sign language, lets go to a restaurant, see you later, what.

One honest caveat: the held out test is made of unseen clips from the same signers, so accuracy for a brand new person will be lower. Adding more signers is the durable way to close that gap.

## Technology stack

### Frontend

- React 19 with TypeScript, built by Vite.
- Tailwind CSS v4 for styling, with hand authored shadcn style components on top of Radix primitives.
- TanStack Query for server state and caching.
- Socket.io client for signaling, chat, and presence.
- VideoSDK React SDK for the WebRTC audio and video.
- MediaPipe Tasks Vision for in browser hand tracking.
- lucide-react for icons, sonner for toasts, react-router for routing.

### Backend

- Node.js with Express 5.
- MongoDB with Mongoose. The app uses transactions, so the database must support them.
- Socket.io for call signaling, a chat activity relay, and presence.
- JSON Web Tokens for auth, with bcrypt for password hashing.
- Resend for transactional email (the one time password messages).
- Cloudinary for profile picture and chat media uploads.
- web-push for browser push notifications.
- helmet, express-rate-limit, a CORS allow list, and a request sanitizer for security hardening.
- A factory, service, and controller structure, with pino for logging.

### Machine learning service

- Python 3.11 or 3.12. TensorFlow and MediaPipe do not support newer Python versions yet.
- TensorFlow 2.18 with Keras 3 for the sequence model.
- MediaPipe 0.10 for hand landmarks.
- OpenCV for video decoding and NumPy for the numeric work.
- scikit-learn for splitting and metrics, matplotlib for the sanity plots, tqdm for progress bars.
- FastAPI and uvicorn for the WebSocket inference server.

## Repository layout

```text
Signetix/
  ml/                 Python recognition pipeline: training scripts and the real time inference server
  frontend/           React and TypeScript web app
  backend/            Node, Express, Socket.io, and MongoDB API
  scripts/            PowerShell helpers to build, start, and stop the Docker stack
  docker-compose.yml  the three service local Docker stack
  Signetix.exe        one click Windows launcher for the Docker stack
  README.md           this file
```

Inside `ml/` the important pieces are `config.py` for all constants, `src/feature_builder.py` for the landmark to feature conversion, `src/segmentation.py` and `src/dataset_builder.py` for building the dataset, `src/train.py` and `src/evaluate.py` for training and scoring, `src/realtime_recognizer.py` for the streaming logic, and `src/inference_server.py` for the WebSocket server.

## Running it locally

You can bring the whole stack up at once with Docker, which is the quickest way to see the app running, or start each service by hand as described below, which is better while you are developing one of them.

### Run the whole stack with Docker

This runs the backend, ML, and frontend as three containers from one Docker Compose file. The database is not containerized; the backend keeps using the MongoDB Atlas connection string in `backend/.env`, so Atlas Network Access must allow this machine. You need Docker Desktop installed, and ports 5173, 8080, and 8000 free, so stop any locally running frontend, backend, or ML service first.

For a one click start, double click `Signetix.exe` in the repository root. It starts Docker Desktop if it is not already running, builds the three images on the first run, waits until all three services report healthy, and opens the app at `http://localhost:5173`. Run `Signetix.exe --stop` to bring the stack down.

The same actions are available from PowerShell under `scripts/`:

- `scripts\up.ps1` builds and starts the stack, waits for health, then prints the URLs.
- `scripts\down.ps1` stops and removes the containers.
- `scripts\logs.ps1` follows the logs. Add `-Service backend`, `ml`, or `frontend` to follow one service.
- `scripts\status.ps1` shows the container and health state.
- `scripts\rebuild.ps1` rebuilds the images without the cache.
- `scripts\build-launcher.ps1` recompiles `Signetix.exe` from `scripts/launcher/Signetix.cs`.

Or drive Docker Compose directly:

```bash
docker compose up -d --build
```

The frontend is published on `http://localhost:5173`, the backend on `http://localhost:8080`, and the ML service on `http://localhost:8000`. Because the frontend reads its `VITE_` values at build time, rebuild its image after changing any of them.

### Prerequisites

- Node.js 20 or newer.
- Python 3.11 or 3.12 for the recognition service.
- A MongoDB database that supports transactions. MongoDB Atlas works out of the box, and a local server works if it is configured as a replica set. A plain standalone MongoDB will fail on signup.
- A VideoSDK account token, which is required to place calls. You can get one from the VideoSDK dashboard.

Start the three services in this order: backend, then the ML service, then the frontend.

### 1. Backend

```bash
cd backend
npm install
cp .env.example .env
# edit .env and fill in MongoDB, JWT secrets, and any optional services you want
npm run dev
```

The API comes up on `http://localhost:8080`.

### 2. ML inference service

```bash
cd ml
# create the virtual environment with Python 3.11 or 3.12
python -m venv .venv

# activate it
.venv\Scripts\activate       # Windows
# source .venv/bin/activate  # macOS or Linux

pip install -r requirements.txt
python -m uvicorn src.inference_server:app --app-dir . --host 0.0.0.0 --port 8000
```

The service listens on `ws://localhost:8000/ws` and exposes a health check at `http://localhost:8000/health`.

If you only want to serve an existing model and not train, `requirements-serve.txt` is a slimmer install. The server needs a trained model present in `ml/models/`. If you have the clip dataset under `ml/dataset/`, you can build one by running `python src/dataset_builder.py`, then `python src/train.py`, then `python src/evaluate.py`. If there is no model and no ML service running, the calls and the rest of the app still work, you just do not get captions.

### 3. Frontend

```bash
cd frontend
npm install --legacy-peer-deps
cp .env.example .env.local
# edit .env.local and set VITE_VIDEOSDK_TOKEN
npm run dev
```

The app opens on `http://localhost:5173`. The `--legacy-peer-deps` flag is needed because React 19 is ahead of one dependency's declared peer range.

## Environment variables

### Backend (`backend/.env`)

| Variable | Purpose |
| --- | --- |
| `PORT` | API port, 8080 by default |
| `NODE_ENV` | `development` or `production` |
| `MONGO_DB_URL` | MongoDB connection string |
| `JWT_SECRET_ACCESS_TOKEN_SECRET_KEY_ENCRYPTED` | base64 secret for access tokens |
| `JWT_SECRET_REFRESH_TOKEN_SECRET_KEY` | base64 secret for refresh tokens |
| `JWT_ACCESS_TOKEN_EXPIRATION_IN_DAYS` | access token lifetime in days |
| `JWT_REFRESH_TOKEN_EXPIRATION_IN_DAYS` | refresh token lifetime in days |
| `CORS_ALLOWED_ORIGINS` | comma separated allow list. In production an empty list blocks cross origin requests |
| `CLOUDINARY_*` | Cloudinary credentials and folders for uploads |
| `RESEND_API_KEY`, `RESEND_FROM_EMAIL` | Resend key and a from address on a Resend verified domain, for OTP email |
| `VAPID_PUBLIC_KEY`, `VAPID_PRIVATE_KEY`, `VAPID_SUBJECT` | web push keys. Generate with `npx web-push generate-vapid-keys` |

Cloudinary, Resend, and web push are optional. If their variables are unset, those features degrade gracefully instead of crashing. The Twilio and AWS variables are legacy and inactive.

### Frontend (`frontend/.env.local`)

| Variable | Purpose |
| --- | --- |
| `VITE_API_BASE_URL` | API base path, `/api` by default |
| `VITE_API_PROXY_TARGET` | where the dev server proxies `/api`, usually the backend URL |
| `VITE_SOCKET_URL` | Socket.io server URL |
| `VITE_VIDEOSDK_TOKEN` | VideoSDK token, required to place calls |
| `VITE_PSL_WS_URL` | WebSocket URL of the recognition service |
| `VITE_RECOGNITION_FPS` | how many frames per second to send for recognition |
| `VITE_RECOGNITION_FRAME_WIDTH` | width the camera frame is downscaled to before landmark extraction |
| `VITE_PSL_WASM_BASE_URL` | where to load the MediaPipe WebAssembly runtime from |
| `VITE_PSL_HAND_MODEL_URL` | where to load the hand landmark model from |

### ML service (`ml/config.py` and environment)

Most ML settings live in `ml/config.py`. A few can be overridden by environment variables, including `PSL_MODEL_VARIANT` to choose which trained model to serve, `PSL_INFERENCE_DEBUG` to print per span diagnostics, and `PSL_SETTLE_ENABLE` to switch the motion settle finalizer on.

## Scripts and testing

Frontend:

- `npm run dev` runs the dev server.
- `npm run build` type checks and builds for production.
- `npm run test` runs the Vitest unit tests, which include the browser and Python feature parity check.
- `npm run lint` runs oxlint.

Backend:

- `npm run dev` runs the API with nodemon and reloads on change.
- `npm start` runs it once with plain node.

ML:

- `python src/dataset_builder.py` builds the feature dataset from the clips (this is the slow step).
- `python src/train.py` trains and saves the model.
- `python src/evaluate.py` reports per word accuracy and a confusion matrix.
- `python src/realtime_demo.py` runs the recognizer on a video, a self test, or a webcam.

## Deployment

The project is designed to run as three independently deployable parts. A typical setup puts the frontend on a static host such as Vercel, the backend on a Node host such as Render, the database on MongoDB Atlas, and the recognition service in a container, for which a `Dockerfile` is included under `ml/`. The frontend, backend, and recognition service each read their own environment variables, so the only thing to keep in sync is the set of URLs that point them at each other.

## Notes and gotchas

- Use a real browser window over `http://localhost` for the camera. An embedded or in editor preview browser, or a plain LAN IP address, can cause the camera request to hang or be blocked.
- Only one application can hold the camera at a time. If video will not start, close anything else using the webcam.
- The access token lasts a day by default. If the Socket.io connection stops working after being left open a long time, logging out and back in mints a fresh token.
- Install the frontend with `--legacy-peer-deps`. A normal install can fail on the React 19 peer range.
- Keep the Python version at 3.11 or 3.12 for the ML service. TensorFlow and MediaPipe do not support 3.13 or newer yet.

## License

MIT. Authored by Daniyal.

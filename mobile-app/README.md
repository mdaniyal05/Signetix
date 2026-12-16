# Signetix Mobile (React Native)

Native mobile client for Signetix, the Pakistan Sign Language video call app. It reaches
feature parity with the web app (`frontend/`) over time, reusing the framework-agnostic
TypeScript core and talking to the same Node backend and Python recognition server.

Bare React Native 0.86 + TypeScript. UI/UX mirrors the web app: the shadcn token palette,
the crest logo, and the card-based auth screens, dark by default.

## Structure

- `src/config/env.ts` — backend REST base URL, Socket.io URL, the VideoSDK token, and the PSL
  recognition WebSocket URL (`PSL_WS_URL`) + capture tuning (`RECOGNITION_FPS`).
- `src/config/secrets.ts` — the VideoSDK JWT (gitignored; copy from `secrets.example.ts`).
- `src/types/api.ts` — auth DTOs shared in shape with the web.
- `src/api/` — `client.ts` (fetch client: bearer token, single-flight refresh on 401),
  `auth.ts`, `otp.ts`, `users.ts` (lookup by phone), `contacts.ts` (list/set/remove).
- `src/lib/videosdk.ts` — VideoSDK room create/validate (`/v2/rooms`).
- `src/auth/` — `session-storage.ts` (AsyncStorage + sync in-memory cache),
  `AuthContext.tsx` (login/signup/logout, hydrate-on-start).
- `src/realtime/` — `SocketContext.tsx` (one authenticated Socket.io connection),
  `PresenceContext.tsx` (online-user tracking, `isOnline`),
  `CallSignalingContext.tsx` (outgoing/incoming call signaling + the incoming-call dialog).
- `src/hooks/` — `useContacts.ts` (load/add/remove contacts for the signed-in user),
  `usePslRecognition.ts` (owns the recognition WebSocket: capped-backoff reconnect, the
  `parseServerMessage` + reducer, and `sendFrame(base64, t)`).
- `src/lib/` — the reused framework-agnostic recognition core, ported byte-identical from the web:
  `psl-features.ts` (158-dim feature math), `recognition-state.ts` (message parse + transcript/
  isSigning reducer), `psl-translations.ts` (English/Urdu labels). Parity-tested under
  `src/lib/__tests__/` against the Python `feature_builder` fixture (Jest).
- `src/components/recognition/` — `CaptionBar` (overlay pill) and `RecognitionStatus`
  (connection + signing badges), RN ports of the web components.
- `src/navigation/` — `RootNavigator.tsx` (hydrate splash, Auth stack vs App stack),
  `navigationRef.ts` (navigate to the call from outside a screen).
- `src/theme/` — color tokens, radius tokens, and the `ThemeProvider`/`useTheme` layer.
- `src/components/ui/` — `Button`, `TextField`, `Card`, `Logo`, `Avatar` primitives.
- `src/screens/` — `auth/{Login,Signup,VerifyEmail}Screen.tsx`, `HomeScreen.tsx`,
  `ContactsScreen.tsx`, `CallScreen.tsx` (VideoSDK room: participant grid + mic/camera/leave),
  `RecognitionScreen.tsx` (standalone PSL recognition: VisionCamera preview, snapshot capture,
  live captions + transcript).

## Secrets

Calling needs a VideoSDK token. Copy `src/config/secrets.example.ts` to
`src/config/secrets.ts` and set `VIDEOSDK_TOKEN` to a valid VideoSDK JWT (the same token the
web app uses in `frontend/.env`). `secrets.ts` is gitignored; `env.ts` re-exports the token and
`hasVideoSdkToken()` guards the call buttons.

## Recognition (standalone screen)

The Recognition screen streams camera frames to the Python server, which runs MediaPipe +
the classifier and streams captions back (the JPEG path — the phone does no on-device ML yet).
VisionCamera `takeSnapshot` produces a JPEG **file path**; the frame is read into base64 in pure
JS via `fetch("file://" + path)` → `.blob()` → `FileReader.readAsDataURL`, then sent as
`{type:"frame", data, t}` over `PSL_WS_URL`. An app-local native module was tried first but **cannot
expose its methods under RN 0.86 New Architecture** (an app-local Java TurboModule needs a generated
C++ JSI spec that app codegen does not emit), so the pure-JS read is the deliberate choice — no
native code. VisionCamera is pinned to `4.7.3` and frame processors are disabled in
`android/gradle.properties` (the JPEG path needs neither worklets nor a frame processor).

Known limitation: VisionCamera writes a unique JPEG per snapshot to the cache dir and its snapshot
`path` option is a directory (no fixed-filename overwrite), and pure JS cannot delete files, so the
cache grows (~1 MB/s at 10 fps) during a session. Bounded by OS cache eviction; it disappears when
recognition moves on-device (landmarks extracted in-process, no file writes). See `../docs/PLAN.md`
§9.7.

## Dev loop (physical Android device over USB)

The device reaches the backend and Metro through adb reverse, so `localhost` works on device.

```sh
adb reverse tcp:8080 tcp:8080   # backend REST + Socket.io
adb reverse tcp:8081 tcp:8081   # Metro
adb reverse tcp:8000 tcp:8000   # Python PSL recognition WebSocket
node ../backend/server/server.js
# recognition server: from ../ml, .venv/Scripts/python -m uvicorn src.inference_server:app --app-dir . --host 0.0.0.0 --port 8000
npm start
npm run android
```

The debug build allows cleartext traffic, so `http://localhost:8080` is reachable on device.
On Windows (no Watchman) `metro.config.js` block-lists the native build dirs so Metro's file
watcher does not crash on transient CMake temp dirs during a gradle build.

## Build status

See `../docs/PLAN.md` section 9 for the staged, one-feature-at-a-time build order and the
Definition of Done per step.

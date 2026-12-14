# Signetix Mobile (React Native)

Native mobile client for Signetix, the Pakistan Sign Language video call app. It reaches
feature parity with the web app (`frontend/`) over time, reusing the framework-agnostic
TypeScript core and talking to the same Node backend and Python recognition server.

Bare React Native 0.86 + TypeScript. UI/UX mirrors the web app: the shadcn token palette,
the crest logo, and the card-based auth screens, dark by default.

## Structure

- `src/config/env.ts` — backend REST base URL and Socket.io URL.
- `src/types/api.ts` — auth DTOs shared in shape with the web.
- `src/api/` — `client.ts` (fetch client: bearer token, single-flight refresh on 401),
  `auth.ts`, `otp.ts`, `users.ts` (lookup by phone), `contacts.ts` (list/set/remove).
- `src/auth/` — `session-storage.ts` (AsyncStorage + sync in-memory cache),
  `AuthContext.tsx` (login/signup/logout, hydrate-on-start).
- `src/realtime/` — `SocketContext.tsx` (one authenticated Socket.io connection),
  `PresenceContext.tsx` (online-user tracking, `isOnline`).
- `src/hooks/` — `useContacts.ts` (load/add/remove contacts for the signed-in user).
- `src/navigation/` — `RootNavigator.tsx` (hydrate splash, Auth stack vs App stack).
- `src/theme/` — color tokens, radius tokens, and the `ThemeProvider`/`useTheme` layer.
- `src/components/ui/` — `Button`, `TextField`, `Card`, `Logo`, `Avatar` primitives.
- `src/screens/` — `auth/{Login,Signup,VerifyEmail}Screen.tsx`, `HomeScreen.tsx`,
  `ContactsScreen.tsx`.

## Dev loop (physical Android device over USB)

The device reaches the backend and Metro through adb reverse, so `localhost` works on device.

```sh
adb reverse tcp:8080 tcp:8080   # backend REST + Socket.io
adb reverse tcp:8081 tcp:8081   # Metro
node ../backend/server/server.js
npm start
npm run android
```

The debug build allows cleartext traffic, so `http://localhost:8080` is reachable on device.
On Windows (no Watchman) `metro.config.js` block-lists the native build dirs so Metro's file
watcher does not crash on transient CMake temp dirs during a gradle build.

## Build status

See `../docs/PLAN.md` section 9 for the staged, one-feature-at-a-time build order and the
Definition of Done per step.

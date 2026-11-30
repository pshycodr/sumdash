# Sumdash

An offline Android math practice game. One problem appears at a time with a timer and an on-screen keypad. Instant right/wrong feedback, detailed session reports, and a daily practice streak.

Everything runs on the device: no backend, no network requests, no analytics.

## Prerequisites

- **Bun** (`>= 1.4.0`) — package manager and script runner
- **Node.js** — kept installed for Capacitor CLI tooling if needed
- **JDK 21** — required by Android Gradle Plugin 8.13 / Capacitor 8
- **Android Studio & Android SDK** — with `ANDROID_HOME` set and platform SDK 36

## Development

```bash
bun install
bun run dev
```

## Quality Checks

```bash
bun run typecheck
bun run lint
bun run format:check
bun run test
```

## Building the Android Debug APK

```bash
bun run android:apk
```

The debug APK is written to:

`android/app/build/outputs/apk/debug/app-debug.apk`

To install on a connected device over ADB:

```bash
adb install -r android/app/build/outputs/apk/debug/app-debug.apk
```

## Release Signing (Local Only)

Do **not** commit keystores or `keystore.properties` to git. To build a signed release APK/AAB locally:

1. Generate a local upload keystore outside the repo (or keep it gitignored):
   ```bash
   keytool -genkey -v -keystore sumdash-release.keystore -alias sumdash -keyalg RSA -keysize 2048 -validity 10000
   ```
2. Configure `signingConfigs.release` in `android/app/build.gradle` reading from a gitignored `keystore.properties` file.
3. Run `bun run android:sync && cd android && ./gradlew assembleRelease`.

## Renaming

The placeholder app name and Android application ID (`com.pshycodr.sumdash`) live in `src/constants/app.ts` and `capacitor.config.ts`.

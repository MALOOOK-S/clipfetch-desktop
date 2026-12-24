# Clipfetch Mobile (Android APK & PWA)

Clipfetch's UI is fully mobile-responsive (touch-friendly layout, mobile navigation, responsive Arcade games, EN/AR RTL + 72 languages, and PWA support).

> Note on local download engine: Android apps cannot bundle Windows `.exe` binaries (`yt-dlp.exe` / `ffmpeg.exe`). On Android, Clipfetch works as a full mobile companion app linked to your Google AI Studio site (`clipfetch1.ai.studio`), Arcade games, history/sync, and PWA — and can connect to a remote backend API if you deploy one later.

## Option 1: Install Instantly on Android as a PWA (No SDK Needed)
1. Host the `dist/` folder (or open your `clipfetch1.ai.studio` URL on Chrome for Android).
2. Tap the browser menu (`⋮`) → **Add to Home screen / Install app**.
3. Clipfetch launches fullscreen with its icon and theme color (`#c7e538`).

## Option 2: Build a Real `.apk` Automatically via GitHub Actions (No Local Android Studio Needed)
1. Push this folder to a GitHub repository.
2. Open the **Actions** tab → run **Build Clipfetch Android APK** (`.github/workflows/build-android-apk.yml`).
3. Download **`Clipfetch-Android-APK` (`app-debug.apk`)** from the workflow artifacts and install it on your phone!

## Option 3: Build `.apk` Locally on Windows
Install **JDK 17** and **Android Studio / Android SDK**, then run:
```powershell
cd d:\CLIPFETCH-DESKTOP
npm install --no-save @capacitor/core @capacitor/cli @capacitor/android
npm run build
npx cap add android
npx cap sync android
cd android
.\gradlew.bat assembleDebug
```
The built APK will appear at:
`d:\CLIPFETCH-DESKTOP\android\app\build\outputs\apk\debug\app-debug.apk`

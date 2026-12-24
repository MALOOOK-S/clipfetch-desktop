# Privacy Policy — Clipfetch

**Effective Date:** December 25, 2026

Clipfetch is designed as a **local-first** application. Your privacy comes first.

## 1. Data Stored Locally
All application data is stored locally on your device inside the Electron user data directory:
- Preferences (theme, scene, language, download folder, format presets)
- Download history metadata (titles, URLs, format labels, timestamps)
- Arcade mini-game high scores
- Saved browser cookie profiles / imported `cookies.txt` copies
- Encrypted local account credentials (hashed using salted `scrypt`; plaintext passwords are never stored)

## 2. Cookies & Credentials
When you import a `cookies.txt` file or choose a browser profile, those cookies stay strictly on your computer and are passed solely to your local `yt-dlp` process when fetching media. Clipfetch never uploads your cookies or passwords to any external server.

## 3. Google Sign-In & Web Sync
When you choose **Continue with Google in Browser**, Clipfetch opens your default web browser to your configured Clipfetch Web App (`https://clipfetch1.ai.studio`). Authentication happens directly with Google in your browser. If you opt into the local callback sync (`127.0.0.1`), only your public profile info (name, email, avatar URL) and chosen app preferences/history metadata are synced back to your desktop app.

## 4. No Tracking or Telemetry
Clipfetch does not sell personal data, inject ads, or send background analytics/telemetry to third parties.

## 5. Your Control
You can clear your download history, delete saved cookie profiles, or sign out and remove your local session at any time inside the app.

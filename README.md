# Clipfetch Desktop & Mobile

A fast, modern, local-first media downloader built with **Electron + React + Vite**, powered by **`yt-dlp`** and **`FFmpeg`**, featuring **72 languages (EN/AR RTL first)**, live animated scenes, **6 playable Arcade mini-games**, persistent **Sign-In & Cookies Profiles**, and seamless **Google Sign-In / Web Sync** with [`clipfetch1.ai.studio`](https://clipfetch1.ai.studio).

## Features
- **Single Link, Playlist & Bulk Links (10+)** downloader modes
- **Format Inspector**: up to 8K/4K/1080p video, audio-only (`MP3`, `FLAC`, `WAV`, `M4A`, `OPUS`), **Clip Trim** via FFmpeg, **SponsorBlock**, **FFmpeg loudnorm** audio balance, subtitles embed or `.srt` only
- **Queue Balance Meter** with live progress, speed, ETA, cancel, retry, and reveal-in-folder
- **Persistent Sign-In & Saved Cookies Profiles** (local encrypted `scrypt` accounts, Google Sign-In via default browser + loopback callback, optional direct OAuth 2.0 + PKCE, saved cookie presets, and auto-fallback when Chrome locks cookies)
- **72 World Languages** with **English** and **Arabic (RTL)** pinned first
- **Clipfetch Arcade (`Ctrl+G`)**: Neon Snake, Flappy Fetch, Brick Breaker, 2048 Neon, Memory Match, and Tic-Tac-Toe
- **Legal & Policies Center**: Built-in Terms of Service, Privacy Policy, Copyright/DMCA Notice, and Open-Source Licenses
- **Mobile-Responsive PWA & Android APK Workflow** (via Capacitor + GitHub Actions)

## Downloads
Check the **[Releases](../../releases)** page for:
- `Clipfetch-Setup-2.0.0.exe` — Windows Installer (NSIS)
- `Clipfetch-Desktop-2.0.0.exe` — Windows Portable single-file executable
- `app-debug.apk` — Android APK (built automatically via GitHub Actions)

## Local Development
```bash
npm install
npm run build
npm start
```

## Build Windows Installer & Portable EXE
```bash
npm run build:all
```

## License
Released under the [MIT License](LICENSE). See [PRIVACY.md](PRIVACY.md) and [TERMS.md](TERMS.md).

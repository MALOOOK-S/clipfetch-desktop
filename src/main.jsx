import React from 'react';
import { createRoot } from 'react-dom/client';
import { initPlatformBridge } from './lib/platformBridge';
import App from './App';
import './styles/app.css';

// Initialize native Android bridge (youtubedl-android + FFmpeg) when running inside APK
initPlatformBridge();

// Register PWA service worker on web/mobile builds (skipped on Electron file://)
if ('serviceWorker' in navigator && window.location.protocol.startsWith('http')) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('./sw.js').catch(() => {});
  });
}

createRoot(document.getElementById('root')).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>
);

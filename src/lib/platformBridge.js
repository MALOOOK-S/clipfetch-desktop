// Unified bridge:
// - On Windows Electron: window.clipfetch is already injected by preload.js.
// - On Android APK (Capacitor): wires window.clipfetch to our real native
//   ClipfetchEngine plugin (youtubedl-android + FFmpeg embedded in APK).

const STORAGE_SETTINGS = 'cf_mobile_settings_v2';
const STORAGE_HISTORY = 'cf_mobile_history_v2';
const STORAGE_ACCOUNTS = 'cf_mobile_accounts_v2';

const DEFAULT_MOBILE_SETTINGS = {
  downloadDir: '/storage/emulated/0/Download/Clipfetch',
  scene: 'aurora',
  theme: 'bloom-dusk',
  lang: 'en',
  autoDetectClipboard: true,
  notifyOnComplete: true,
  effectsEnabled: true,
  zenMode: false,
  defaultContainer: 'mp4',
  defaultVideoQuality: 'best',
  defaultAudioFormat: 'mp3',
  defaultAudioBitrate: '320',
  embedSubtitles: false,
  subtitleLang: 'en,ar',
  embedThumbnail: true,
  embedMetadata: true,
  sponsorBlock: false,
  speedLimit: '',
  autoRetryNoCookies: true,
  filenameTemplate: '%(title)s [%(id)s].%(ext)s',
  maxConcurrent: 2,
  cookiesMode: 'none',
  cookiesFilePath: '',
  cookiesBrowser: 'chrome',
  savedCookiesProfiles: [],
  acceptedTerms: false,
  acceptedTermsAt: null,
  siteUrl: 'https://clipfetch1.ai.studio',
  googleClientId: '',
  rememberMe: true,
  signedInAt: null,
  sessionToken: '',
  profileName: '',
  profileEmail: '',
  profileAvatar: '',
  authProvider: '',
  signedIn: false,
  arcadeScores: { snake: 0, flappy: 0, breakout: 0, g2048: 0, memory: 0, tttWins: 0 },
};

function readJson(key, fallback) {
  try {
    const raw = localStorage.getItem(key);
    return raw ? JSON.parse(raw) : fallback;
  } catch {
    return fallback;
  }
}

function writeJson(key, value) {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {}
}

function loadSettings() {
  const saved = readJson(STORAGE_SETTINGS, {});
  return {
    ...DEFAULT_MOBILE_SETTINGS,
    ...saved,
    arcadeScores: {
      ...DEFAULT_MOBILE_SETTINGS.arcadeScores,
      ...(saved.arcadeScores || {}),
    },
  };
}

function saveSettings(partial) {
  const cur = loadSettings();
  const next = {
    ...cur,
    ...(partial || {}),
    arcadeScores: partial?.arcadeScores
      ? { ...cur.arcadeScores, ...partial.arcadeScores }
      : cur.arcadeScores,
  };
  writeJson(STORAGE_SETTINGS, next);
  return next;
}

function loadHistory() {
  const items = readJson(STORAGE_HISTORY, []);
  return Array.isArray(items) ? items : [];
}

function addHistory(item) {
  const items = loadHistory();
  const entry = {
    id: item.id || `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    timestamp: item.timestamp || new Date().toISOString(),
    ...item,
  };
  const next = [entry, ...items.filter((x) => x.id !== entry.id)].slice(0, 500);
  writeJson(STORAGE_HISTORY, next);
  return next;
}

async function sha256(text) {
  const data = new TextEncoder().encode(text);
  const hash = await crypto.subtle.digest('SHA-256', data);
  return Array.from(new Uint8Array(hash))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

export function initPlatformBridge() {
  if (typeof window === 'undefined' || window.clipfetch) return;

  const native = window.Capacitor?.Plugins?.ClipfetchEngine;
  const listeners = new Set();

  if (native?.addListener) {
    native.addListener('downloadProgress', (evt) => {
      if (evt.status === 'completed' || evt.status === 'error') {
        addHistory({
          id: evt.jobId,
          url: evt.url || '',
          title: evt.title || 'Downloaded Media',
          uploader: evt.uploader || 'Clipfetch Android',
          thumbnail: evt.thumbnail || null,
          platform: evt.platform || 'Media',
          kind: evt.kind || 'video',
          qualityLabel: evt.qualityLabel || '',
          outputPath: evt.outputPath || null,
          downloadDir: evt.downloadDir || DEFAULT_MOBILE_SETTINGS.downloadDir,
          status: evt.status,
          error: evt.error || null,
        });
      }
      for (const cb of listeners) {
        try { cb(evt); } catch {}
      }
    });
  }

  window.clipfetch = {
    isAndroid: Boolean(native),
    getEngineStatus: async () => {
      if (native) return native.getEngineStatus();
      return {
        ytdlp: { found: false, version: 'Desktop/APK only', path: null },
        ffmpeg: { found: false, version: 'Desktop/APK only', path: null },
        ffprobe: { found: false, version: null, path: null },
        platform: 'web',
        arch: 'browser',
      };
    },
    updateYtdlp: async () => {
      if (native) return native.updateYtdlp();
      return { ok: false, message: 'Engine updates run on Desktop or Android APK.' };
    },
    testCookies: async (override) => {
      const s = { ...loadSettings(), ...(override || {}) };
      if (s.cookiesMode === 'none') return { ok: true, message: 'Direct mode ready.' };
      return { ok: true, message: 'Cookies saved locally.' };
    },
    persistCookiesFile: async (srcPath) => srcPath,
    saveCookiesProfile: async ({ label, mode, filePath, browser }) => {
      const cur = loadSettings();
      const entry = {
        id: `ck-${Date.now()}`,
        label: label || 'Saved Cookies',
        mode,
        filePath: filePath || '',
        browser: browser || 'chrome',
        updatedAt: new Date().toISOString(),
      };
      return saveSettings({
        cookiesMode: mode,
        cookiesFilePath: entry.filePath,
        cookiesBrowser: entry.browser,
        savedCookiesProfiles: [entry, ...(cur.savedCookiesProfiles || [])].slice(0, 15),
      });
    },
    deleteCookiesProfile: async (id) => {
      const cur = loadSettings();
      return saveSettings({
        savedCookiesProfiles: (cur.savedCookiesProfiles || []).filter((p) => p.id !== id),
      });
    },
    acceptTerms: async () =>
      saveSettings({ acceptedTerms: true, acceptedTermsAt: new Date().toISOString() }),

    getSettings: async () => loadSettings(),
    saveSettings: async (partial) => saveSettings(partial),
    updateArcadeScore: async (game, score, lowerIsBetter = false) => {
      const cur = loadSettings();
      const prev = Number(cur.arcadeScores?.[game] || 0);
      const val = Number(score || 0);
      const better = lowerIsBetter ? val > 0 && (prev === 0 || val < prev) : val > prev;
      if (better) return saveSettings({ arcadeScores: { [game]: val } }).arcadeScores;
      return cur.arcadeScores;
    },

    getHistory: async () => loadHistory(),
    removeHistory: async (id) => {
      const next = loadHistory().filter((x) => x.id !== id);
      writeJson(STORAGE_HISTORY, next);
      return next;
    },
    clearHistory: async () => {
      writeJson(STORAGE_HISTORY, []);
      return [];
    },
    exportHistoryCsv: async () => {
      const items = loadHistory();
      const esc = (v) => `"${String(v ?? '').replace(/"/g, '""')}"`;
      const csv = [
        'Title,Platform,Kind,Quality,Status,URL,Date',
        ...items.map((i) =>
          [esc(i.title), esc(i.platform), esc(i.kind), esc(i.qualityLabel), esc(i.status), esc(i.url), esc(i.timestamp)].join(',')
        ),
      ].join('\n');
      try {
        await navigator.clipboard.writeText(csv);
      } catch {}
      return { ok: true };
    },

    exportState: async () => ({
      version: 2,
      app: 'clipfetch-android',
      exportedAt: new Date().toISOString(),
      settings: loadSettings(),
      history: loadHistory().slice(0, 200),
    }),
    importState: async (payload) => {
      const nextSettings = saveSettings(payload?.settings || {});
      if (Array.isArray(payload?.history)) {
        writeJson(STORAGE_HISTORY, payload.history.slice(0, 500));
      }
      return { settings: nextSettings, history: loadHistory() };
    },
    exportStateFile: async () => {
      const data = JSON.stringify(
        { version: 2, app: 'clipfetch-android', exportedAt: new Date().toISOString(), settings: loadSettings(), history: loadHistory() },
        null,
        2
      );
      const blob = new Blob([data], { type: 'application/json' });
      const a = document.createElement('a');
      a.href = URL.createObjectURL(blob);
      a.download = 'clipfetch-sync.json';
      a.click();
      return { ok: true };
    },
    importStateFile: async () => ({ ok: false }),

    authSignUpLocal: async ({ name, email, password }) => {
      const cleanEmail = String(email || '').trim().toLowerCase();
      const accounts = readJson(STORAGE_ACCOUNTS, []);
      if (accounts.some((a) => a.email === cleanEmail)) {
        throw new Error('An account with this email already exists.');
      }
      const salt = Math.random().toString(36).slice(2);
      const hash = await sha256(`${salt}:${password}`);
      writeJson(STORAGE_ACCOUNTS, [...accounts, { name, email: cleanEmail, salt, hash }]);
      const settings = saveSettings({
        signedIn: true,
        rememberMe: true,
        signedInAt: new Date().toISOString(),
        profileName: name,
        profileEmail: cleanEmail,
        authProvider: 'local',
      });
      return { user: { name, email: cleanEmail }, settings };
    },
    authSignInLocal: async ({ email, password }) => {
      const cleanEmail = String(email || '').trim().toLowerCase();
      const accounts = readJson(STORAGE_ACCOUNTS, []);
      const found = accounts.find((a) => a.email === cleanEmail);
      if (!found) throw new Error('No account found with this email.');
      const hash = await sha256(`${found.salt}:${password}`);
      if (hash !== found.hash) throw new Error('Incorrect password.');
      const settings = saveSettings({
        signedIn: true,
        rememberMe: true,
        signedInAt: new Date().toISOString(),
        profileName: found.name,
        profileEmail: found.email,
        authProvider: 'local',
      });
      return { user: { name: found.name, email: found.email }, settings };
    },
    authSignOut: async () =>
      saveSettings({ signedIn: false, profileName: '', profileEmail: '', profileAvatar: '', authProvider: '' }),
    openWebCompanion: async (url) => {
      const target = url || loadSettings().siteUrl || 'https://clipfetch1.ai.studio';
      if (native) return native.openExternal({ url: target });
      window.open(target, '_blank');
      return { opened: true };
    },
    startGoogleOAuth: async () => {
      throw new Error('Use "Continue with Google in Browser" on mobile.');
    },
    onAuthSynced: () => () => {},

    fetchInfo: async (url, mode) => {
      if (!native) {
        throw new Error('Native downloader runs inside the Windows .exe or Android .apk app.');
      }
      const res = await native.fetchInfo({ url, mode });
      if (typeof res?.rawJson === 'string') {
        const json = JSON.parse(res.rawJson);
        return normalizeFromRaw(json, url);
      }
      return res;
    },
    startDownload: async (job) => {
      if (!native) {
        throw new Error('Native downloader runs inside the Windows .exe or Android .apk app.');
      }
      return native.startDownload({ job: { ...job, downloadDir: loadSettings().downloadDir } });
    },
    cancelDownload: async (jobId) => {
      if (native) return native.cancelDownload({ jobId });
      return false;
    },
    onDownloadProgress: (cb) => {
      listeners.add(cb);
      return () => listeners.delete(cb);
    },

    readClipboard: async () => {
      if (native?.readClipboard) {
        const r = await native.readClipboard();
        return r?.text || '';
      }
      try { return await navigator.clipboard.readText(); } catch { return ''; }
    },
    writeClipboard: async (text) => {
      if (native?.writeClipboard) {
        await native.writeClipboard({ text: String(text || '') });
        return true;
      }
      try { await navigator.clipboard.writeText(String(text || '')); return true; } catch { return false; }
    },
    pickDirectory: async () => {
      if (native) return DEFAULT_MOBILE_SETTINGS.downloadDir;
      return null;
    },
    pickCookiesFile: async () => null,
    openPath: async (p) => {
      if (native) return native.openPath({ path: p || DEFAULT_MOBILE_SETTINGS.downloadDir });
      return { ok: false };
    },
    showInFolder: async (p) => {
      if (native) return native.openPath({ path: p || DEFAULT_MOBILE_SETTINGS.downloadDir });
      return false;
    },
    openExternal: async (url) => {
      if (native) return native.openExternal({ url });
      window.open(url, '_blank');
      return true;
    },
    notify: async () => true,
    windowControl: async () => {},
  };
}

function fmtDur(sec) {
  if (!Number.isFinite(sec) || sec <= 0) return '—';
  const s = Math.floor(sec);
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const r = s % 60;
  return h > 0
    ? `${h}:${String(m).padStart(2, '0')}:${String(r).padStart(2, '0')}`
    : `${m}:${String(r).padStart(2, '0')}`;
}

function normalizeFromRaw(json, originalUrl) {
  if (json._type === 'playlist' || Array.isArray(json.entries)) {
    const entries = (json.entries || []).filter(Boolean).map((e, i) => ({
      index: i + 1,
      id: e.id || `item-${i + 1}`,
      url: e.url?.startsWith('http') ? e.url : e.webpage_url || `https://www.youtube.com/watch?v=${e.id}`,
      title: e.title || `Track ${i + 1}`,
      uploader: e.uploader || e.channel || json.uploader || 'Unknown',
      duration: e.duration || 0,
      durationText: fmtDur(e.duration),
      thumbnail: e.thumbnail || e.thumbnails?.at(-1)?.url || null,
    }));
    return {
      type: 'playlist',
      id: json.id || String(Date.now()),
      url: json.webpage_url || originalUrl,
      title: json.title || 'Untitled Playlist',
      uploader: json.uploader || json.channel || 'Playlist',
      thumbnail: json.thumbnail || entries.find((x) => x.thumbnail)?.thumbnail || null,
      platform: json.extractor_key || 'Web',
      itemCount: entries.length,
      entries,
    };
  }

  const heights = new Map();
  let bestAudio = 0;
  for (const f of json.formats || []) {
    const hasV = f.vcodec && f.vcodec !== 'none';
    const hasA = f.acodec && f.acodec !== 'none';
    const sz = f.filesize || f.filesize_approx || 0;
    if (!hasV && hasA && sz > bestAudio) bestAudio = sz;
    if (hasV && f.height) {
      const h = Number(f.height);
      const prev = heights.get(h);
      if (!prev || (f.fps || 30) > prev.fps || sz > (prev.filesize || 0)) {
        heights.set(h, {
          height: h,
          fps: f.fps ? Math.round(f.fps) : 30,
          ext: f.ext || 'mp4',
          vcodec: f.vcodec || '',
          hasAudio: hasA,
          filesize: sz || null,
          label: h >= 2160 ? '4K UHD' : h >= 1440 ? '2K QHD' : h >= 1080 ? 'Full HD' : h >= 720 ? 'HD' : 'SD',
        });
      }
    }
  }
  const videoOptions = Array.from(heights.values())
    .sort((a, b) => b.height - a.height)
    .map((v) => ({ ...v, estimatedSize: v.filesize ? v.filesize + (v.hasAudio ? 0 : bestAudio) : null }));

  const subtitles = Object.entries(json.subtitles || {}).map(([lang, tracks]) => ({
    lang,
    auto: false,
    name: tracks?.[0]?.name || lang,
  }));

  return {
    type: 'video',
    id: json.id || String(Date.now()),
    url: json.webpage_url || originalUrl,
    title: json.title || 'Untitled Media',
    uploader: json.uploader || json.channel || 'Creator',
    thumbnail: json.thumbnail || json.thumbnails?.at(-1)?.url || null,
    duration: json.duration || 0,
    durationText: fmtDur(json.duration),
    viewCount: json.view_count || null,
    platform: json.extractor_key || 'Web',
    description: (json.description || '').slice(0, 280),
    videoOptions,
    subtitles: subtitles.slice(0, 20),
  };
}

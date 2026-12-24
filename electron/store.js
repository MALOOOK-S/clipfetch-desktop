const fs = require('fs');
const path = require('path');
const os = require('os');
const crypto = require('crypto');
const { app } = require('electron');

function getDefaultDownloadDir() {
  const downloads = path.join(os.homedir(), 'Downloads', 'Clipfetch');
  try {
    if (!fs.existsSync(downloads)) {
      fs.mkdirSync(downloads, { recursive: true });
    }
  } catch {
    return path.join(os.homedir(), 'Downloads');
  }
  return downloads;
}

const DEFAULT_SETTINGS = {
  downloadDir: getDefaultDownloadDir(),
  scene: 'aurora',
  theme: 'bloom-dusk',
  lang: 'en',
  autoDetectClipboard: true,
  clipboardWatcher: false,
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
  sponsorBlockCategories: 'sponsor,intro,outro',
  speedLimit: '', // e.g. '5M', '2M', ''
  autoRetryNoCookies: true,
  filenameTemplate: '%(title)s [%(id)s].%(ext)s',
  maxConcurrent: 2,
  cookiesMode: 'none', // 'none' | 'file' | 'browser'
  cookiesFilePath: '',
  cookiesBrowser: 'chrome',
  savedCookiesProfiles: [],
  // Legal & Consent
  acceptedTerms: false,
  acceptedTermsAt: null,
  // Linked AI Studio / deployed web app
  siteUrl: 'https://clipfetch1.ai.studio',
  googleClientId: '',
  // Auth / profile (persistent session!)
  rememberMe: true,
  signedInAt: null,
  sessionToken: '',
  profileName: '',
  profileEmail: '',
  profileAvatar: '',
  authProvider: '', // '' | 'local' | 'google' | 'web'
  signedIn: false,
  // Arcade high scores
  arcadeScores: {
    snake: 0,
    flappy: 0,
    breakout: 0,
    g2048: 0,
    memory: 0,
    tttWins: 0,
  },
};

function getDataFile(name) {
  const dir = app.getPath('userData');
  if (!fs.existsSync(dir)) {
    fs.mkdirSync(dir, { recursive: true });
  }
  return path.join(dir, name);
}

function readJson(filePath, fallback) {
  try {
    if (!fs.existsSync(filePath)) return fallback;
    const raw = fs.readFileSync(filePath, 'utf8');
    return JSON.parse(raw);
  } catch {
    return fallback;
  }
}

function writeJson(filePath, data) {
  try {
    fs.writeFileSync(filePath, JSON.stringify(data, null, 2), 'utf8');
    return true;
  } catch {
    return false;
  }
}

function loadSettings() {
  const saved = readJson(getDataFile('settings.json'), {});
  return {
    ...DEFAULT_SETTINGS,
    ...saved,
    arcadeScores: {
      ...DEFAULT_SETTINGS.arcadeScores,
      ...(saved.arcadeScores || {}),
    },
  };
}

function saveSettings(partial) {
  const current = loadSettings();
  const next = {
    ...current,
    ...partial,
    arcadeScores: partial.arcadeScores
      ? { ...current.arcadeScores, ...partial.arcadeScores }
      : current.arcadeScores,
  };
  writeJson(getDataFile('settings.json'), next);
  return next;
}

function updateArcadeScore(game, score, lowerIsBetter = false) {
  const current = loadSettings();
  const prev = Number(current.arcadeScores?.[game] || 0);
  const val = Number(score || 0);
  let shouldUpdate = false;
  if (lowerIsBetter) {
    shouldUpdate = val > 0 && (prev === 0 || val < prev);
  } else {
    shouldUpdate = val > prev;
  }
  if (shouldUpdate) {
    return saveSettings({
      arcadeScores: { [game]: val },
    }).arcadeScores;
  }
  return current.arcadeScores;
}

function loadHistory() {
  const items = readJson(getDataFile('history.json'), []);
  return Array.isArray(items) ? items : [];
}

function addHistoryItem(item) {
  const items = loadHistory();
  const entry = {
    id: item.id || `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
    timestamp: item.timestamp || new Date().toISOString(),
    ...item,
  };
  const filtered = items.filter((x) => x.id !== entry.id);
  const next = [entry, ...filtered].slice(0, 1000);
  writeJson(getDataFile('history.json'), next);
  return next;
}

function removeHistoryItem(id) {
  const next = loadHistory().filter((x) => x.id !== id);
  writeJson(getDataFile('history.json'), next);
  return next;
}

function clearHistory() {
  writeJson(getDataFile('history.json'), []);
  return [];
}

// Local salted scrypt accounts (no plaintext passwords!)
function loadAccounts() {
  const list = readJson(getDataFile('accounts.json'), []);
  return Array.isArray(list) ? list : [];
}

function hashPassword(password, salt) {
  const actualSalt = salt || crypto.randomBytes(16).toString('hex');
  const hash = crypto.scryptSync(String(password), actualSalt, 64).toString('hex');
  return { salt: actualSalt, hash };
}

function registerLocalAccount({ name, email, password }) {
  const cleanEmail = String(email || '').trim().toLowerCase();
  const cleanName = String(name || '').trim();
  if (!cleanName) throw new Error('Please enter your name.');
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
    throw new Error('Please enter a valid email address.');
  }
  if (!password || String(password).length < 6) {
    throw new Error('Password must be at least 6 characters.');
  }

  const accounts = loadAccounts();
  if (accounts.some((a) => a.email === cleanEmail)) {
    throw new Error('An account with this email already exists.');
  }

  const { salt, hash } = hashPassword(password);
  const newAcc = {
    id: `u-${Date.now()}`,
    name: cleanName,
    email: cleanEmail,
    salt,
    hash,
    createdAt: new Date().toISOString(),
  };
  writeJson(getDataFile('accounts.json'), [...accounts, newAcc]);

  const settings = saveSettings({
    signedIn: true,
    rememberMe: true,
    signedInAt: new Date().toISOString(),
    sessionToken: crypto.randomBytes(24).toString('hex'),
    profileName: cleanName,
    profileEmail: cleanEmail,
    profileAvatar: '',
    authProvider: 'local',
  });
  return { user: { name: cleanName, email: cleanEmail, provider: 'local' }, settings };
}

function signInLocalAccount({ email, password, rememberMe = true }) {
  const cleanEmail = String(email || '').trim().toLowerCase();
  const accounts = loadAccounts();
  const found = accounts.find((a) => a.email === cleanEmail);
  if (!found) throw new Error('No account found with this email.');
  const { hash } = hashPassword(password, found.salt);
  const match = crypto.timingSafeEqual(Buffer.from(hash, 'hex'), Buffer.from(found.hash, 'hex'));
  if (!match) throw new Error('Incorrect password.');

  const settings = saveSettings({
    signedIn: true,
    rememberMe: Boolean(rememberMe),
    signedInAt: new Date().toISOString(),
    sessionToken: crypto.randomBytes(24).toString('hex'),
    profileName: found.name,
    profileEmail: found.email,
    profileAvatar: '',
    authProvider: 'local',
  });
  return { user: { name: found.name, email: found.email, provider: 'local' }, settings };
}

function persistCookiesFile(sourcePath) {
  if (!sourcePath || !fs.existsSync(sourcePath)) {
    throw new Error('Selected cookies.txt file was not found.');
  }
  const dest = getDataFile('saved-cookies.txt');
  fs.copyFileSync(sourcePath, dest);
  return dest;
}

function saveCookiesProfile({ label, mode, filePath, browser }) {
  const cleanLabel = String(label || '').trim() || `${mode === 'file' ? 'cookies.txt' : browser} Profile`;
  let storedPath = filePath || '';
  if (mode === 'file' && filePath && fs.existsSync(filePath)) {
    const safeId = Date.now();
    const dest = getDataFile(`cookies-profile-${safeId}.txt`);
    fs.copyFileSync(filePath, dest);
    storedPath = dest;
  }
  const current = loadSettings();
  const entry = {
    id: `ck-${Date.now()}`,
    label: cleanLabel,
    mode,
    filePath: storedPath,
    browser: browser || 'chrome',
    updatedAt: new Date().toISOString(),
  };
  const nextProfiles = [entry, ...(current.savedCookiesProfiles || []).filter((p) => p.label !== cleanLabel)].slice(0, 15);
  return saveSettings({
    cookiesMode: mode,
    cookiesFilePath: storedPath,
    cookiesBrowser: browser || 'chrome',
    savedCookiesProfiles: nextProfiles,
  });
}

function deleteCookiesProfile(id) {
  const current = loadSettings();
  const target = (current.savedCookiesProfiles || []).find((p) => p.id === id);
  if (target?.filePath && target.filePath.includes('cookies-profile-') && fs.existsSync(target.filePath)) {
    try { fs.unlinkSync(target.filePath); } catch {}
  }
  return saveSettings({
    savedCookiesProfiles: (current.savedCookiesProfiles || []).filter((p) => p.id !== id),
  });
}

function exportFullState() {
  const settings = loadSettings();
  const history = loadHistory();
  return {
    version: 2,
    app: 'clipfetch-desktop',
    exportedAt: new Date().toISOString(),
    settings: {
      ...settings,
      // Exclude machine-specific local cookie file path on export? Keep safe preferences.
      siteUrl: settings.siteUrl,
    },
    history: history.slice(0, 200),
  };
}

function importFullState(payload) {
  if (!payload || typeof payload !== 'object') {
    throw new Error('Invalid sync data.');
  }
  const incomingSettings = payload.settings || {};
  const merged = saveSettings({
    ...incomingSettings,
    // Preserve valid local downloadDir if imported dir doesn't exist
    downloadDir:
      incomingSettings.downloadDir && fs.existsSync(incomingSettings.downloadDir)
        ? incomingSettings.downloadDir
        : loadSettings().downloadDir,
  });

  if (Array.isArray(payload.history)) {
    const existing = loadHistory();
    const map = new Map();
    for (const h of existing) map.set(h.id, h);
    for (const h of payload.history) {
      if (h && h.id && h.url) map.set(h.id, h);
    }
    const mergedHistory = Array.from(map.values())
      .sort((a, b) => new Date(b.timestamp || 0) - new Date(a.timestamp || 0))
      .slice(0, 1000);
    writeJson(getDataFile('history.json'), mergedHistory);
  }

  return {
    settings: merged,
    history: loadHistory(),
  };
}

module.exports = {
  DEFAULT_SETTINGS,
  getDefaultDownloadDir,
  loadSettings,
  saveSettings,
  updateArcadeScore,
  loadHistory,
  addHistoryItem,
  removeHistoryItem,
  clearHistory,
  registerLocalAccount,
  signInLocalAccount,
  persistCookiesFile,
  saveCookiesProfile,
  deleteCookiesProfile,
  exportFullState,
  importFullState,
};

const path = require('path');
const fs = require('fs');
const http = require('http');
const crypto = require('crypto');
const { app, BrowserWindow, ipcMain, dialog, clipboard, shell, Notification } = require('electron');
const store = require('./store');
const engine = require('./engine');

if (process.platform === 'win32') {
  app.commandLine.appendSwitch('disable-direct-composition');
}

let mainWindow = null;
let authCallbackServer = null;
let authCallbackTimer = null;

function escapeHtml(str) {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function isSafeHttpUrl(val) {
  if (typeof val !== 'string') return false;
  const trimmed = val.trim();
  if (!/^https?:\/\/\S+/i.test(trimmed)) return false;
  try {
    const u = new URL(trimmed);
    return u.protocol === 'http:' || u.protocol === 'https:';
  } catch {
    return false;
  }
}

function cancelBrowserAuth() {
  if (authCallbackTimer) {
    clearTimeout(authCallbackTimer);
    authCallbackTimer = null;
  }
  if (authCallbackServer) {
    try {
      authCallbackServer.close();
    } catch {}
    authCallbackServer = null;
    return { cancelled: true };
  }
  return { cancelled: false };
}

function openInBrowserWithAuthCallback(targetUrl) {
  const baseUrl = isSafeHttpUrl(targetUrl)
    ? String(targetUrl).trim()
    : store.loadSettings().siteUrl || 'https://clipfetch1.ai.studio';

  let baseOrigin = 'https://clipfetch1.ai.studio';
  try {
    baseOrigin = new URL(baseUrl).origin;
  } catch {}
  const allowedOrigins = new Set(['https://clipfetch1.ai.studio', baseOrigin]);

  // Close any previous pending callback server
  cancelBrowserAuth();

  const state = crypto.randomBytes(16).toString('hex');

  return new Promise((resolve) => {
    const server = http.createServer((req, res) => {
      const origin = req.headers.origin;
      if (origin && allowedOrigins.has(origin)) {
        res.setHeader('Access-Control-Allow-Origin', origin);
        res.setHeader('Vary', 'Origin');
      } else if (!origin) {
        res.setHeader('Access-Control-Allow-Origin', '*');
      }
      res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
      res.setHeader('Access-Control-Allow-Headers', 'Content-Type');
      res.setHeader('Access-Control-Allow-Private-Network', 'true');

      if (req.method === 'OPTIONS') {
        res.writeHead(204);
        res.end();
        return;
      }

      const u = new URL(req.url, 'http://127.0.0.1');
      if (u.pathname !== '/auth-sync') {
        res.writeHead(404);
        res.end('Not found');
        return;
      }

      const finishWithPayload = (payload) => {
        if (payload?.error) {
          res.writeHead(400, { 'Content-Type': 'text/html; charset=utf-8' });
          res.end(
            `<div style="font-family:sans-serif;text-align:center;padding:56px;background:#120c18;color:#fff;min-height:100vh;"><h2>Sign in failed: ${escapeHtml(payload.error)}</h2></div>`
          );
          return;
        }
        if (!payload || typeof payload.state !== 'string' || payload.state !== state) {
          if (req.method === 'POST') {
            res.writeHead(400, { 'Content-Type': 'application/json' });
            res.end(JSON.stringify({ ok: false, error: 'Invalid sync state' }));
          } else {
            res.writeHead(400, { 'Content-Type': 'text/html; charset=utf-8' });
            res.end(
              '<div style="font-family:sans-serif;text-align:center;padding:56px;background:#120c18;color:#fff;min-height:100vh;"><h2>Invalid sync state. Please try signing in again from Clipfetch Desktop.</h2></div>'
            );
          }
          return;
        }
        try {
          const safeAvatar = isSafeHttpUrl(payload.profileAvatar || payload.avatar)
            ? String(payload.profileAvatar || payload.avatar).trim().slice(0, 500)
            : '';
          const provider = payload.authProvider === 'email' ? 'email' : 'google';
          const settingsPatch = {
            signedIn: true,
            authProvider: provider,
            profileName: String(payload.profileName || payload.name || 'Google User').slice(0, 120),
            profileEmail: String(payload.profileEmail || payload.email || '').slice(0, 160),
            profileAvatar: safeAvatar,
          };

          let result;
          if (payload.settings || payload.history) {
            result = store.importFullState({
              settings: { ...(payload.settings || {}), ...settingsPatch },
              history: Array.isArray(payload.history) ? payload.history : undefined,
            });
          } else {
            result = { settings: store.saveSettings(settingsPatch), history: store.loadHistory() };
          }

          if (mainWindow && !mainWindow.isDestroyed()) {
            mainWindow.webContents.send('auth:synced', result);
            if (mainWindow.isMinimized()) mainWindow.restore();
            mainWindow.focus();
          }

          if (req.method === 'POST') {
            res.writeHead(200, { 'Content-Type': 'application/json' });
            res.end(JSON.stringify({ ok: true }));
          } else {
            res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
            res.end(
              '<div style="font-family:sans-serif;text-align:center;padding:56px;background:#120c18;color:#fff;min-height:100vh;"><h2 style="color:#c7e538;">Connected to Clipfetch Desktop!</h2><p>You can close this browser tab and return to Clipfetch.</p></div>'
            );
          }

          setTimeout(() => cancelBrowserAuth(), 500);
        } catch (err) {
          if (req.method === 'POST') {
            res.writeHead(500, { 'Content-Type': 'application/json' });
            res.end(JSON.stringify({ ok: false, error: String(err.message) }));
          } else {
            res.writeHead(500, { 'Content-Type': 'text/html; charset=utf-8' });
            res.end(`<h2>Error: ${escapeHtml(err.message)}</h2>`);
          }
        }
      };

      if (req.method === 'POST') {
        let body = '';
        req.on('data', (chunk) => {
          body += chunk.toString('utf8');
          if (body.length > 2 * 1024 * 1024) req.destroy();
        });
        req.on('end', () => {
          try {
            finishWithPayload(JSON.parse(body));
          } catch {
            res.writeHead(400, { 'Content-Type': 'application/json' });
            res.end(JSON.stringify({ ok: false, error: 'Invalid JSON' }));
          }
        });
      } else if (req.method === 'GET') {
        finishWithPayload({
          state: u.searchParams.get('state'),
          error: u.searchParams.get('error'),
          profileName: u.searchParams.get('name'),
          profileEmail: u.searchParams.get('email'),
          profileAvatar: u.searchParams.get('avatar'),
          authProvider: u.searchParams.get('provider') || 'google',
        });
      } else {
        res.writeHead(405);
        res.end('Method Not Allowed');
      }
    });

    server.listen(0, '127.0.0.1', () => {
      authCallbackServer = server;
      const port = server.address().port;
      const callbackUrl = `http://127.0.0.1:${port}/auth-sync`;
      let finalUrl = baseUrl;
      try {
        const parsed = new URL(baseUrl);
        parsed.searchParams.set('source', 'desktop');
        parsed.searchParams.set('desktop_callback', callbackUrl);
        parsed.searchParams.set('state', state);
        finalUrl = parsed.toString();
      } catch {}

      shell.openExternal(finalUrl);
      resolve({ opened: true, browser: true, url: finalUrl, callbackUrl });
    });

    // Auto-stop listener after 5 minutes and inform renderer cleanly
    authCallbackTimer = setTimeout(() => {
      cancelBrowserAuth();
      if (mainWindow && !mainWindow.isDestroyed()) {
        mainWindow.webContents.send('auth:syncTimeout', {
          message: 'Browser sign-in timed out after 5 minutes. Please try again.',
        });
      }
    }, 300000);
  });
}

function createWindow() {
  const iconPath = path.join(__dirname, '..', 'build', 'icon.png');
  mainWindow = new BrowserWindow({
    width: 1360,
    height: 880,
    minWidth: 960,
    minHeight: 660,
    backgroundColor: '#0c0911',
    title: 'Clipfetch — Desktop Media Downloader',
    icon: fs.existsSync(iconPath) ? iconPath : undefined,
    autoHideMenuBar: true,
    show: false,
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
      webviewTag: true,
    },
  });

  const devUrl = process.env.CLIPFETCH_DEV_URL;
  if (devUrl) {
    mainWindow.loadURL(devUrl);
  } else {
    mainWindow.loadFile(path.join(__dirname, '..', 'dist', 'index.html'));
  }

  mainWindow.once('ready-to-show', () => {
    mainWindow.show();
  });

  mainWindow.webContents.setWindowOpenHandler(({ url }) => {
    if (/^https?:\/\//i.test(url)) {
      shell.openExternal(url);
    }
    return { action: 'deny' };
  });

  mainWindow.on('closed', () => {
    mainWindow = null;
  });
}

function sendProgress(payload) {
  if (mainWindow && !mainWindow.isDestroyed()) {
    mainWindow.webContents.send('download:progress', payload);
  }
}

// Standard loopback Google OAuth 2.0 + PKCE using the user's own Google Cloud Client ID
function runGoogleOAuthLoopback(clientId) {
  const cleanId = String(clientId || '').trim();
  if (!cleanId) {
    throw new Error('Enter your Google OAuth Client ID first, or sign in directly via Clipfetch Web.');
  }
  const state = crypto.randomBytes(16).toString('hex');
  const codeVerifier = crypto.randomBytes(32).toString('base64url');
  const codeChallenge = crypto.createHash('sha256').update(codeVerifier).digest('base64url');

  return new Promise((resolve, reject) => {
    const server = http.createServer(async (req, res) => {
      try {
        const u = new URL(req.url, 'http://127.0.0.1');
        if (u.pathname !== '/callback') {
          res.writeHead(404);
          res.end('Not found');
          return;
        }
        const code = u.searchParams.get('code');
        const retState = u.searchParams.get('state');
        const err = u.searchParams.get('error');
        if (err || !code || retState !== state) {
          res.writeHead(400, { 'Content-Type': 'text/html; charset=utf-8' });
          res.end('<h2>Sign in cancelled or failed. You can close this window.</h2>');
          server.close();
          reject(new Error(err || 'OAuth state mismatch.'));
          return;
        }

        const port = server.address().port;
        const redirectUri = `http://127.0.0.1:${port}/callback`;
        const tokenRes = await fetch('https://oauth2.googleapis.com/token', {
          method: 'POST',
          headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
          body: new URLSearchParams({
            client_id: cleanId,
            code,
            code_verifier: codeVerifier,
            grant_type: 'authorization_code',
            redirect_uri: redirectUri,
          }),
        });
        const tokenJson = await tokenRes.json();
        if (!tokenJson.access_token) {
          throw new Error(tokenJson.error_description || 'Could not obtain access token.');
        }

        const userRes = await fetch('https://www.googleapis.com/oauth2/v3/userinfo', {
          headers: { Authorization: `Bearer ${tokenJson.access_token}` },
        });
        const userJson = await userRes.json();

        const settings = store.saveSettings({
          signedIn: true,
          profileName: userJson.name || userJson.email || 'Google User',
          profileEmail: userJson.email || '',
          profileAvatar: userJson.picture || '',
          authProvider: 'google',
          googleClientId: cleanId,
        });

        res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
        res.end(
          '<div style="font-family:sans-serif;text-align:center;padding:48px;background:#120c18;color:#fff;height:100vh;"><h2>Signed in with Google!</h2><p>You can close this tab and return to Clipfetch Desktop.</p></div>'
        );
        server.close();
        resolve({ user: userJson, settings });
      } catch (e) {
        res.writeHead(500);
        res.end(String(e.message));
        server.close();
        reject(e);
      }
    });

    server.listen(0, '127.0.0.1', () => {
      const port = server.address().port;
      const redirectUri = `http://127.0.0.1:${port}/callback`;
      const authUrl = new URL('https://accounts.google.com/o/oauth2/v2/auth');
      authUrl.searchParams.set('client_id', cleanId);
      authUrl.searchParams.set('redirect_uri', redirectUri);
      authUrl.searchParams.set('response_type', 'code');
      authUrl.searchParams.set('scope', 'openid email profile');
      authUrl.searchParams.set('state', state);
      authUrl.searchParams.set('code_challenge', codeChallenge);
      authUrl.searchParams.set('code_challenge_method', 'S256');
      shell.openExternal(authUrl.toString());
    });

    setTimeout(() => {
      try {
        server.close();
      } catch {}
    }, 180000);
  });
}

function registerIpc() {
  ipcMain.handle('engine:status', async () => engine.getEngineStatus());
  ipcMain.handle('engine:updateYtdlp', async () => engine.updateYtdlp());
  ipcMain.handle('cookies:test', async (_e, override) => {
    const settings = { ...store.loadSettings(), ...(override || {}) };
    return engine.testCookies(settings);
  });
  ipcMain.handle('cookies:persist', (_e, srcPath) => store.persistCookiesFile(srcPath));
  ipcMain.handle('cookies:saveProfile', (_e, profile) => store.saveCookiesProfile(profile));
  ipcMain.handle('cookies:deleteProfile', (_e, id) => store.deleteCookiesProfile(id));
  ipcMain.handle('legal:accept', () =>
    store.saveSettings({ acceptedTerms: true, acceptedTermsAt: new Date().toISOString() })
  );

  ipcMain.handle('settings:get', () => store.loadSettings());
  ipcMain.handle('settings:save', (_e, partial) => store.saveSettings(partial || {}));
  ipcMain.handle('arcade:score', (_e, { game, score, lowerIsBetter }) =>
    store.updateArcadeScore(game, score, lowerIsBetter)
  );

  ipcMain.handle('history:get', () => store.loadHistory());
  ipcMain.handle('history:remove', (_e, id) => store.removeHistoryItem(id));
  ipcMain.handle('history:clear', () => store.clearHistory());
  ipcMain.handle('history:exportCsv', async () => {
    const items = store.loadHistory();
    const res = await dialog.showSaveDialog(mainWindow, {
      title: 'Export Clipfetch History (CSV)',
      defaultPath: 'clipfetch-history.csv',
      filters: [{ name: 'CSV File', extensions: ['csv'] }],
    });
    if (res.canceled || !res.filePath) return { ok: false };
    const esc = (v) => `"${String(v ?? '').replace(/"/g, '""')}"`;
    const rows = [
      ['Title', 'Platform', 'Kind', 'Quality', 'Status', 'URL', 'Output Path', 'Date'].join(','),
      ...items.map((i) =>
        [
          esc(i.title),
          esc(i.platform),
          esc(i.kind),
          esc(i.qualityLabel || i.formatLabel),
          esc(i.status),
          esc(i.url),
          esc(i.outputPath),
          esc(i.timestamp),
        ].join(',')
      ),
    ];
    fs.writeFileSync(res.filePath, '\uFEFF' + rows.join('\n'), 'utf8');
    return { ok: true, filePath: res.filePath };
  });

  ipcMain.handle('sync:export', () => store.exportFullState());
  ipcMain.handle('sync:import', (_e, payload) => store.importFullState(payload));
  ipcMain.handle('sync:exportFile', async () => {
    const data = store.exportFullState();
    const res = await dialog.showSaveDialog(mainWindow, {
      title: 'Export Clipfetch Sync Backup',
      defaultPath: 'clipfetch-sync.json',
      filters: [{ name: 'JSON Backup', extensions: ['json'] }],
    });
    if (res.canceled || !res.filePath) return { ok: false };
    fs.writeFileSync(res.filePath, JSON.stringify(data, null, 2), 'utf8');
    return { ok: true, filePath: res.filePath };
  });
  ipcMain.handle('sync:importFile', async () => {
    const res = await dialog.showOpenDialog(mainWindow, {
      title: 'Import Clipfetch Sync Backup',
      properties: ['openFile'],
      filters: [{ name: 'JSON Backup', extensions: ['json'] }],
    });
    if (res.canceled || !res.filePaths.length) return { ok: false };
    const raw = fs.readFileSync(res.filePaths[0], 'utf8');
    const parsed = JSON.parse(raw);
    return { ok: true, ...store.importFullState(parsed) };
  });

  ipcMain.handle('auth:signup', (_e, data) => store.registerLocalAccount(data));
  ipcMain.handle('auth:signin', (_e, data) => store.signInLocalAccount(data));
  ipcMain.handle('auth:signout', () =>
    store.saveSettings({
      signedIn: false,
      profileName: '',
      profileEmail: '',
      profileAvatar: '',
      authProvider: '',
    })
  );
  ipcMain.handle('web:openCompanion', async (_e, url) => openInBrowserWithAuthCallback(url));
  ipcMain.handle('auth:cancelBrowser', () => cancelBrowserAuth());
  ipcMain.handle('auth:googleOAuth', async (_e, clientId) => runGoogleOAuthLoopback(clientId));

  ipcMain.handle('media:fetchInfo', async (_e, { url, mode }) => {
    const settings = store.loadSettings();
    return engine.fetchMediaInfo(url, mode, settings);
  });

  ipcMain.handle('download:start', async (_e, job) => {
    const settings = store.loadSettings();
    engine.startDownload(job, settings, (evt) => {
      if (evt.status === 'completed' || evt.status === 'error') {
        store.addHistoryItem({
          id: job.id,
          url: job.url,
          title: job.title || 'Untitled Media',
          uploader: job.uploader || 'Unknown',
          thumbnail: job.thumbnail || null,
          platform: job.platform || engine.detectPlatform(job.url),
          kind: job.kind || 'video',
          formatLabel:
            job.formatLabel ||
            (job.kind === 'audio' ? job.audioFormat?.toUpperCase() : job.container?.toUpperCase()),
          qualityLabel: job.qualityLabel || '',
          outputPath: evt.outputPath || null,
          downloadDir: evt.downloadDir || settings.downloadDir,
          status: evt.status,
          error: evt.error || null,
          durationText: job.durationText || '—',
        });

        if (settings.notifyOnComplete && Notification.isSupported()) {
          try {
            new Notification({
              title: evt.status === 'completed' ? 'Clipfetch Download Complete' : 'Clipfetch Download Failed',
              body: `${job.title || job.url}${evt.status === 'error' ? ` — ${evt.error}` : ''}`.slice(0, 120),
            }).show();
          } catch {}
        }
      }
      sendProgress(evt);
    });
    return { started: true, jobId: job.id };
  });

  ipcMain.handle('download:cancel', (_e, jobId) => engine.cancelDownload(jobId));

  ipcMain.handle('clipboard:read', () => clipboard.readText() || '');
  ipcMain.handle('clipboard:write', (_e, text) => {
    clipboard.writeText(String(text || ''));
    return true;
  });

  ipcMain.handle('dialog:pickDirectory', async () => {
    const res = await dialog.showOpenDialog(mainWindow, {
      title: 'Choose Clipfetch Download Folder',
      properties: ['openDirectory', 'createDirectory'],
      defaultPath: store.loadSettings().downloadDir,
    });
    if (res.canceled || !res.filePaths.length) return null;
    const selected = res.filePaths[0];
    store.saveSettings({ downloadDir: selected });
    return selected;
  });

  ipcMain.handle('dialog:pickCookiesFile', async () => {
    const res = await dialog.showOpenDialog(mainWindow, {
      title: 'Select cookies.txt File',
      properties: ['openFile'],
      filters: [{ name: 'Cookies Text File', extensions: ['txt'] }],
    });
    if (res.canceled || !res.filePaths.length) return null;
    return res.filePaths[0];
  });

  ipcMain.handle('shell:openPath', async (_e, targetPath) => {
    if (!targetPath || !fs.existsSync(targetPath)) return { ok: false, error: 'Path does not exist.' };
    const err = await shell.openPath(targetPath);
    return { ok: !err, error: err || null };
  });

  ipcMain.handle('shell:showInFolder', (_e, targetPath) => {
    if (targetPath && fs.existsSync(targetPath)) {
      shell.showItemInFolder(targetPath);
      return true;
    }
    const fallback = store.loadSettings().downloadDir;
    if (fallback && fs.existsSync(fallback)) {
      shell.openPath(fallback);
      return true;
    }
    return false;
  });

  ipcMain.handle('shell:openExternal', (_e, url) => {
    if (/^https?:\/\//i.test(String(url || ''))) {
      shell.openExternal(url);
      return true;
    }
    return false;
  });

  ipcMain.handle('shell:notify', (_e, { title, body }) => {
    if (Notification.isSupported()) {
      new Notification({ title: String(title || 'Clipfetch'), body: String(body || '') }).show();
    }
    return true;
  });

  ipcMain.handle('window:control', (_e, action) => {
    if (!mainWindow) return;
    if (action === 'minimize') mainWindow.minimize();
    if (action === 'maximize') {
      if (mainWindow.isMaximized()) mainWindow.unmaximize();
      else mainWindow.maximize();
    }
    if (action === 'close') mainWindow.close();
  });
}

app.whenReady().then(() => {
  registerIpc();
  createWindow();

  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) createWindow();
  });
});

app.on('before-quit', () => {
  if (authCallbackServer) {
    try {
      authCallbackServer.close();
    } catch {}
    authCallbackServer = null;
  }
  engine.cancelAllDownloads();
});

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') app.quit();
});

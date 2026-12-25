import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Link2, Sparkles } from 'lucide-react';
import SceneBackground from './components/SceneBackground';
import Header from './components/Header';
import DownloaderView from './components/DownloaderView';
import WebSyncView from './components/WebSyncView';
import ArcadeModal from './components/ArcadeModal';
import { AboutView, ContactView, FormatsView, HistoryView } from './components/SecondaryViews';
import { CookiesModal, ProfileModal } from './components/Modals';
import LegalModal from './components/LegalModal';
import { THEMES } from './lib/presets';
import { getLangMeta } from './lib/i18n';

const FALLBACK_SETTINGS = {
  downloadDir: 'Downloads/Clipfetch',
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
  siteUrl: 'https://clipfetch1.ai.studio',
  googleClientId: '',
  profileName: '',
  profileEmail: '',
  profileAvatar: '',
  authProvider: '',
  signedIn: false,
  arcadeScores: { snake: 0, flappy: 0, breakout: 0, g2048: 0, memory: 0, tttWins: 0 },
};

export default function App() {
  const [settings, setSettings] = useState(FALLBACK_SETTINGS);
  const [activePage, setActivePage] = useState('downloader');
  const [engineStatus, setEngineStatus] = useState(null);
  const [history, setHistory] = useState([]);
  const [queue, setQueue] = useState([]);
  const [showArcade, setShowArcade] = useState(false);
  const [showCookies, setShowCookies] = useState(false);
  const [showProfile, setShowProfile] = useState(false);
  const [legalTab, setLegalTab] = useState(null); // null | 'terms' | 'privacy' | 'copyright' | 'licenses'
  const [draggingUrl, setDraggingUrl] = useState(false);
  const [droppedUrl, setDroppedUrl] = useState('');
  const [toast, setToast] = useState('');
  const toastTimer = useRef(null);

  const showToast = useCallback((msg) => {
    setToast(msg);
    if (toastTimer.current) clearTimeout(toastTimer.current);
    toastTimer.current = setTimeout(() => setToast(''), 3200);
  }, []);

  const refreshEngine = useCallback(async () => {
    if (!window.clipfetch?.getEngineStatus) return;
    try {
      const status = await window.clipfetch.getEngineStatus();
      setEngineStatus(status);
    } catch {}
  }, []);

  const refreshHistory = useCallback(async () => {
    if (!window.clipfetch?.getHistory) return;
    try {
      const items = await window.clipfetch.getHistory();
      setHistory(items || []);
    } catch {}
  }, []);

  useEffect(() => {
    (async () => {
      if (window.clipfetch?.getSettings) {
        const saved = await window.clipfetch.getSettings();
        setSettings((prev) => ({ ...prev, ...saved }));
      }
      refreshEngine();
      refreshHistory();
    })();
  }, [refreshEngine, refreshHistory]);

  // Apply theme CSS variables & auto RTL direction for AR/UR/FA/HE/KU/PS
  useEffect(() => {
    const theme = THEMES.find((t) => t.id === settings.theme) || THEMES[0];
    const langMeta = getLangMeta(settings.lang);
    const root = document.documentElement;
    root.style.setProperty('--accent', theme.accent);
    root.style.setProperty('--accent-hover', theme.accentHover);
    root.style.setProperty('--accent-ink', theme.accentInk);
    root.style.setProperty('--bg-base', theme.bgBase);
    root.style.setProperty('--panel-bg', theme.panelBg);
    root.style.setProperty('--header-bg', theme.headerBg);
    root.style.setProperty('--border', theme.border);
    root.dir = langMeta.dir || 'ltr';
    root.lang = langMeta.code || 'en';
  }, [settings.theme, settings.lang]);

  // Global keyboard shortcuts
  useEffect(() => {
    const onKey = (e) => {
      if (e.key === 'Escape') {
        setShowArcade(false);
        setShowCookies(false);
        setShowProfile(false);
      }
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'g') {
        e.preventDefault();
        setShowArcade((v) => !v);
      }
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'h') {
        e.preventDefault();
        setActivePage('history');
      }
      if ((e.ctrlKey || e.metaKey) && e.key === ',') {
        e.preventDefault();
        setShowProfile(true);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  // Listen to automatic auth sync callback & timeout when signing in via default browser
  useEffect(() => {
    const offSync = window.clipfetch?.onAuthSynced?.((payload) => {
      if (payload?.settings) {
        setSettings((prev) => ({ ...prev, ...payload.settings }));
      }
      if (Array.isArray(payload?.history)) {
        setHistory(payload.history);
      }
      setShowProfile(false);
      showToast(
        `Signed in via browser as ${payload?.settings?.profileName || payload?.settings?.profileEmail || 'Google User'}!`
      );
    });
    const offTimeout = window.clipfetch?.onAuthSyncTimeout?.((payload) => {
      showToast(payload?.message || 'Browser sign-in timed out. Please try again.');
    });
    return () => {
      offSync?.();
      offTimeout?.();
    };
  }, [showToast]);

  // Listen to live yt-dlp progress events
  useEffect(() => {
    if (!window.clipfetch?.onDownloadProgress) return undefined;
    return window.clipfetch.onDownloadProgress((evt) => {
      setQueue((prev) =>
        prev.map((item) => {
          if (item.id !== evt.jobId) return item;
          return {
            ...item,
            status: evt.status ?? item.status,
            phase: evt.phase ?? item.phase,
            percent: evt.percent !== undefined ? evt.percent : item.percent,
            speed: evt.speed !== undefined ? evt.speed : item.speed,
            eta: evt.eta !== undefined ? evt.eta : item.eta,
            totalSize: evt.totalSize !== undefined ? evt.totalSize : item.totalSize,
            outputPath: evt.outputPath ?? item.outputPath,
            error: evt.error ?? item.error,
          };
        })
      );

      if (evt.status === 'completed' || evt.status === 'error') {
        refreshHistory();
      }
    });
  }, [refreshHistory]);

  // Process pending queue up to maxConcurrent
  useEffect(() => {
    if (!window.clipfetch?.startDownload) return;
    const maxC = Math.max(1, Number(settings.maxConcurrent) || 2);
    const activeCount = queue.filter(
      (j) => j.status === 'starting' || j.status === 'downloading' || j.status === 'merging'
    ).length;
    if (activeCount >= maxC) return;

    const slots = maxC - activeCount;
    const toStart = queue.filter((j) => j.status === 'queued').slice(0, slots);
    if (!toStart.length) return;

    setQueue((prev) =>
      prev.map((item) =>
        toStart.some((s) => s.id === item.id)
          ? { ...item, status: 'starting', phase: 'Queued to start...' }
          : item
      )
    );

    toStart.forEach((job) => {
      Promise.resolve(window.clipfetch.startDownload(job)).catch((err) => {
        setQueue((prev) =>
          prev.map((item) =>
            item.id === job.id
              ? { ...item, status: 'error', phase: 'Failed', error: String(err?.message || err) }
              : item
          )
        );
      });
    });
  }, [queue, settings.maxConcurrent]);

  const updateSettings = useCallback(async (partial) => {
    setSettings((prev) => ({ ...prev, ...partial }));
    if (window.clipfetch?.saveSettings) {
      await window.clipfetch.saveSettings(partial);
    }
  }, []);

  const handleSaveArcadeScore = useCallback(async (game, score, lowerIsBetter = false) => {
    if (!window.clipfetch?.updateArcadeScore) return;
    const updatedScores = await window.clipfetch.updateArcadeScore(game, score, lowerIsBetter);
    setSettings((prev) => ({ ...prev, arcadeScores: updatedScores }));
  }, []);

  const handlePickDir = useCallback(async () => {
    const picked = await window.clipfetch?.pickDirectory?.();
    if (picked) {
      setSettings((prev) => ({ ...prev, downloadDir: picked }));
      showToast(`Download folder set to ${picked}`);
    }
  }, [showToast]);

  const handleEnqueueJobs = useCallback((jobs) => {
    const prepared = jobs.map((j) => ({
      ...j,
      status: 'queued',
      phase: 'Waiting in queue...',
      percent: 0,
      speed: null,
      eta: null,
      error: null,
    }));
    setQueue((prev) => [...prepared, ...prev]);
    setActivePage('downloader');
  }, []);

  const handleCancelJob = useCallback((jobId) => {
    window.clipfetch?.cancelDownload?.(jobId);
  }, []);

  const handleRetryJob = useCallback((job) => {
    setQueue((prev) =>
      prev.map((j) =>
        j.id === job.id ? { ...j, status: 'queued', phase: 'Retrying...', percent: 0, error: null } : j
      )
    );
  }, []);

  const handleClearCompleted = useCallback(() => {
    setQueue((prev) => prev.filter((j) => j.status !== 'completed' && j.status !== 'cancelled'));
  }, []);

  const handleRemoveHistory = useCallback(async (id) => {
    const next = await window.clipfetch?.removeHistory?.(id);
    if (next) setHistory(next);
  }, []);

  const handleClearHistory = useCallback(async () => {
    const next = await window.clipfetch?.clearHistory?.();
    if (next) setHistory(next);
    showToast('History cleared.');
  }, [showToast]);

  const handleRequeueFromHistory = useCallback(
    (item) => {
      handleEnqueueJobs([
        {
          id: `re-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
          url: item.url,
          title: item.title,
          uploader: item.uploader,
          thumbnail: item.thumbnail,
          platform: item.platform,
          kind: item.kind || 'video',
          container: settings.defaultContainer || 'mp4',
          audioFormat: settings.defaultAudioFormat || 'mp3',
          audioBitrate: settings.defaultAudioBitrate || '320',
          qualityLabel: item.qualityLabel || item.formatLabel || 'Best',
        },
      ]);
      showToast('Added back to queue.');
    },
    [handleEnqueueJobs, settings, showToast]
  );

  // Drag & Drop video links onto window
  const onDragOver = (e) => {
    e.preventDefault();
    if (!draggingUrl) setDraggingUrl(true);
  };
  const onDragLeave = (e) => {
    if (e.relatedTarget === null) setDraggingUrl(false);
  };
  const onDrop = (e) => {
    e.preventDefault();
    setDraggingUrl(false);
    const raw = e.dataTransfer?.getData('text/uri-list') || e.dataTransfer?.getData('text/plain') || '';
    const match = raw.trim().match(/https?:\/\/\S+/i);
    if (match) {
      setActivePage('downloader');
      setDroppedUrl(match[0]);
      showToast(`Dropped link: ${match[0].slice(0, 44)}...`);
    }
  };

  return (
    <div className="app-shell" onDragOver={onDragOver} onDragLeave={onDragLeave} onDrop={onDrop}>
      <SceneBackground scene={settings.scene} effectsEnabled={settings.effectsEnabled} />

      <Header
        activePage={activePage}
        onNavigate={setActivePage}
        settings={settings}
        onUpdateSettings={updateSettings}
        onOpenArcade={() => setShowArcade(true)}
        onOpenCookies={() => setShowCookies(true)}
        onOpenProfile={() => setShowProfile(true)}
      />

      <main className="cf-main">
        {activePage === 'downloader' && (
          <DownloaderView
            settings={settings}
            onUpdateSettings={updateSettings}
            onPickDir={handlePickDir}
            queue={queue}
            onEnqueueJobs={handleEnqueueJobs}
            onCancelJob={handleCancelJob}
            onClearCompleted={handleClearCompleted}
            onRetryJob={handleRetryJob}
            onToast={showToast}
            droppedUrl={droppedUrl}
            onClearDroppedUrl={() => setDroppedUrl('')}
          />
        )}

        {activePage === 'formats' && (
          <FormatsView
            settings={settings}
            onUpdateSettings={updateSettings}
            engineStatus={engineStatus}
            onRefreshEngine={refreshEngine}
            onToast={showToast}
          />
        )}

        {activePage === 'history' && (
          <HistoryView
            settings={settings}
            history={history}
            onRemove={handleRemoveHistory}
            onClear={handleClearHistory}
            onRequeue={handleRequeueFromHistory}
            onToast={showToast}
          />
        )}

        {activePage === 'webapp' && (
          <WebSyncView
            settings={settings}
            onUpdateSettings={updateSettings}
            onStateImported={(nextSettings, nextHistory) => {
              setSettings((prev) => ({ ...prev, ...nextSettings }));
              setHistory(nextHistory || []);
            }}
            onToast={showToast}
          />
        )}

        {activePage === 'about' && (
          <AboutView settings={settings} engineStatus={engineStatus} onPickDir={handlePickDir} />
        )}

        {activePage === 'contact' && (
          <ContactView settings={settings} engineStatus={engineStatus} onToast={showToast} />
        )}
      </main>

      <footer className="cf-footer">
        <div style={{ display: 'flex', alignItems: 'center', gap: 18, flexWrap: 'wrap' }}>
          <span>
            <span className={`cf-status-dot ${engineStatus?.ytdlp?.found ? 'ok' : 'warn'}`} />
            yt-dlp:{' '}
            {!engineStatus ? 'Checking...' : engineStatus.ytdlp?.found ? engineStatus.ytdlp.version : 'Missing'}
          </span>
          <span>
            <span className={`cf-status-dot ${engineStatus?.ffmpeg?.found ? 'ok' : 'warn'}`} />
            FFmpeg: {!engineStatus ? 'Checking...' : engineStatus.ffmpeg?.found ? 'Ready' : 'Missing'}
          </span>
          <span style={{ opacity: 0.7 }}>72 Languages · Ctrl+G Arcade</span>
        </div>
        <div style={{ display: 'flex', alignItems: 'center', gap: 14, flexWrap: 'wrap' }}>
          <button className="cf-footer-link" onClick={() => setLegalTab('terms')}>Terms</button>
          <button className="cf-footer-link" onClick={() => setLegalTab('privacy')}>Privacy</button>
          <button className="cf-footer-link" onClick={() => setLegalTab('copyright')}>© 2026 Clipfetch</button>
        </div>
      </footer>

      {draggingUrl && (
        <div className="cf-drop-overlay">
          <Link2 size={42} style={{ color: 'var(--accent)' }} />
          <div>Drop any video or playlist link to fetch it!</div>
        </div>
      )}

      {showArcade && (
        <ArcadeModal
          scores={settings.arcadeScores}
          onSaveScore={handleSaveArcadeScore}
          onClose={() => setShowArcade(false)}
        />
      )}

      {showCookies && (
        <CookiesModal
          settings={settings}
          onSave={(partial) => {
            updateSettings(partial);
            showToast('Cookie settings saved.');
          }}
          onSettingsReplaced={(next) => setSettings((prev) => ({ ...prev, ...next }))}
          onClose={() => setShowCookies(false)}
        />
      )}

      {legalTab && (
        <LegalModal
          initialTab={legalTab}
          settings={settings}
          onAccept={async () => {
            const next = await window.clipfetch?.acceptTerms?.();
            if (next) setSettings((prev) => ({ ...prev, ...next }));
            showToast('Terms & Privacy accepted.');
          }}
          onClose={() => setLegalTab(null)}
        />
      )}

      {showProfile && (
        <ProfileModal
          settings={settings}
          onSave={(partial) => {
            updateSettings(partial);
            showToast('Settings saved.');
          }}
          onSettingsReplaced={(next) => setSettings((prev) => ({ ...prev, ...next }))}
          onPickDir={handlePickDir}
          onToast={showToast}
          onClose={() => setShowProfile(false)}
        />
      )}

      {toast && (
        <div className="cf-toast">
          <Sparkles size={14} style={{ color: 'var(--accent)' }} />
          <span>{toast}</span>
        </div>
      )}
    </div>
  );
}

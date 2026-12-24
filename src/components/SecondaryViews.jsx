import React, { useMemo, useState } from 'react';
import {
  Check,
  Copy,
  Cpu,
  Download,
  ExternalLink,
  Film,
  FolderOpen,
  History as HistoryIcon,
  Loader2,
  Music2,
  RefreshCw,
  Search,
  Trash2,
} from 'lucide-react';
import { FORMAT_PRESETS } from '../lib/presets';
import { t } from '../lib/i18n';

export function FormatsView({ settings, onUpdateSettings, engineStatus, onRefreshEngine, onToast }) {
  const lang = settings.lang || 'en';
  const [updating, setUpdating] = useState(false);

  const applyPreset = (p) => {
    if (p.kind === 'audio') {
      onUpdateSettings({
        defaultAudioFormat: p.audioFormat,
        defaultAudioBitrate: p.audioBitrate,
      });
    } else {
      onUpdateSettings({
        defaultContainer: p.container,
        defaultVideoQuality: p.maxHeight ? String(p.maxHeight) : 'best',
      });
    }
    onToast(`Applied default preset: ${p.title}`);
  };

  const handleUpdateYtdlp = async () => {
    setUpdating(true);
    try {
      const res = await window.clipfetch.updateYtdlp();
      onToast(res.message || 'Checked yt-dlp updates.');
      onRefreshEngine();
    } catch (e) {
      onToast(`Update failed: ${e.message}`);
    } finally {
      setUpdating(false);
    }
  };

  return (
    <div>
      <div className="cf-page-head">
        <h1 className="cf-page-title">{t(lang, 'formatsTitle')}</h1>
        <p className="cf-page-subtitle">{t(lang, 'formatsSubtitle')}</p>
      </div>

      <div className="cf-grid-3" style={{ marginBottom: 22 }}>
        {FORMAT_PRESETS.map((p) => {
          const isCurrent =
            p.kind === 'audio'
              ? settings.defaultAudioFormat === p.audioFormat
              : settings.defaultContainer === p.container &&
                String(settings.defaultVideoQuality) === (p.maxHeight ? String(p.maxHeight) : 'best');

          return (
            <div key={p.id} className={`cf-preset-card ${isCurrent ? 'active' : ''}`}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <span className="cf-badge cf-badge-accent">{p.badge}</span>
                {p.kind === 'audio' ? <Music2 size={16} opacity={0.7} /> : <Film size={16} opacity={0.7} />}
              </div>
              <h3 style={{ margin: '4px 0 0', fontSize: 18, fontWeight: 800 }}>{p.title}</h3>
              <p style={{ margin: 0, fontSize: 13, color: 'var(--text-muted)', lineHeight: 1.5, flex: 1 }}>
                {p.summary}
              </p>
              <button
                className={isCurrent ? 'cf-btn-primary cf-btn-sm' : 'cf-pill-btn'}
                style={{ justifyContent: 'center', marginTop: 6 }}
                onClick={() => applyPreset(p)}
              >
                {isCurrent ? (
                  <>
                    <Check size={14} /> Active Default
                  </>
                ) : (
                  'Set as Default'
                )}
              </button>
            </div>
          );
        })}
      </div>

      <section className="cf-card">
        <div className="cf-card-header">
          <h3 className="cf-card-title">
            <Cpu size={17} style={{ color: 'var(--accent)' }} />
            Detected Engine Binaries
          </h3>
          <div style={{ display: 'flex', gap: 8 }}>
            <button className="cf-btn-primary cf-btn-sm" onClick={handleUpdateYtdlp} disabled={updating}>
              {updating ? <Loader2 size={14} className="spin" /> : <Download size={14} />}
              Update yt-dlp
            </button>
            <button className="cf-pill-btn" onClick={onRefreshEngine}>
              <RefreshCw size={14} /> Refresh
            </button>
          </div>
        </div>

        <div className="cf-kv-row">
          <span>yt-dlp Extractor</span>
          <span className="cf-mono">
            {engineStatus?.ytdlp?.found ? engineStatus.ytdlp.version : 'Not found'}
          </span>
        </div>
        <div className="cf-kv-row">
          <span>FFmpeg Merger / Converter</span>
          <span className="cf-mono">
            {engineStatus?.ffmpeg?.found
              ? engineStatus.ffmpeg.version.slice(0, 56)
              : 'Not found'}
          </span>
        </div>
        <div className="cf-kv-row">
          <span>FFprobe Media Inspector</span>
          <span className="cf-mono">
            {engineStatus?.ffprobe?.found
              ? engineStatus.ffprobe.version.slice(0, 56)
              : 'Not found'}
          </span>
        </div>
      </section>
    </div>
  );
}

export function HistoryView({ settings, history, onRemove, onClear, onRequeue, onToast }) {
  const lang = settings.lang || 'en';
  const [query, setQuery] = useState('');
  const [filter, setFilter] = useState('all');

  const stats = useMemo(() => {
    const completed = history.filter((i) => i.status === 'completed').length;
    const failed = history.filter((i) => i.status === 'error').length;
    const videos = history.filter((i) => i.kind === 'video').length;
    const audio = history.filter((i) => i.kind === 'audio').length;
    return { total: history.length, completed, failed, videos, audio };
  }, [history]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return history.filter((item) => {
      if (filter === 'video' && item.kind !== 'video') return false;
      if (filter === 'audio' && item.kind !== 'audio') return false;
      if (filter === 'error' && item.status !== 'error') return false;
      if (!q) return true;
      return (
        String(item.title || '').toLowerCase().includes(q) ||
        String(item.uploader || '').toLowerCase().includes(q) ||
        String(item.url || '').toLowerCase().includes(q)
      );
    });
  }, [history, query, filter]);

  const handleExportCsv = async () => {
    const res = await window.clipfetch?.exportHistoryCsv?.();
    if (res?.ok) onToast('Exported history to CSV!');
  };

  return (
    <div>
      <div className="cf-page-head">
        <h1 className="cf-page-title">{t(lang, 'historyTitle')}</h1>
        <p className="cf-page-subtitle">{t(lang, 'historySubtitle')}</p>
      </div>

      {/* Stats Dashboard */}
      <div className="cf-stats-grid">
        <div className="cf-stat-card">
          <div className="cf-stat-val">{stats.total}</div>
          <div className="cf-stat-lbl">Total Downloads</div>
        </div>
        <div className="cf-stat-card">
          <div className="cf-stat-val" style={{ color: 'var(--success)' }}>{stats.completed}</div>
          <div className="cf-stat-lbl">Completed</div>
        </div>
        <div className="cf-stat-card">
          <div className="cf-stat-val" style={{ color: 'var(--accent)' }}>{stats.videos}</div>
          <div className="cf-stat-lbl">Videos</div>
        </div>
        <div className="cf-stat-card">
          <div className="cf-stat-val" style={{ color: '#f472b6' }}>{stats.audio}</div>
          <div className="cf-stat-lbl">Audio Tracks</div>
        </div>
      </div>

      <section className="cf-card">
        <div className="cf-card-header">
          <div className="cf-url-box" style={{ maxWidth: 420, minHeight: 40 }}>
            <Search size={15} opacity={0.55} />
            <input
              className="cf-url-input"
              style={{ fontSize: 13.5 }}
              placeholder={t(lang, 'searchHistory')}
              value={query}
              onChange={(e) => setQuery(e.target.value)}
            />
          </div>

          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
            {['all', 'video', 'audio', 'error'].map((f) => (
              <button
                key={f}
                className={`cf-pill-btn ${filter === f ? 'active' : ''}`}
                onClick={() => setFilter(f)}
              >
                {f.toUpperCase()}
              </button>
            ))}
            {history.length > 0 && (
              <>
                <button className="cf-pill-btn" onClick={handleExportCsv}>
                  <Download size={14} /> CSV
                </button>
                <button className="cf-pill-btn" onClick={onClear}>
                  <Trash2 size={14} /> {t(lang, 'clearHistory')}
                </button>
              </>
            )}
          </div>
        </div>

        {filtered.length === 0 ? (
          <div className="cf-empty">
            <HistoryIcon size={28} opacity={0.35} style={{ marginBottom: 8 }} />
            <div>{t(lang, 'noHistory')}</div>
          </div>
        ) : (
          <div className="cf-queue-list">
            {filtered.map((item) => (
              <div key={item.id} className="cf-queue-item">
                <div className="cf-queue-thumb">
                  {item.thumbnail ? (
                    <img src={item.thumbnail} alt="" />
                  ) : item.kind === 'audio' ? (
                    <Music2 size={18} opacity={0.55} />
                  ) : (
                    <Film size={18} opacity={0.55} />
                  )}
                </div>

                <div style={{ minWidth: 0 }}>
                  <div className="cf-queue-title">{item.title}</div>
                  <div className="cf-queue-meta" style={{ marginBottom: 0 }}>
                    <span className="cf-badge">{item.platform || 'Media'}</span>
                    <span style={{ color: 'var(--accent)', fontWeight: 700 }}>
                      {item.qualityLabel || item.formatLabel}
                    </span>
                    <span
                      style={{
                        color: item.status === 'completed' ? 'var(--success)' : 'var(--danger)',
                        fontWeight: 700,
                      }}
                    >
                      {item.status}
                    </span>
                    <span>{new Date(item.timestamp).toLocaleString()}</span>
                  </div>
                </div>

                <div className="cf-queue-actions">
                  {item.outputPath && (
                    <button className="cf-icon-btn" title="Open in Folder" onClick={() => window.clipfetch?.showInFolder?.(item.outputPath)}>
                      <FolderOpen size={14} />
                    </button>
                  )}
                  <button className="cf-icon-btn" title="Re-download" onClick={() => onRequeue(item)}>
                    <RefreshCw size={14} />
                  </button>
                  <button className="cf-icon-btn" title="Remove" onClick={() => onRemove(item.id)}>
                    <Trash2 size={14} />
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}

export function AboutView({ settings, engineStatus, onPickDir }) {
  const lang = settings.lang || 'en';
  return (
    <div>
      <div className="cf-page-head">
        <h1 className="cf-page-title">{t(lang, 'aboutTitle')}</h1>
        <p className="cf-page-subtitle">{t(lang, 'aboutSubtitle')}</p>
      </div>

      <section className="cf-card">
        <h3 className="cf-card-title" style={{ marginBottom: 14 }}>Runtime & Engine Environment</h3>
        <div className="cf-kv-row">
          <span>Application</span>
          <span className="cf-mono">Clipfetch Desktop v2.0.0 (72 Languages · Arcade · Web Sync)</span>
        </div>
        <div className="cf-kv-row">
          <span>Platform</span>
          <span className="cf-mono">{engineStatus?.platform} ({engineStatus?.arch})</span>
        </div>
        <div className="cf-kv-row">
          <span>Electron / Node.js</span>
          <span className="cf-mono">{engineStatus?.electronVersion || '—'} / {engineStatus?.nodeVersion || '—'}</span>
        </div>
        <div className="cf-kv-row">
          <span>Linked Web App</span>
          <span className="cf-mono">{settings.siteUrl}</span>
        </div>
        <div className="cf-kv-row">
          <span>yt-dlp Path</span>
          <span className="cf-mono">{engineStatus?.ytdlp?.path || 'Not detected'}</span>
        </div>
        <div className="cf-kv-row">
          <span>FFmpeg Path</span>
          <span className="cf-mono">{engineStatus?.ffmpeg?.path || 'Not detected'}</span>
        </div>
        <div className="cf-kv-row">
          <span>Download Directory</span>
          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <span className="cf-mono">{settings.downloadDir}</span>
            <button className="cf-pill-btn" onClick={onPickDir}>Change</button>
          </div>
        </div>
      </section>
    </div>
  );
}

export function ContactView({ settings, engineStatus, onToast }) {
  const lang = settings.lang || 'en';
  const [copied, setCopied] = useState(false);

  const diagnostics = JSON.stringify(
    {
      app: 'Clipfetch Desktop 2.0.0',
      platform: engineStatus?.platform,
      arch: engineStatus?.arch,
      electron: engineStatus?.electronVersion,
      ytdlp: engineStatus?.ytdlp?.version,
      ffmpeg: engineStatus?.ffmpeg?.version,
      cookiesMode: settings.cookiesMode,
      autoRetryNoCookies: settings.autoRetryNoCookies,
      siteUrl: settings.siteUrl,
      lang: settings.lang,
      theme: settings.theme,
      scene: settings.scene,
    },
    null,
    2
  );

  const copyDiag = async () => {
    await window.clipfetch?.writeClipboard?.(diagnostics);
    setCopied(true);
    onToast('Diagnostics copied to clipboard.');
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <div>
      <div className="cf-page-head">
        <h1 className="cf-page-title">{t(lang, 'contactTitle')}</h1>
        <p className="cf-page-subtitle">{t(lang, 'contactSubtitle')}</p>
      </div>

      <section className="cf-card">
        <div className="cf-card-header">
          <h3 className="cf-card-title">Engine Diagnostics Snapshot</h3>
          <button className="cf-btn-primary cf-btn-sm" onClick={copyDiag}>
            {copied ? <Check size={14} /> : <Copy size={14} />}
            {copied ? t(lang, 'copied') : t(lang, 'copyDiagnostics')}
          </button>
        </div>
        <pre
          className="cf-mono"
          style={{
            margin: 0,
            padding: 16,
            borderRadius: 12,
            background: 'rgba(8, 6, 12, 0.7)',
            border: '1px solid var(--border)',
            overflowX: 'auto',
          }}
        >
          {diagnostics}
        </pre>
      </section>

      <section className="cf-card">
        <h3 className="cf-card-title" style={{ marginBottom: 14 }}>Helpful Links & Troubleshooting</h3>
        <div className="cf-kv-row">
          <span>Your Clipfetch Web App (Google AI Studio)</span>
          <button className="cf-pill-btn" onClick={() => window.clipfetch?.openExternal?.(settings.siteUrl)}>
            <ExternalLink size={14} /> Open Site
          </button>
        </div>
        <div className="cf-kv-row">
          <span>yt-dlp Supported Sites & Docs</span>
          <button className="cf-pill-btn" onClick={() => window.clipfetch?.openExternal?.('https://github.com/yt-dlp/yt-dlp')}>
            <ExternalLink size={14} /> Open GitHub
          </button>
        </div>
        <div className="cf-kv-row">
          <span>Keyboard Shortcuts</span>
          <span style={{ color: 'var(--text-muted)', fontSize: 12.5 }}>
            Ctrl+G Arcade · Ctrl+H History · Ctrl+, Account · Esc Close
          </span>
        </div>
      </section>
    </div>
  );
}

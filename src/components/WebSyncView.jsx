import React, { useState } from 'react';
import {
  Check,
  Copy,
  Download,
  ExternalLink,
  Globe,
  RefreshCw,
  Upload,
} from 'lucide-react';
import { t } from '../lib/i18n';

export default function WebSyncView({
  settings,
  onUpdateSettings,
  onStateImported,
  onToast,
}) {
  const lang = settings.lang || 'en';
  const [urlDraft, setUrlDraft] = useState(settings.siteUrl || 'https://clipfetch1.ai.studio');
  const [showEmbed, setShowEmbed] = useState(false);
  const [syncText, setSyncText] = useState('');
  const [copied, setCopied] = useState(false);

  const saveUrl = () => {
    const clean = urlDraft.trim() || 'https://clipfetch1.ai.studio';
    onUpdateSettings({ siteUrl: clean });
    onToast('Linked Clipfetch Web URL saved.');
  };

  const openCompanion = () => {
    saveUrl();
    window.clipfetch?.openWebCompanion?.(urlDraft.trim());
    onToast('Opened Clipfetch in your default browser for Google Sign-In!');
  };

  const handleExportJson = async () => {
    const res = await window.clipfetch?.exportStateFile?.();
    if (res?.ok) onToast('Exported sync backup JSON!');
  };

  const handleImportJson = async () => {
    try {
      const res = await window.clipfetch?.importStateFile?.();
      if (res?.ok) {
        onStateImported(res.settings, res.history);
        onToast('Synced settings, arcade scores, and history!');
      }
    } catch (e) {
      onToast(`Import failed: ${e.message}`);
    }
  };

  const handleCopySyncCode = async () => {
    const state = await window.clipfetch?.exportState?.();
    const json = JSON.stringify(state);
    await window.clipfetch?.writeClipboard?.(json);
    setCopied(true);
    onToast('Full Sync Data copied to clipboard!');
    setTimeout(() => setCopied(false), 2000);
  };

  const handleApplySyncCode = async () => {
    try {
      const parsed = JSON.parse(syncText);
      const res = await window.clipfetch?.importState?.(parsed);
      onStateImported(res.settings, res.history);
      setSyncText('');
      onToast('Applied Sync Data successfully!');
    } catch {
      onToast('Invalid JSON sync code.');
    }
  };

  return (
    <div>
      <div className="cf-page-head">
        <h1 className="cf-page-title">{t(lang, 'webSyncTitle')}</h1>
        <p className="cf-page-subtitle">{t(lang, 'webSyncSubtitle')}</p>
      </div>

      <section className="cf-card">
        <div className="cf-card-header">
          <h3 className="cf-card-title">
            <Globe size={18} style={{ color: 'var(--accent)' }} />
            Linked Google AI Studio Site
          </h3>
          <span className="cf-badge cf-badge-accent">
            {settings.signedIn ? `Signed in (${settings.authProvider || 'google'})` : 'Live Companion'}
          </span>
        </div>

        {settings.signedIn && (
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              gap: 12,
              padding: 12,
              marginBottom: 14,
              borderRadius: 12,
              background: 'rgba(199,229,56,0.09)',
              border: '1px solid rgba(199,229,56,0.28)',
              flexWrap: 'wrap',
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
              {settings.profileAvatar ? (
                <img
                  src={settings.profileAvatar}
                  alt=""
                  style={{ width: 36, height: 36, borderRadius: '999px', objectFit: 'cover' }}
                />
              ) : (
                <div
                  style={{
                    width: 36,
                    height: 36,
                    borderRadius: '999px',
                    background: 'rgba(199,229,56,0.2)',
                    display: 'grid',
                    placeItems: 'center',
                    fontWeight: 800,
                    color: 'var(--accent)',
                  }}
                >
                  {(settings.profileName || 'U').slice(0, 1).toUpperCase()}
                </div>
              )}
              <div>
                <div style={{ fontWeight: 700, fontSize: 14 }}>{settings.profileName}</div>
                <div style={{ fontSize: 12, color: 'var(--text-muted)' }}>
                  {settings.profileEmail} · Synced via {settings.authProvider || 'google'}
                </div>
              </div>
            </div>
            <span className="cf-badge cf-badge-accent">Connected</span>
          </div>
        )}

        <div style={{ display: 'flex', gap: 10, marginBottom: 14, flexWrap: 'wrap' }}>
          <input
            className="cf-text-field"
            style={{ flex: 1, minWidth: 260 }}
            value={urlDraft}
            onChange={(e) => setUrlDraft(e.target.value)}
            placeholder="https://clipfetch1.ai.studio"
          />
          <button className="cf-pill-btn" style={{ height: 40 }} onClick={saveUrl}>
            Save URL
          </button>
          <button className="cf-btn-primary cf-btn-sm" style={{ height: 40 }} onClick={openCompanion}>
            <Globe size={15} /> Open Browser & Sign In with Google
          </button>
          <button
            className="cf-pill-btn"
            style={{ height: 40 }}
            onClick={() => window.clipfetch?.openExternal?.(urlDraft.trim())}
          >
            <ExternalLink size={14} /> Open in Browser
          </button>
        </div>

        <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
          <button className="cf-pill-btn" onClick={() => setShowEmbed((v) => !v)}>
            <RefreshCw size={14} />
            {showEmbed ? 'Hide Embedded Web View' : 'Embed Live Website Inside App'}
          </button>
        </div>

        {showEmbed && (
          <div style={{ marginTop: 16, borderRadius: 14, overflow: 'hidden', border: '1px solid var(--border-strong)', height: 560, background: '#0c0911' }}>
            <webview
              src={settings.siteUrl || 'https://clipfetch1.ai.studio'}
              partition="persist:clipfetch-web"
              style={{ width: '100%', height: '100%', display: 'flex' }}
            />
          </div>
        )}
      </section>

      <section className="cf-card">
        <div className="cf-card-header">
          <h3 className="cf-card-title">Two-Way Sync (Settings, Themes, History & Arcade Scores)</h3>
          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
            <button className="cf-pill-btn" onClick={handleExportJson}>
              <Download size={14} /> Export Backup (.json)
            </button>
            <button className="cf-pill-btn" onClick={handleImportJson}>
              <Upload size={14} /> Import Backup (.json)
            </button>
            <button className="cf-btn-primary cf-btn-sm" onClick={handleCopySyncCode}>
              {copied ? <Check size={14} /> : <Copy size={14} />}
              {copied ? t(lang, 'copied') : 'Copy Sync Code'}
            </button>
          </div>
        </div>

        <label className="cf-field-label">Paste V2 Sync JSON from your website&rsquo;s /desktop-app page:</label>
        <div style={{ display: 'flex', gap: 10, alignItems: 'flex-start' }}>
          <textarea
            className="cf-text-field cf-mono"
            style={{ minHeight: 84, padding: 10, resize: 'vertical' }}
            value={syncText}
            onChange={(e) => setSyncText(e.target.value)}
            placeholder='{"version":2,"settings":{...},"history":[...]}'
          />
          <button
            className="cf-btn-primary cf-btn-sm"
            style={{ height: 42 }}
            onClick={handleApplySyncCode}
            disabled={!syncText.trim()}
          >
            Apply Sync
          </button>
        </div>
      </section>
    </div>
  );
}

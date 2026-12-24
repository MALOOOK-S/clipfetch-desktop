import React, { useState } from 'react';
import { CheckCircle2, Copyright, FileText, ShieldCheck, X } from 'lucide-react';

export default function LegalModal({ initialTab = 'terms', settings, onAccept, onClose }) {
  const [tab, setTab] = useState(initialTab);

  return (
    <div className="cf-modal-backdrop" onClick={onClose}>
      <div className="cf-modal" style={{ maxWidth: 640 }} onClick={(e) => e.stopPropagation()}>
        <div className="cf-modal-head">
          <h3 className="cf-modal-title" style={{ display: 'flex', alignItems: 'center', gap: 9 }}>
            <ShieldCheck size={19} style={{ color: 'var(--accent)' }} />
            Legal, Privacy & Copyright
          </h3>
          <button className="cf-icon-btn" onClick={onClose}><X size={16} /></button>
        </div>

        <div className="cf-subtabs" style={{ marginBottom: 14 }}>
          <button className={`cf-subtab ${tab === 'terms' ? 'active' : ''}`} onClick={() => setTab('terms')}>
            <FileText size={14} /> Terms of Service
          </button>
          <button className={`cf-subtab ${tab === 'privacy' ? 'active' : ''}`} onClick={() => setTab('privacy')}>
            <ShieldCheck size={14} /> Privacy Policy
          </button>
          <button className={`cf-subtab ${tab === 'copyright' ? 'active' : ''}`} onClick={() => setTab('copyright')}>
            <Copyright size={14} /> Copyright & DMCA
          </button>
          <button className={`cf-subtab ${tab === 'licenses' ? 'active' : ''}`} onClick={() => setTab('licenses')}>
            Licenses
          </button>
        </div>

        <div className="cf-legal-body">
          {tab === 'terms' && (
            <>
              <h4>1. Acceptable Use</h4>
              <p>
                Clipfetch is a local desktop and web companion utility designed for personal archiving and authorized media management.
                By using Clipfetch, you agree to comply with all applicable laws and the terms of service of any website you access.
              </p>
              <h4>2. User Responsibility</h4>
              <p>
                You are solely responsible for the URLs you inspect or download and for ensuring you have the right or permission to save that content.
              </p>
              <h4>3. Disclaimer of Warranty</h4>
              <p>
                Clipfetch is provided &ldquo;AS IS&rdquo; without warranty of any kind. The authors are not liable for any damages, account actions, or data loss arising from use of the app.
              </p>
            </>
          )}

          {tab === 'privacy' && (
            <>
              <h4>Local-First Privacy</h4>
              <p>
                Clipfetch stores your preferences, download history metadata, arcade high scores, saved cookie profiles, and encrypted local account hashes strictly on your device.
              </p>
              <h4>Zero Tracking & No Telemetry</h4>
              <p>
                We do not sell personal data, inject ads, or collect analytics telemetry. Your imported <code>cookies.txt</code> file stays local and is only passed to your local <code>yt-dlp</code> engine.
              </p>
              <h4>Google Sign-In & Web Sync</h4>
              <p>
                When you sign in via your default browser on <code>{settings.siteUrl}</code>, authentication happens directly with Google in your browser. Only public profile fields (name, email, avatar) and your chosen sync preferences return via the local loopback callback.
              </p>
            </>
          )}

          {tab === 'copyright' && (
            <>
              <h4>Respecting Creators & Intellectual Property</h4>
              <p>
                Clipfetch does not host, stream, index, or distribute copyrighted media. All platform names, logos, and trademarks belong to their respective owners.
              </p>
              <h4>Copyright Notice / Contact</h4>
              <p>
                If you believe any repository asset or documentation infringes your rights, please open an issue on the project&rsquo;s GitHub repository for prompt review.
              </p>
              <p style={{ marginTop: 12, color: 'var(--accent)', fontWeight: 700 }}>
                © 2026 Clipfetch (MALOOOK-S). All rights reserved.
              </p>
            </>
          )}

          {tab === 'licenses' && (
            <>
              <h4>Open-Source Components</h4>
              <ul>
                <li><strong>Clipfetch</strong> — MIT License (© 2026 MALOOOK-S)</li>
                <li><strong>Electron</strong> — MIT License</li>
                <li><strong>React &amp; Vite</strong> — MIT License</li>
                <li><strong>Lucide Icons</strong> — ISC License</li>
                <li><strong>yt-dlp</strong> — Unlicense (external local binary)</li>
                <li><strong>FFmpeg</strong> — LGPL / GPL (external local binary)</li>
              </ul>
            </>
          )}
        </div>

        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginTop: 18, gap: 10, flexWrap: 'wrap' }}>
          <span style={{ fontSize: 12, color: 'var(--text-soft)' }}>
            {settings.acceptedTerms
              ? `Accepted on ${new Date(settings.acceptedTermsAt || Date.now()).toLocaleDateString()}`
              : 'Please review and accept our Terms & Privacy Policy.'}
          </span>
          <div style={{ display: 'flex', gap: 10 }}>
            <button className="cf-pill-btn" onClick={onClose}>Close</button>
            <button
              className="cf-btn-primary cf-btn-sm"
              onClick={() => {
                onAccept?.();
                onClose();
              }}
            >
              <CheckCircle2 size={14} /> {settings.acceptedTerms ? 'OK' : 'I Accept Terms & Privacy'}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

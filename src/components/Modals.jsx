import React, { useState } from 'react';
import {
  AlertCircle,
  Check,
  CheckCircle2,
  ExternalLink,
  Eye,
  EyeOff,
  FolderOpen,
  Globe,
  KeyRound,
  Loader2,
  LogOut,
  ShieldCheck,
  User,
  X,
} from 'lucide-react';
import { t } from '../lib/i18n';

export function CookiesModal({ settings, onSave, onSettingsReplaced, onClose }) {
  const lang = settings.lang || 'en';
  const [mode, setMode] = useState(settings.cookiesMode || 'none');
  const [filePath, setFilePath] = useState(settings.cookiesFilePath || '');
  const [browser, setBrowser] = useState(settings.cookiesBrowser || 'chrome');
  const [profileLabel, setProfileLabel] = useState('');
  const [autoFallback, setAutoFallback] = useState(settings.autoRetryNoCookies !== false);
  const [testing, setTesting] = useState(false);
  const [testResult, setTestResult] = useState(null);
  const savedProfiles = settings.savedCookiesProfiles || [];

  const handleBrowse = async () => {
    const picked = await window.clipfetch?.pickCookiesFile?.();
    if (picked) {
      try {
        const persisted = await window.clipfetch?.persistCookiesFile?.(picked);
        setFilePath(persisted || picked);
      } catch {
        setFilePath(picked);
      }
      setMode('file');
    }
  };

  const handleSaveProfile = async () => {
    try {
      const next = await window.clipfetch.saveCookiesProfile({
        label: profileLabel.trim() || (mode === 'file' ? 'My cookies.txt' : `${browser} cookies`),
        mode,
        filePath,
        browser,
      });
      onSettingsReplaced?.(next);
      setProfileLabel('');
      setTestResult({ ok: true, message: 'Saved cookie profile permanently on this device!' });
    } catch (e) {
      setTestResult({ ok: false, message: e.message });
    }
  };

  const handleDeleteProfile = async (id) => {
    const next = await window.clipfetch.deleteCookiesProfile(id);
    onSettingsReplaced?.(next);
  };

  const handleTest = async () => {
    setTesting(true);
    setTestResult(null);
    try {
      const res = await window.clipfetch.testCookies({
        cookiesMode: mode,
        cookiesFilePath: filePath,
        cookiesBrowser: browser,
      });
      setTestResult(res);
    } catch (e) {
      setTestResult({ ok: false, message: e.message });
    } finally {
      setTesting(false);
    }
  };

  return (
    <div className="cf-modal-backdrop" onClick={onClose}>
      <div className="cf-modal" onClick={(e) => e.stopPropagation()}>
        <div className="cf-modal-head">
          <h3 className="cf-modal-title" style={{ display: 'flex', alignItems: 'center', gap: 9 }}>
            <KeyRound size={18} style={{ color: 'var(--accent)' }} />
            {t(lang, 'cookiesTitle')}
          </h3>
          <button className="cf-icon-btn" onClick={onClose}><X size={16} /></button>
        </div>
        <p className="cf-modal-desc">{t(lang, 'cookiesDesc')}</p>

        <div className="cf-radio-group">
          <button className={`cf-radio-btn ${mode === 'none' ? 'active' : ''}`} onClick={() => setMode('none')}>
            Disabled (Best)
          </button>
          <button className={`cf-radio-btn ${mode === 'browser' ? 'active' : ''}`} onClick={() => setMode('browser')}>
            Browser Profile
          </button>
          <button className={`cf-radio-btn ${mode === 'file' ? 'active' : ''}`} onClick={() => setMode('file')}>
            cookies.txt
          </button>
        </div>

        {mode === 'browser' && (
          <div style={{ marginBottom: 14 }}>
            <label className="cf-field-label">Select Browser</label>
            <select className="cf-text-field" value={browser} onChange={(e) => setBrowser(e.target.value)}>
              <option value="chrome">Google Chrome</option>
              <option value="edge">Microsoft Edge</option>
              <option value="firefox">Mozilla Firefox (works while open!)</option>
              <option value="brave">Brave Browser</option>
              <option value="opera">Opera</option>
            </select>
            <p style={{ fontSize: 12, color: 'var(--warning)', marginTop: 8, lineHeight: 1.45 }}>
              Windows locks Chrome/Edge cookies while open. Clipfetch will automatically retry without cookies if locked!
            </p>
          </div>
        )}

        {mode === 'file' && (
          <div style={{ marginBottom: 14 }}>
            <label className="cf-field-label">Path to cookies.txt</label>
            <div style={{ display: 'flex', gap: 8 }}>
              <input
                className="cf-text-field"
                value={filePath}
                onChange={(e) => setFilePath(e.target.value)}
                placeholder="C:\Users\...\cookies.txt"
              />
              <button className="cf-pill-btn" style={{ height: 40 }} onClick={handleBrowse}>
                <FolderOpen size={15} /> {t(lang, 'browse')}
              </button>
            </div>
          </div>
        )}

        <div
          className="cf-check"
          style={{ marginBottom: 14 }}
          onClick={() => setAutoFallback((v) => !v)}
        >
          <span className={`cf-checkbox-box ${autoFallback ? 'checked' : ''}`}>
            {autoFallback && <Check size={12} strokeWidth={3} />}
          </span>
          <span>Auto-fallback to Direct Mode when browser cookies are locked</span>
        </div>

        {/* Persistent Saved Cookie Profiles */}
        {mode !== 'none' && (
          <div style={{ display: 'flex', gap: 8, marginBottom: 14 }}>
            <input
              className="cf-text-field"
              value={profileLabel}
              onChange={(e) => setProfileLabel(e.target.value)}
              placeholder="Profile name (e.g. YouTube Main)"
            />
            <button className="cf-pill-btn" style={{ height: 40 }} onClick={handleSaveProfile}>
              Save Profile
            </button>
          </div>
        )}

        {savedProfiles.length > 0 && (
          <div style={{ marginBottom: 14, display: 'grid', gap: 6 }}>
            <label className="cf-field-label" style={{ marginBottom: 2 }}>Saved Cookie Profiles</label>
            {savedProfiles.map((p) => (
              <div
                key={p.id}
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  gap: 8,
                  padding: '8px 10px',
                  borderRadius: 10,
                  border: '1px solid var(--border)',
                  background: 'rgba(255,255,255,0.04)',
                  fontSize: 12.5,
                }}
              >
                <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                  <strong>{p.label}</strong> · {p.mode === 'file' ? 'cookies.txt' : p.browser}
                </span>
                <div style={{ display: 'flex', gap: 6 }}>
                  <button
                    className="cf-pill-btn"
                    style={{ height: 28, padding: '0 10px', fontSize: 11.5 }}
                    onClick={() => {
                      setMode(p.mode);
                      setFilePath(p.filePath || '');
                      setBrowser(p.browser || 'chrome');
                      setTestResult({ ok: true, message: `Loaded "${p.label}" — click Save to activate.` });
                    }}
                  >
                    Load
                  </button>
                  <button
                    className="cf-icon-btn"
                    style={{ width: 28, height: 28 }}
                    onClick={() => handleDeleteProfile(p.id)}
                    title="Delete profile"
                  >
                    <X size={13} />
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}

        {testResult && (
          <div
            className={`cf-alert ${testResult.ok ? 'cf-alert-success' : ''}`}
            style={{ margin: '0 0 14px', maxWidth: '100%' }}
          >
            {testResult.ok ? <CheckCircle2 size={16} /> : <AlertCircle size={16} />}
            <span style={{ fontSize: 12.5 }}>{testResult.message}</span>
          </div>
        )}

        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
          <button className="cf-pill-btn" onClick={handleTest} disabled={testing}>
            {testing ? <Loader2 size={14} className="spin" /> : <ShieldCheck size={14} />}
            Test Cookies
          </button>
          <div style={{ display: 'flex', gap: 10 }}>
            <button className="cf-pill-btn" onClick={onClose}>{t(lang, 'cancel')}</button>
            <button
              className="cf-btn-primary cf-btn-sm"
              onClick={() => {
                onSave({
                  cookiesMode: mode,
                  cookiesFilePath: filePath,
                  cookiesBrowser: browser,
                  autoRetryNoCookies: autoFallback,
                });
                onClose();
              }}
            >
              {t(lang, 'save')}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

function cleanErr(err, fallback = 'Something went wrong.') {
  const raw = String(err?.message || err || fallback);
  return raw.replace(/^Error invoking remote method '[^']+':\s*(Error:\s*)?/i, '').trim() || fallback;
}

export function ProfileModal({ settings, onSave, onSettingsReplaced, onPickDir, onToast, onClose }) {
  const lang = settings.lang || 'en';
  const [tab, setTab] = useState(settings.signedIn ? 'profile' : 'signin'); // signin | signup | google | profile
  const [name, setName] = useState(settings.profileName || '');
  const [email, setEmail] = useState(settings.profileEmail || '');
  const [password, setPassword] = useState('');
  const [confirmPw, setConfirmPw] = useState('');
  const [showPw, setShowPw] = useState(false);
  const [authError, setAuthError] = useState('');
  const [busy, setBusy] = useState(false);
  const [waitingBrowser, setWaitingBrowser] = useState(false);

  React.useEffect(() => {
    if (!window.clipfetch?.onAuthSyncTimeout) return undefined;
    return window.clipfetch.onAuthSyncTimeout((payload) => {
      setWaitingBrowser(false);
      setAuthError(payload?.message || 'Browser sign-in timed out. Please try again.');
    });
  }, []);

  const handleCancelBrowserAuth = async () => {
    setWaitingBrowser(false);
    await window.clipfetch?.cancelBrowserAuth?.();
    onToast('Cancelled browser sign-in.');
  };

  const [siteUrl, setSiteUrl] = useState(settings.siteUrl || 'https://clipfetch1.ai.studio');
  const [clientId, setClientId] = useState(settings.googleClientId || '');
  const [template, setTemplate] = useState(settings.filenameTemplate || '%(title)s [%(id)s].%(ext)s');
  const [maxConcurrent, setMaxConcurrent] = useState(settings.maxConcurrent || 2);
  const [speedLimit, setSpeedLimit] = useState(settings.speedLimit || '');
  const [notifyOnComplete, setNotifyOnComplete] = useState(settings.notifyOnComplete !== false);

  const handleLocalSignIn = async (e) => {
    e.preventDefault();
    setAuthError('');
    setBusy(true);
    try {
      const res = await window.clipfetch.authSignInLocal({ email, password });
      onSettingsReplaced(res.settings);
      onToast(`Welcome back, ${res.user.name}!`);
      onClose();
    } catch (err) {
      setAuthError(cleanErr(err, 'Sign in failed.'));
    } finally {
      setBusy(false);
    }
  };

  const handleLocalSignUp = async (e) => {
    e.preventDefault();
    setAuthError('');
    if (password.length < 6) {
      setAuthError('Password must be at least 6 characters.');
      return;
    }
    if (password !== confirmPw) {
      setAuthError('Passwords do not match.');
      return;
    }
    setBusy(true);
    try {
      const res = await window.clipfetch.authSignUpLocal({ name, email, password });
      onSettingsReplaced(res.settings);
      onToast(`Account created! Welcome, ${res.user.name}!`);
      onClose();
    } catch (err) {
      setAuthError(cleanErr(err, 'Could not create account.'));
    } finally {
      setBusy(false);
    }
  };

  const handleWebGoogle = async () => {
    setAuthError('');
    onSave({ siteUrl });
    setWaitingBrowser(true);
    try {
      await window.clipfetch.openWebCompanion(siteUrl);
      onToast('Opened your default browser for Google Sign-In!');
    } catch (err) {
      setWaitingBrowser(false);
      setAuthError(cleanErr(err, 'Could not open browser.'));
    }
  };

  const handleDirectGoogleOAuth = async () => {
    setAuthError('');
    setBusy(true);
    try {
      const res = await window.clipfetch.startGoogleOAuth(clientId);
      onSettingsReplaced(res.settings);
      onToast(`Signed in with Google as ${res.user.name || res.user.email}!`);
      onClose();
    } catch (err) {
      setAuthError(cleanErr(err, 'Google OAuth failed.'));
    } finally {
      setBusy(false);
    }
  };

  const handleSignOut = async () => {
    const next = await window.clipfetch.authSignOut();
    onSettingsReplaced(next);
    setTab('signin');
    onToast('Signed out.');
  };

  return (
    <div className="cf-modal-backdrop" onClick={onClose}>
      <div className="cf-modal" style={{ maxWidth: 560 }} onClick={(e) => e.stopPropagation()}>
        <div className="cf-modal-head">
          <h3 className="cf-modal-title" style={{ display: 'flex', alignItems: 'center', gap: 9 }}>
            <User size={18} style={{ color: 'var(--accent)' }} />
            {t(lang, 'profileTitle')}
          </h3>
          <button className="cf-icon-btn" onClick={onClose}><X size={16} /></button>
        </div>
        <p className="cf-modal-desc">{t(lang, 'profileDesc')}</p>

        <div className="cf-subtabs" style={{ marginBottom: 16 }}>
          {settings.signedIn && (
            <button className={`cf-subtab ${tab === 'profile' ? 'active' : ''}`} onClick={() => setTab('profile')}>
              Account & Settings
            </button>
          )}
          {!settings.signedIn && (
            <>
              <button className={`cf-subtab ${tab === 'signin' ? 'active' : ''}`} onClick={() => { setTab('signin'); setAuthError(''); }}>
                Sign In
              </button>
              <button className={`cf-subtab ${tab === 'signup' ? 'active' : ''}`} onClick={() => { setTab('signup'); setAuthError(''); }}>
                Sign Up
              </button>
            </>
          )}
          <button className={`cf-subtab ${tab === 'google' ? 'active' : ''}`} onClick={() => { setTab('google'); setAuthError(''); }}>
            Google & Web Link
          </button>
          {!settings.signedIn && (
            <button className={`cf-subtab ${tab === 'profile' ? 'active' : ''}`} onClick={() => setTab('profile')}>
              App Settings
            </button>
          )}
        </div>

        {authError && (
          <div className="cf-alert" style={{ margin: '0 0 14px', maxWidth: '100%' }}>
            <AlertCircle size={15} />
            <span style={{ fontSize: 12.5 }}>{authError}</span>
          </div>
        )}

        {(tab === 'signin' || tab === 'signup') && (
          <form onSubmit={tab === 'signin' ? handleLocalSignIn : handleLocalSignUp} style={{ display: 'grid', gap: 12 }}>
            <button type="button" className="cf-google-btn" onClick={handleWebGoogle}>
              <Globe size={16} />
              Continue with Google in Browser
              <ExternalLink size={13} opacity={0.7} />
            </button>

            <div className="cf-divider"><span>or use local account (encrypted)</span></div>

            {tab === 'signup' && (
              <div>
                <label className="cf-field-label">Full Name</label>
                <input className="cf-text-field" value={name} onChange={(e) => setName(e.target.value)} placeholder="Malek" required />
              </div>
            )}
            <div>
              <label className="cf-field-label">Email</label>
              <input className="cf-text-field" type="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="you@example.com" required />
            </div>
            <div>
              <label className="cf-field-label">Password</label>
              <div style={{ position: 'relative' }}>
                <input
                  className="cf-text-field"
                  type={showPw ? 'text' : 'password'}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••••"
                  style={{ paddingRight: 40 }}
                  required
                />
                <button
                  type="button"
                  onClick={() => setShowPw((v) => !v)}
                  style={{ position: 'absolute', right: 10, top: 10, background: 'none', border: 'none', opacity: 0.7 }}
                >
                  {showPw ? <EyeOff size={16} /> : <Eye size={16} />}
                </button>
              </div>
            </div>

            {tab === 'signup' && (
              <div>
                <label className="cf-field-label">Confirm Password</label>
                <input
                  className="cf-text-field"
                  type={showPw ? 'text' : 'password'}
                  value={confirmPw}
                  onChange={(e) => setConfirmPw(e.target.value)}
                  placeholder="••••••••"
                  required
                />
              </div>
            )}

            {waitingBrowser && (
              <div className="cf-alert cf-alert-success" style={{ margin: 0, maxWidth: '100%', justifyContent: 'space-between' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 9 }}>
                  <Loader2 size={15} className="spin" />
                  <span style={{ fontSize: 12.5 }}>
                    Waiting for Google Sign-In in your browser...
                  </span>
                </div>
                <button
                  type="button"
                  className="cf-pill-btn"
                  style={{ height: 28, padding: '0 10px', fontSize: 11.5 }}
                  onClick={handleCancelBrowserAuth}
                >
                  Cancel
                </button>
              </div>
            )}

            <button className="cf-btn-primary cf-btn-sm" type="submit" disabled={busy} style={{ height: 42, marginTop: 4 }}>
              {busy ? <Loader2 size={15} className="spin" /> : null}
              {tab === 'signin' ? 'Sign In' : 'Create Account'}
            </button>
          </form>
        )}

        {tab === 'google' && (
          <div style={{ display: 'grid', gap: 14 }}>
            <div>
              <label className="cf-field-label">Your Google AI Studio Clipfetch Site URL</label>
              <input className="cf-text-field" value={siteUrl} onChange={(e) => setSiteUrl(e.target.value)} />
            </div>
            <button className="cf-google-btn" onClick={handleWebGoogle}>
              <Globe size={16} />
              Open Browser & Sign In with Google
              <ExternalLink size={14} />
            </button>

            {waitingBrowser && (
              <div className="cf-alert cf-alert-success" style={{ margin: 0, maxWidth: '100%', justifyContent: 'space-between' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 9 }}>
                  <Loader2 size={15} className="spin" />
                  <span style={{ fontSize: 12.5 }}>Waiting for Google Sign-In in your browser...</span>
                </div>
                <button
                  type="button"
                  className="cf-pill-btn"
                  style={{ height: 28, padding: '0 10px', fontSize: 11.5 }}
                  onClick={handleCancelBrowserAuth}
                >
                  Cancel
                </button>
              </div>
            )}

            <div className="cf-divider"><span>Optional: Direct Desktop Google OAuth 2.0</span></div>

            <div>
              <label className="cf-field-label">Google Cloud OAuth Client ID (Desktop App)</label>
              <input
                className="cf-text-field cf-mono"
                value={clientId}
                onChange={(e) => setClientId(e.target.value)}
                placeholder="123456789-xxxx.apps.googleusercontent.com"
              />
            </div>
            <button className="cf-btn-primary cf-btn-sm" onClick={handleDirectGoogleOAuth} disabled={busy || !clientId.trim()}>
              {busy ? <Loader2 size={14} className="spin" /> : null}
              Sign In Directly with Google OAuth
            </button>
          </div>
        )}

        {tab === 'profile' && (
          <div style={{ display: 'grid', gap: 14 }}>
            {settings.signedIn && (
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: 12, borderRadius: 12, background: 'rgba(199,229,56,0.08)', border: '1px solid rgba(199,229,56,0.25)' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                  {settings.profileAvatar ? (
                    <img src={settings.profileAvatar} alt="" style={{ width: 34, height: 34, borderRadius: '999px' }} />
                  ) : (
                    <User size={22} style={{ color: 'var(--accent)' }} />
                  )}
                  <div>
                    <div style={{ fontWeight: 700, fontSize: 14 }}>{settings.profileName}</div>
                    <div style={{ fontSize: 12, color: 'var(--text-muted)' }}>
                      {settings.profileEmail} · {settings.authProvider || 'local'}
                    </div>
                  </div>
                </div>
                <button className="cf-pill-btn cf-btn-sm" onClick={handleSignOut}>
                  <LogOut size={13} /> Sign Out
                </button>
              </div>
            )}

            <div>
              <label className="cf-field-label">{t(lang, 'outputFolder')}</label>
              <div style={{ display: 'flex', gap: 8 }}>
                <input className="cf-text-field" value={settings.downloadDir || ''} readOnly />
                <button className="cf-pill-btn" style={{ height: 40 }} onClick={onPickDir}>
                  <FolderOpen size={15} /> {t(lang, 'browse')}
                </button>
              </div>
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: '1fr 100px 110px', gap: 10 }}>
              <div>
                <label className="cf-field-label">Filename Template</label>
                <input className="cf-text-field cf-mono" value={template} onChange={(e) => setTemplate(e.target.value)} />
              </div>
              <div>
                <label className="cf-field-label">Parallel</label>
                <select className="cf-text-field" value={maxConcurrent} onChange={(e) => setMaxConcurrent(Number(e.target.value))}>
                  <option value={1}>1</option>
                  <option value={2}>2</option>
                  <option value={3}>3</option>
                  <option value={4}>4</option>
                </select>
              </div>
              <div>
                <label className="cf-field-label">Speed Cap</label>
                <select className="cf-text-field" value={speedLimit} onChange={(e) => setSpeedLimit(e.target.value)}>
                  <option value="">Unlimited</option>
                  <option value="10M">10 MB/s</option>
                  <option value="5M">5 MB/s</option>
                  <option value="2M">2 MB/s</option>
                  <option value="1M">1 MB/s</option>
                </select>
              </div>
            </div>

            <div className="cf-check" onClick={() => setNotifyOnComplete((v) => !v)}>
              <span className={`cf-checkbox-box ${notifyOnComplete ? 'checked' : ''}`}>
                {notifyOnComplete && <Check size={12} strokeWidth={3} />}
              </span>
              <span>Show Windows desktop notification when downloads complete</span>
            </div>

            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 10, marginTop: 4 }}>
              <button className="cf-pill-btn" onClick={onClose}>{t(lang, 'cancel')}</button>
              <button
                className="cf-btn-primary cf-btn-sm"
                onClick={() => {
                  onSave({
                    siteUrl,
                    googleClientId: clientId,
                    filenameTemplate: template.trim() || '%(title)s [%(id)s].%(ext)s',
                    maxConcurrent,
                    speedLimit,
                    notifyOnComplete,
                  });
                  onClose();
                }}
              >
                {t(lang, 'save')}
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ChevronDown,
  Gamepad2,
  Globe,
  KeyRound,
  Palette,
  Search,
  Sparkles,
  User,
} from 'lucide-react';
import { THEMES } from '../lib/presets';
import { LANGUAGES, t } from '../lib/i18n';

export default function Header({
  activePage,
  onNavigate,
  settings,
  onUpdateSettings,
  onOpenArcade,
  onOpenCookies,
  onOpenProfile,
}) {
  const [openMenu, setOpenMenu] = useState(null);
  const [langQuery, setLangQuery] = useState('');
  const [scrolled, setScrolled] = useState(false);
  const headerRef = useRef(null);

  useEffect(() => {
    const close = (e) => {
      if (headerRef.current && !headerRef.current.contains(e.target)) {
        setOpenMenu(null);
      }
    };
    const onScroll = () => setScrolled(window.scrollY > 12);
    window.addEventListener('mousedown', close);
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => {
      window.removeEventListener('mousedown', close);
      window.removeEventListener('scroll', onScroll);
    };
  }, []);

  const currentTheme = THEMES.find((th) => th.id === settings.theme) || THEMES[0];
  const lang = settings.lang || 'en';
  const cookiesActive =
    (settings.cookiesMode === 'file' && Boolean(settings.cookiesFilePath)) ||
    settings.cookiesMode === 'browser';

  const filteredLangs = useMemo(() => {
    const q = langQuery.trim().toLowerCase();
    if (!q) return LANGUAGES;
    return LANGUAGES.filter(
      (l) =>
        l.name.toLowerCase().includes(q) ||
        l.native.toLowerCase().includes(q) ||
        l.code.toLowerCase().includes(q) ||
        l.region.toLowerCase().includes(q)
    );
  }, [langQuery]);

  const navItems = [
    { id: 'downloader', label: t(lang, 'nav.downloader') },
    { id: 'formats', label: t(lang, 'nav.formats') },
    { id: 'history', label: t(lang, 'nav.history') },
    { id: 'webapp', label: t(lang, 'nav.webapp') },
    { id: 'about', label: t(lang, 'nav.about') },
    { id: 'contact', label: t(lang, 'nav.contact') },
  ];

  return (
    <header className={`cf-header ${scrolled ? 'scrolled' : ''}`} ref={headerRef}>
      <div className="cf-brand-group">
        <button className="cf-logo" onClick={() => onNavigate('downloader')}>
          <span>{t(lang, 'brand')}</span>
        </button>

        <nav className="cf-nav" aria-label="Primary navigation">
          {navItems.map((item) => (
            <button
              key={item.id}
              className={`cf-nav-item ${activePage === item.id ? 'active' : ''}`}
              onClick={() => onNavigate(item.id)}
            >
              {item.label}
            </button>
          ))}
        </nav>
      </div>

      <div className="cf-header-controls">
        {/* Searchable World Language Picker (EN & AR pinned first!) */}
        <div className="cf-dropdown">
          <button
            className="cf-pill-btn"
            onClick={() => {
              setOpenMenu(openMenu === 'lang' ? null : 'lang');
              setLangQuery('');
            }}
            title="World Languages (72)"
          >
            <Globe size={15} />
            <span>{lang.toUpperCase()}</span>
            <ChevronDown size={13} opacity={0.7} />
          </button>
          {openMenu === 'lang' && (
            <div className="cf-dropdown-menu lang-menu">
              <div className="lang-search-wrap">
                <Search size={13} opacity={0.55} />
                <input
                  autoFocus
                  placeholder="Search 72 languages..."
                  value={langQuery}
                  onChange={(e) => setLangQuery(e.target.value)}
                />
              </div>
              <div className="lang-list-scroll">
                {filteredLangs.map((l) => (
                  <button
                    key={l.code}
                    className={`cf-dropdown-item ${lang === l.code ? 'selected' : ''}`}
                    onClick={() => {
                      onUpdateSettings({ lang: l.code });
                      setOpenMenu(null);
                    }}
                  >
                    <span style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-start' }}>
                      <span>{l.native}</span>
                      <span style={{ fontSize: 10.5, opacity: 0.6 }}>{l.name} · {l.region}</span>
                    </span>
                    <span style={{ fontSize: 11, opacity: 0.7 }}>{l.code.toUpperCase()}</span>
                  </button>
                ))}
                {!filteredLangs.length && (
                  <div style={{ padding: 12, textAlign: 'center', fontSize: 12, opacity: 0.6 }}>
                    No matching language
                  </div>
                )}
              </div>
            </div>
          )}
        </div>

        {/* Theme */}
        <div className="cf-dropdown">
          <button
            className="cf-pill-btn"
            onClick={() => setOpenMenu(openMenu === 'theme' ? null : 'theme')}
            title="Theme"
          >
            <Palette size={15} />
            <span>{currentTheme.name}</span>
          </button>
          {openMenu === 'theme' && (
            <div className="cf-dropdown-menu">
              {THEMES.map((th) => (
                <button
                  key={th.id}
                  className={`cf-dropdown-item ${settings.theme === th.id ? 'selected' : ''}`}
                  onClick={() => {
                    onUpdateSettings({ theme: th.id });
                    setOpenMenu(null);
                  }}
                >
                  <span>{th.name}</span>
                  <span className="theme-swatch" style={{ background: th.accent }} />
                </button>
              ))}
            </div>
          )}
        </div>

        {/* Real Playable Arcade Games! */}
        <button
          className="cf-icon-btn"
          onClick={onOpenArcade}
          title={`${t(lang, 'arcade')} (Ctrl+G)`}
        >
          <Gamepad2 size={16} />
        </button>

        {/* Live Effects toggle */}
        <button
          className={`cf-icon-btn ${settings.effectsEnabled ? 'active' : ''}`}
          onClick={() => onUpdateSettings({ effectsEnabled: !settings.effectsEnabled })}
          title={settings.effectsEnabled ? 'Animated Scenes On' : 'Static Scene (Low CPU)'}
        >
          <Sparkles size={16} />
        </button>

        {/* Cookies */}
        <button
          className={`cf-pill-btn ${cookiesActive ? 'active' : ''}`}
          onClick={onOpenCookies}
        >
          <KeyRound size={14} />
          <span>{t(lang, 'cookies')}</span>
          {cookiesActive && <span className="cf-dot-ok" />}
        </button>

        {/* Sign in / Google Account */}
        <button className="cf-signin-btn" onClick={onOpenProfile}>
          {settings.profileAvatar ? (
            <img
              src={settings.profileAvatar}
              alt=""
              style={{ width: 18, height: 18, borderRadius: '999px', objectFit: 'cover' }}
            />
          ) : (
            <User size={15} />
          )}
          <span>
            {settings.signedIn && settings.profileName
              ? settings.profileName.split(' ')[0]
              : t(lang, 'signIn')}
          </span>
        </button>
      </div>
    </header>
  );
}

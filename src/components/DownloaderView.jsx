import React, { useEffect, useRef, useState } from 'react';
import {
  AlertCircle,
  Check,
  ChevronDown,
  Clipboard,
  Copy,
  Download,
  ExternalLink,
  Film,
  FolderOpen,
  Info,
  Layers,
  Link2,
  ListVideo,
  Loader2,
  Music2,
  RotateCcw,
  Scissors,
  Shield,
  SlidersHorizontal,
  Square,
  Subtitles,
  Trash2,
  X,
} from 'lucide-react';
import {
  SCENES,
  extractUrls,
  formatBytes,
  formatNumber,
  isLikelyMediaUrl,
} from '../lib/presets';
import { t } from '../lib/i18n';

export default function DownloaderView({
  settings,
  onUpdateSettings,
  onPickDir,
  queue,
  onEnqueueJobs,
  onCancelJob,
  onClearCompleted,
  onRetryJob,
  onToast,
  droppedUrl,
  onClearDroppedUrl,
}) {
  const lang = settings.lang || 'en';
  const [mode, setMode] = useState('single'); // single | playlist | bulk
  const [urlInput, setUrlInput] = useState('');
  const [bulkInput, setBulkInput] = useState('');
  const [bulkPreset, setBulkPreset] = useState('1080-mp4');
  const [sceneMenuOpen, setSceneMenuOpen] = useState(false);
  const sceneRef = useRef(null);

  const [fetching, setFetching] = useState(false);
  const [fetchError, setFetchError] = useState('');
  const [mediaInfo, setMediaInfo] = useState(null);

  // Format selection state
  const [inspectorTab, setInspectorTab] = useState('video'); // video | audio | options
  const [selectedHeight, setSelectedHeight] = useState('best');
  const [container, setContainer] = useState(settings.defaultContainer || 'mp4');
  const [audioFormat, setAudioFormat] = useState(settings.defaultAudioFormat || 'mp3');
  const [audioBitrate, setAudioBitrate] = useState(settings.defaultAudioBitrate || '320');
  const [embedSubtitles, setEmbedSubtitles] = useState(Boolean(settings.embedSubtitles));
  const [subtitleLang, setSubtitleLang] = useState(settings.subtitleLang || 'en,ar');
  const [embedThumbnail, setEmbedThumbnail] = useState(settings.embedThumbnail !== false);
  const [embedMetadata, setEmbedMetadata] = useState(settings.embedMetadata !== false);
  const [sponsorBlock, setSponsorBlock] = useState(Boolean(settings.sponsorBlock));
  const [normalizeAudio, setNormalizeAudio] = useState(false);
  const [clipStart, setClipStart] = useState('');
  const [clipEnd, setClipEnd] = useState('');

  // Playlist selection
  const [selectedIds, setSelectedIds] = useState(new Set());
  const [playlistPreset, setPlaylistPreset] = useState('1080-mp4');
  const [lastAutoDetected, setLastAutoDetected] = useState('');

  useEffect(() => {
    const onDown = (e) => {
      if (sceneRef.current && !sceneRef.current.contains(e.target)) {
        setSceneMenuOpen(false);
      }
    };
    window.addEventListener('mousedown', onDown);
    return () => window.removeEventListener('mousedown', onDown);
  }, []);

  // Handle drag-and-drop URL from App.jsx
  useEffect(() => {
    if (!droppedUrl) return;
    setMode('single');
    setUrlInput(droppedUrl);
    onClearDroppedUrl();
    handleFetch(droppedUrl);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [droppedUrl]);

  const currentScene = SCENES.find((s) => s.id === settings.scene) || SCENES[0];

  const handleClipboardAutoDetect = async () => {
    if (!settings.autoDetectClipboard || mode === 'bulk') return;
    if (urlInput.trim()) return;
    try {
      const text = (await window.clipfetch?.readClipboard?.()) || '';
      const trimmed = text.trim();
      if (trimmed && trimmed !== lastAutoDetected && isLikelyMediaUrl(trimmed)) {
        setUrlInput(trimmed);
        setLastAutoDetected(trimmed);
        onToast(`${t(lang, 'detectedToast')}: ${trimmed.slice(0, 48)}...`);
      }
    } catch {
      // ignore
    }
  };

  const handlePasteClick = async () => {
    try {
      const text = (await window.clipfetch?.readClipboard?.()) || '';
      if (!text.trim()) {
        onToast('Clipboard is empty.');
        return;
      }
      if (mode === 'bulk') {
        setBulkInput((prev) => (prev.trim() ? `${prev.trim()}\n${text.trim()}` : text.trim()));
      } else {
        setUrlInput(text.trim());
      }
    } catch {
      onToast('Could not read clipboard.');
    }
  };

  const handleFetch = async (overrideUrl) => {
    if (mode === 'bulk') {
      const urls = extractUrls(bulkInput);
      if (!urls.length) {
        setFetchError('Paste at least one valid http:// or https:// URL.');
        return;
      }
      setFetchError('');
      const jobs = urls.map((u, idx) => {
        const isAudio = bulkPreset === 'mp3-320' || bulkPreset === 'flac';
        return {
          id: `bulk-${Date.now()}-${idx}`,
          url: u,
          title: u,
          uploader: 'Bulk Queue',
          kind: isAudio ? 'audio' : 'video',
          container: bulkPreset === 'best-mkv' ? 'mkv' : 'mp4',
          maxHeight: bulkPreset === '1080-mp4' ? 1080 : bulkPreset === '720-mp4' ? 720 : null,
          audioFormat: bulkPreset === 'flac' ? 'flac' : 'mp3',
          audioBitrate: bulkPreset === 'flac' ? '0' : '320',
          qualityLabel:
            bulkPreset === 'best-mkv'
              ? 'Best MKV'
              : bulkPreset === '1080-mp4'
              ? '1080p MP4'
              : bulkPreset === '720-mp4'
              ? '720p MP4'
              : bulkPreset === 'flac'
              ? 'FLAC'
              : 'MP3 320k',
          embedSubtitles,
          subtitleLang,
          embedThumbnail,
          embedMetadata,
          sponsorBlock,
        };
      });
      onEnqueueJobs(jobs);
      onToast(`Queued ${jobs.length} links for download!`);
      return;
    }

    const targetUrl = String(overrideUrl ?? urlInput).trim();
    if (!targetUrl) {
      setFetchError('Please paste a video or playlist URL first.');
      return;
    }

    setFetching(true);
    setFetchError('');
    setMediaInfo(null);

    try {
      const info = await window.clipfetch.fetchInfo(targetUrl, mode);
      setMediaInfo(info);
      setClipStart('');
      setClipEnd('');
      if (info.type === 'playlist') {
        setSelectedIds(new Set(info.entries.map((e) => e.id)));
      } else {
        setInspectorTab('video');
        if (info.videoOptions?.length) {
          const preferred =
            info.videoOptions.find((v) => v.height === 1080) || info.videoOptions[0];
          setSelectedHeight(preferred.height);
        } else {
          setSelectedHeight('best');
        }
      }
      if (info.notice) onToast(info.notice);
    } catch (err) {
      setFetchError(err?.message || 'Failed to fetch media info.');
    } finally {
      setFetching(false);
    }
  };

  const handleDownloadSingle = (forceKind = null) => {
    if (!mediaInfo || mediaInfo.type !== 'video') return;
    const kind = forceKind || (inspectorTab === 'audio' ? 'audio' : 'video');
    const clipTag = clipStart || clipEnd ? ` [${clipStart || '0:00'}-${clipEnd || 'end'}]` : '';
    const job = {
      id: `dl-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      url: mediaInfo.url,
      title: `${mediaInfo.title}${clipTag}`,
      uploader: mediaInfo.uploader,
      thumbnail: mediaInfo.thumbnail,
      platform: mediaInfo.platform,
      durationText: mediaInfo.durationText,
      kind,
      container,
      maxHeight: selectedHeight === 'best' ? null : Number(selectedHeight),
      audioFormat,
      audioBitrate,
      qualityLabel:
        kind === 'subtitles'
          ? `SRT (${subtitleLang})`
          : kind === 'audio'
          ? `${audioFormat.toUpperCase()}${audioFormat === 'flac' || audioFormat === 'wav' ? '' : ` ${audioBitrate}k`}`
          : `${selectedHeight === 'best' ? 'Best' : `${selectedHeight}p`} ${container.toUpperCase()}`,
      embedSubtitles,
      subtitleLang,
      embedThumbnail,
      embedMetadata,
      sponsorBlock,
      normalizeAudio,
      clipStart: clipStart.trim(),
      clipEnd: clipEnd.trim(),
    };
    onEnqueueJobs([job]);
    onToast(`Added "${mediaInfo.title.slice(0, 38)}" to queue`);
  };

  const copyCommandPreview = async () => {
    if (!mediaInfo) return;
    const parts = ['yt-dlp'];
    if (inspectorTab === 'audio') {
      parts.push('-x', '--audio-format', audioFormat);
    } else {
      const h = selectedHeight === 'best' ? '' : `[height<=${selectedHeight}]`;
      parts.push('-f', `"bv*${h}+ba/b"`, '--merge-output-format', container);
    }
    if (embedSubtitles) parts.push('--embed-subs', '--sub-langs', subtitleLang);
    if (sponsorBlock) parts.push('--sponsorblock-remove', 'sponsor,intro,outro');
    if (clipStart || clipEnd) parts.push('--download-sections', `"*${clipStart || '00:00'}-${clipEnd || 'inf'}"`);
    parts.push(`"${mediaInfo.url}"`);
    await window.clipfetch?.writeClipboard?.(parts.join(' '));
    onToast('yt-dlp command copied to clipboard!');
  };

  const handleDownloadPlaylist = () => {
    if (!mediaInfo || mediaInfo.type !== 'playlist') return;
    const chosen = mediaInfo.entries.filter((e) => selectedIds.has(e.id));
    if (!chosen.length) {
      onToast('Select at least one playlist item.');
      return;
    }
    const isAudio = playlistPreset === 'mp3-320' || playlistPreset === 'flac';
    const jobs = chosen.map((entry) => ({
      id: `pl-${Date.now()}-${entry.index}-${Math.random().toString(36).slice(2, 5)}`,
      url: entry.url,
      title: entry.title,
      uploader: entry.uploader,
      thumbnail: entry.thumbnail || mediaInfo.thumbnail,
      platform: mediaInfo.platform,
      durationText: entry.durationText,
      playlistIndex: entry.index,
      kind: isAudio ? 'audio' : 'video',
      container: playlistPreset === 'best-mkv' ? 'mkv' : 'mp4',
      maxHeight: playlistPreset === '1080-mp4' ? 1080 : playlistPreset === '720-mp4' ? 720 : null,
      audioFormat: playlistPreset === 'flac' ? 'flac' : 'mp3',
      audioBitrate: playlistPreset === 'flac' ? '0' : '320',
      qualityLabel:
        playlistPreset === 'best-mkv'
          ? 'Best MKV'
          : playlistPreset === '1080-mp4'
          ? '1080p MP4'
          : playlistPreset === '720-mp4'
          ? '720p MP4'
          : playlistPreset === 'flac'
          ? 'FLAC'
          : 'MP3 320k',
      embedSubtitles,
      subtitleLang,
      embedThumbnail,
      embedMetadata,
      sponsorBlock,
    }));
    onEnqueueJobs(jobs);
    onToast(`Queued ${jobs.length} playlist items!`);
  };

  const togglePlaylistItem = (id) => {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const bulkCount = extractUrls(bulkInput).length;
  const completedCount = queue.filter((j) => j.status === 'completed' || j.status === 'cancelled').length;

  return (
    <div>
      {/* Hero */}
      <section className="cf-hero">
        <h1 className="cf-hero-title">
          {t(lang, 'heroTitleLine1')}
          <br />
          {t(lang, 'heroTitleLine2')}
        </h1>
        <p className="cf-hero-subtitle">{t(lang, 'heroSubtitle')}</p>

        {/* Scene Selector Pill */}
        <div className="cf-scene-pill-wrap" ref={sceneRef}>
          <button className="cf-scene-pill" onClick={() => setSceneMenuOpen((v) => !v)}>
            <Film size={15} style={{ color: 'var(--accent)' }} />
            <span>
              {t(lang, 'scene')}: <strong>{currentScene.name}</strong>
            </span>
            <ChevronDown size={14} opacity={0.75} />
          </button>

          {sceneMenuOpen && (
            <div className="cf-dropdown-menu cf-scene-menu">
              {SCENES.map((sc) => (
                <button
                  key={sc.id}
                  className={`cf-dropdown-item ${settings.scene === sc.id ? 'selected' : ''}`}
                  style={{ flexDirection: 'column', alignItems: 'flex-start', gap: 2 }}
                  onClick={() => {
                    onUpdateSettings({ scene: sc.id });
                    setSceneMenuOpen(false);
                  }}
                >
                  <span>{sc.name}</span>
                  <span className="scene-menu-desc">{sc.desc}</span>
                </button>
              ))}
            </div>
          )}
        </div>
      </section>

      {/* Mode Switcher */}
      <div className="cf-modes" role="tablist">
        <button
          className={`cf-mode-tab ${mode === 'single' ? 'active' : ''}`}
          onClick={() => { setMode('single'); setFetchError(''); }}
        >
          <Link2 size={15} /> {t(lang, 'modes.single')}
        </button>
        <button
          className={`cf-mode-tab ${mode === 'playlist' ? 'active' : ''}`}
          onClick={() => { setMode('playlist'); setFetchError(''); }}
        >
          <ListVideo size={15} /> {t(lang, 'modes.playlist')}
        </button>
        <button
          className={`cf-mode-tab ${mode === 'bulk' ? 'active' : ''}`}
          onClick={() => { setMode('bulk'); setFetchError(''); }}
        >
          <Layers size={15} /> {t(lang, 'modes.bulk')}
        </button>
      </div>

      {/* URL Input Section */}
      <section className="cf-input-section">
        <div className="cf-input-row">
          {mode === 'bulk' ? (
            <div className="cf-url-box multiline">
              <Layers size={17} style={{ color: 'var(--text-soft)', marginTop: 3 }} />
              <textarea
                className="cf-url-textarea"
                placeholder={t(lang, 'placeholderBulk')}
                value={bulkInput}
                onChange={(e) => setBulkInput(e.target.value)}
              />
            </div>
          ) : (
            <div className="cf-url-box">
              <Link2 size={17} style={{ color: 'var(--text-soft)' }} />
              <input
                className="cf-url-input"
                type="url"
                placeholder={mode === 'playlist' ? t(lang, 'placeholderPlaylist') : t(lang, 'placeholderSingle')}
                value={urlInput}
                onChange={(e) => setUrlInput(e.target.value)}
                onFocus={handleClipboardAutoDetect}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') handleFetch();
                }}
              />
              {urlInput && (
                <button className="cf-clear-x" onClick={() => { setUrlInput(''); setFetchError(''); }} title="Clear">
                  <X size={13} />
                </button>
              )}
            </div>
          )}

          <div style={{ display: 'flex', flexDirection: mode === 'bulk' ? 'column' : 'row', gap: 10 }}>
            <button className="cf-btn-secondary" onClick={handlePasteClick}>
              <Clipboard size={15} /> {t(lang, 'pasteClipboard')}
            </button>

            <button className="cf-btn-primary" onClick={() => handleFetch()} disabled={fetching}>
              {fetching ? (
                <>
                  <Loader2 size={16} className="spin" /> {t(lang, 'fetching')}
                </>
              ) : mode === 'bulk' ? (
                <>
                  <Download size={16} /> {t(lang, 'queueBulk')} {bulkCount > 0 ? `(${bulkCount})` : ''}
                </>
              ) : (
                t(lang, 'fetchInfo')
              )}
            </button>
          </div>
        </div>

        <div className="cf-meta-row">
          <div style={{ display: 'flex', alignItems: 'center', gap: 16, flexWrap: 'wrap' }}>
            <div className="cf-check" onClick={() => onUpdateSettings({ autoDetectClipboard: !settings.autoDetectClipboard })}>
              <span className={`cf-checkbox-box ${settings.autoDetectClipboard ? 'checked' : ''}`}>
                {settings.autoDetectClipboard && <Check size={12} strokeWidth={3} />}
              </span>
              <span>{t(lang, 'autoDetect')}</span>
            </div>

            {mode === 'bulk' && (
              <select className="cf-inline-select" value={bulkPreset} onChange={(e) => setBulkPreset(e.target.value)}>
                <option value="best-mkv">Best Quality (MKV)</option>
                <option value="1080-mp4">1080p Full HD (MP4)</option>
                <option value="720-mp4">720p HD (MP4)</option>
                <option value="mp3-320">MP3 320 kbps</option>
                <option value="flac">FLAC Lossless</option>
              </select>
            )}
          </div>

          <div className="cf-folder-chip" title={settings.downloadDir}>
            <FolderOpen size={13} />
            <span>{settings.downloadDir}</span>
            <button onClick={onPickDir}>{t(lang, 'browse')}</button>
          </div>
        </div>
      </section>

      {fetchError && (
        <div className="cf-alert">
          <AlertCircle size={18} style={{ flexShrink: 0 }} />
          <span>{fetchError}</span>
        </div>
      )}

      {/* Single Video Format Inspector */}
      {mediaInfo && mediaInfo.type === 'video' && (
        <section className="cf-card">
          {mediaInfo.notice && (
            <div className="cf-alert cf-alert-success" style={{ margin: '0 0 16px', maxWidth: '100%' }}>
              <Info size={16} />
              <span style={{ fontSize: 12.5 }}>{mediaInfo.notice}</span>
            </div>
          )}

          <div className="cf-media-head">
            <div className="cf-thumb-wrap">
              {mediaInfo.thumbnail ? (
                <img src={mediaInfo.thumbnail} alt={mediaInfo.title} />
              ) : (
                <div style={{ width: '100%', height: '100%', display: 'grid', placeItems: 'center' }}>
                  <Film size={28} opacity={0.4} />
                </div>
              )}
              <span className="cf-thumb-duration">{mediaInfo.durationText}</span>
            </div>

            <div>
              <div className="cf-badges">
                <span className="cf-badge cf-badge-accent">{mediaInfo.platform}</span>
                <span className="cf-badge">{mediaInfo.uploader}</span>
                {mediaInfo.viewCount && <span className="cf-badge">{formatNumber(mediaInfo.viewCount)} views</span>}
              </div>
              <h2 className="cf-media-title">{mediaInfo.title}</h2>
              {mediaInfo.description && <p className="cf-media-desc">{mediaInfo.description}</p>}
            </div>
          </div>

          <div className="cf-subtabs">
            <button className={`cf-subtab ${inspectorTab === 'video' ? 'active' : ''}`} onClick={() => setInspectorTab('video')}>
              <Film size={14} /> {t(lang, 'videoTab')}
            </button>
            <button className={`cf-subtab ${inspectorTab === 'audio' ? 'active' : ''}`} onClick={() => setInspectorTab('audio')}>
              <Music2 size={14} /> {t(lang, 'audioTab')}
            </button>
            <button className={`cf-subtab ${inspectorTab === 'options' ? 'active' : ''}`} onClick={() => setInspectorTab('options')}>
              <SlidersHorizontal size={14} /> {t(lang, 'optionsTab')}
            </button>
          </div>

          {inspectorTab === 'video' && (
            <>
              <div className="cf-format-grid">
                <button className={`cf-format-card ${selectedHeight === 'best' ? 'selected' : ''}`} onClick={() => setSelectedHeight('best')}>
                  <span className="cf-badge cf-badge-accent">AUTO</span>
                  <span className="cf-format-res">Best Available</span>
                  <span className="cf-format-sub">Auto merge via FFmpeg</span>
                </button>

                {mediaInfo.videoOptions?.map((opt) => (
                  <button
                    key={opt.height}
                    className={`cf-format-card ${selectedHeight === opt.height ? 'selected' : ''}`}
                    onClick={() => setSelectedHeight(opt.height)}
                  >
                    <span className="cf-badge">{opt.label}</span>
                    <span className="cf-format-res">
                      {opt.height}p{opt.fps > 30 ? ` ${opt.fps}fps` : ''}
                    </span>
                    <span className="cf-format-sub">
                      {opt.vcodec ? opt.vcodec.split('.')[0].toUpperCase() : opt.ext.toUpperCase()}
                      {opt.estimatedSize ? ` · ~${formatBytes(opt.estimatedSize)}` : ''}
                    </span>
                  </button>
                ))}
              </div>
              {!mediaInfo.videoOptions?.length && (
                <p style={{ fontSize: 13, color: 'var(--text-muted)', marginTop: -8 }}>{t(lang, 'noFormats')}</p>
              )}
            </>
          )}

          {inspectorTab === 'audio' && (
            <div className="cf-format-grid">
              {[
                { fmt: 'mp3', bitrate: '320', label: 'MP3 320 kbps', sub: 'Universal max quality' },
                { fmt: 'mp3', bitrate: '192', label: 'MP3 192 kbps', sub: 'Balanced size' },
                { fmt: 'flac', bitrate: '0', label: 'FLAC', sub: 'Lossless archival' },
                { fmt: 'wav', bitrate: '0', label: 'WAV', sub: 'Uncompressed PCM' },
                { fmt: 'm4a', bitrate: '256', label: 'M4A AAC', sub: 'Great for Apple/mobile' },
                { fmt: 'opus', bitrate: '160', label: 'OPUS 160k', sub: 'Modern high efficiency' },
              ].map((a) => {
                const isSelected = audioFormat === a.fmt && audioBitrate === a.bitrate;
                return (
                  <button
                    key={`${a.fmt}-${a.bitrate}`}
                    className={`cf-format-card ${isSelected ? 'selected' : ''}`}
                    onClick={() => { setAudioFormat(a.fmt); setAudioBitrate(a.bitrate); }}
                  >
                    <span className="cf-badge cf-badge-accent">{a.fmt.toUpperCase()}</span>
                    <span className="cf-format-res">{a.label}</span>
                    <span className="cf-format-sub">{a.sub}</span>
                  </button>
                );
              })}
            </div>
          )}

          {inspectorTab === 'options' && (
            <div style={{ display: 'grid', gap: 14, marginBottom: 18 }}>
              <div style={{ padding: 14, borderRadius: 12, background: 'rgba(255,255,255,0.03)', border: '1px solid var(--border)' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 7, fontSize: 13, fontWeight: 700, marginBottom: 10 }}>
                  <Scissors size={14} style={{ color: 'var(--accent)' }} />
                  Clip Trim (Download Only a Section via FFmpeg)
                </div>
                <div style={{ display: 'flex', gap: 10, maxWidth: 360 }}>
                  <input className="cf-text-field" value={clipStart} onChange={(e) => setClipStart(e.target.value)} placeholder="Start (e.g. 00:30)" />
                  <input className="cf-text-field" value={clipEnd} onChange={(e) => setClipEnd(e.target.value)} placeholder="End (e.g. 02:15)" />
                </div>
              </div>

              <div className="cf-check" onClick={() => setEmbedSubtitles((v) => !v)}>
                <span className={`cf-checkbox-box ${embedSubtitles ? 'checked' : ''}`}>
                  {embedSubtitles && <Check size={12} strokeWidth={3} />}
                </span>
                <Subtitles size={15} />
                <span>{t(lang, 'embedSubs')}</span>
              </div>

              <div style={{ display: 'flex', gap: 10, alignItems: 'center', flexWrap: 'wrap' }}>
                <input
                  className="cf-text-field"
                  style={{ maxWidth: 220 }}
                  value={subtitleLang}
                  onChange={(e) => setSubtitleLang(e.target.value)}
                  placeholder="en,ar"
                />
                {mediaInfo.subtitles?.length > 0 && (
                  <select
                    className="cf-inline-select"
                    onChange={(e) => { if (e.target.value) setSubtitleLang(e.target.value); }}
                    defaultValue=""
                  >
                    <option value="">Pick detected track...</option>
                    {mediaInfo.subtitles.slice(0, 20).map((s) => (
                      <option key={`${s.lang}-${s.auto}`} value={s.lang}>
                        {s.name} ({s.lang}){s.auto ? ' [auto]' : ''}
                      </option>
                    ))}
                  </select>
                )}
                <button className="cf-pill-btn" onClick={() => handleDownloadSingle('subtitles')}>
                  <Subtitles size={14} /> {t(lang, 'subsOnly')}
                </button>
              </div>

              <div className="cf-check" onClick={() => setEmbedThumbnail((v) => !v)}>
                <span className={`cf-checkbox-box ${embedThumbnail ? 'checked' : ''}`}>
                  {embedThumbnail && <Check size={12} strokeWidth={3} />}
                </span>
                <span>{t(lang, 'embedThumb')}</span>
              </div>

              <div className="cf-check" onClick={() => setEmbedMetadata((v) => !v)}>
                <span className={`cf-checkbox-box ${embedMetadata ? 'checked' : ''}`}>
                  {embedMetadata && <Check size={12} strokeWidth={3} />}
                </span>
                <span>{t(lang, 'embedMeta')}</span>
              </div>

              <div className="cf-check" onClick={() => setSponsorBlock((v) => !v)}>
                <span className={`cf-checkbox-box ${sponsorBlock ? 'checked' : ''}`}>
                  {sponsorBlock && <Check size={12} strokeWidth={3} />}
                </span>
                <Shield size={15} style={{ color: 'var(--accent)' }} />
                <span>{t(lang, 'sponsorBlock')}</span>
              </div>

              <div className="cf-check" onClick={() => setNormalizeAudio((v) => !v)}>
                <span className={`cf-checkbox-box ${normalizeAudio ? 'checked' : ''}`}>
                  {normalizeAudio && <Check size={12} strokeWidth={3} />}
                </span>
                <Music2 size={15} style={{ color: 'var(--accent)' }} />
                <span>Audio Loudness Balance (FFmpeg loudnorm)</span>
              </div>
            </div>
          )}

          <div className="cf-action-bar">
            <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
              {inspectorTab !== 'audio' && (
                <select className="cf-inline-select" value={container} onChange={(e) => setContainer(e.target.value)}>
                  <option value="mp4">Container: MP4</option>
                  <option value="mkv">Container: MKV</option>
                  <option value="webm">Container: WEBM</option>
                </select>
              )}
              <span className="cf-badge">
                {inspectorTab === 'audio'
                  ? `${audioFormat.toUpperCase()} ${audioFormat === 'flac' || audioFormat === 'wav' ? 'Lossless' : `${audioBitrate}k`}`
                  : `${selectedHeight === 'best' ? 'Best' : `${selectedHeight}p`} · ${container.toUpperCase()}`}
              </span>
              {(clipStart || clipEnd) && <span className="cf-badge cf-badge-accent">Clip {clipStart || '0:00'}→{clipEnd || 'end'}</span>}
              <button className="cf-pill-btn cf-btn-sm" onClick={copyCommandPreview} title="Copy yt-dlp CLI command">
                <Copy size={13} /> CLI
              </button>
            </div>

            <button className="cf-btn-primary cf-btn-sm" style={{ height: 42, padding: '0 22px' }} onClick={() => handleDownloadSingle()}>
              <Download size={16} /> {t(lang, 'downloadNow')}
            </button>
          </div>
        </section>
      )}

      {/* Playlist Inspector */}
      {mediaInfo && mediaInfo.type === 'playlist' && (
        <section className="cf-card">
          <div className="cf-card-header">
            <div>
              <span className="cf-badge cf-badge-accent" style={{ marginBottom: 8 }}>
                {mediaInfo.platform} · {mediaInfo.itemCount} items
              </span>
              <h2 className="cf-media-title" style={{ marginBottom: 0 }}>{mediaInfo.title}</h2>
            </div>

            <div style={{ display: 'flex', gap: 8 }}>
              <button className="cf-pill-btn" onClick={() => setSelectedIds(new Set(mediaInfo.entries.map((e) => e.id)))}>
                {t(lang, 'selectAll')}
              </button>
              <button className="cf-pill-btn" onClick={() => setSelectedIds(new Set())}>
                {t(lang, 'deselectAll')}
              </button>
            </div>
          </div>

          <div className="cf-playlist-list">
            {mediaInfo.entries.map((entry) => {
              const checked = selectedIds.has(entry.id);
              return (
                <div
                  key={entry.id}
                  className={`cf-playlist-row ${checked ? 'checked' : ''}`}
                  onClick={() => togglePlaylistItem(entry.id)}
                >
                  <span className={`cf-checkbox-box ${checked ? 'checked' : ''}`}>
                    {checked && <Check size={12} strokeWidth={3} />}
                  </span>
                  <span style={{ fontSize: 12, color: 'var(--text-soft)', minWidth: 24 }}>{entry.index}</span>
                  {entry.thumbnail ? (
                    <img className="cf-playlist-thumb" src={entry.thumbnail} alt="" />
                  ) : (
                    <div className="cf-playlist-thumb" style={{ display: 'grid', placeItems: 'center' }}>
                      <Film size={15} opacity={0.4} />
                    </div>
                  )}
                  <div style={{ flex: 1, minWidth: 0 }}>
                    <div className="cf-queue-title" style={{ marginBottom: 2 }}>{entry.title}</div>
                    <div style={{ fontSize: 11.5, color: 'var(--text-soft)' }}>
                      {entry.uploader} · {entry.durationText}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>

          <div className="cf-action-bar">
            <select className="cf-inline-select" value={playlistPreset} onChange={(e) => setPlaylistPreset(e.target.value)}>
              <option value="best-mkv">Best Quality (MKV)</option>
              <option value="1080-mp4">1080p Full HD (MP4)</option>
              <option value="720-mp4">720p HD (MP4)</option>
              <option value="mp3-320">MP3 320 kbps</option>
              <option value="flac">FLAC Lossless</option>
            </select>

            <button className="cf-btn-primary cf-btn-sm" style={{ height: 42, padding: '0 22px' }} onClick={handleDownloadPlaylist}>
              <Download size={16} /> {t(lang, 'downloadSelected')} ({selectedIds.size})
            </button>
          </div>
        </section>
      )}

      {/* Active Queue */}
      <section className="cf-card">
        <div className="cf-card-header">
          <h3 className="cf-card-title">
            <Download size={17} style={{ color: 'var(--accent)' }} />
            {t(lang, 'queueTitle')}
            {queue.length > 0 && <span className="cf-badge">{queue.length}</span>}
          </h3>

          <div style={{ display: 'flex', gap: 8 }}>
            <button className="cf-pill-btn" onClick={() => window.clipfetch?.openPath?.(settings.downloadDir)}>
              <FolderOpen size={14} /> {t(lang, 'openFolder')}
            </button>
            {completedCount > 0 && (
              <button className="cf-pill-btn" onClick={onClearCompleted}>
                <Trash2 size={14} /> {t(lang, 'clearCompleted')}
              </button>
            )}
          </div>
        </div>

        {queue.length > 0 && (() => {
          const activeN = queue.filter((j) => j.status === 'downloading' || j.status === 'starting' || j.status === 'merging').length;
          const queuedN = queue.filter((j) => j.status === 'queued').length;
          const doneN = queue.filter((j) => j.status === 'completed').length;
          const errN = queue.filter((j) => j.status === 'error').length;
          const total = Math.max(1, queue.length);
          return (
            <div className="cf-balance-meter" aria-label="Queue balance meter">
              <div className="cf-balance-labels">
                <span><strong style={{ color: 'var(--accent)' }}>{activeN}</strong> Active</span>
                <span><strong style={{ color: '#38bdf8' }}>{queuedN}</strong> Queued</span>
                <span><strong style={{ color: 'var(--success)' }}>{doneN}</strong> Done</span>
                {errN > 0 && <span><strong style={{ color: 'var(--danger)' }}>{errN}</strong> Failed</span>}
              </div>
              <div className="cf-balance-bar">
                <div style={{ width: `${(activeN / total) * 100}%`, background: 'var(--accent)' }} />
                <div style={{ width: `${(queuedN / total) * 100}%`, background: '#38bdf8' }} />
                <div style={{ width: `${(doneN / total) * 100}%`, background: 'var(--success)' }} />
                <div style={{ width: `${(errN / total) * 100}%`, background: 'var(--danger)' }} />
              </div>
            </div>
          );
        })()}

        {queue.length === 0 ? (
          <div className="cf-empty">{t(lang, 'emptyQueue')}</div>
        ) : (
          <div className="cf-queue-list">
            {queue.map((job) => (
              <div key={job.id} className="cf-queue-item">
                <div className="cf-queue-thumb">
                  {job.thumbnail ? (
                    <img src={job.thumbnail} alt="" />
                  ) : job.kind === 'audio' ? (
                    <Music2 size={20} opacity={0.55} />
                  ) : (
                    <Film size={20} opacity={0.55} />
                  )}
                </div>

                <div style={{ minWidth: 0 }}>
                  <div className="cf-queue-title">{job.title}</div>
                  <div className="cf-queue-meta">
                    <span style={{ color: 'var(--accent)', fontWeight: 700 }}>{job.qualityLabel}</span>
                    <span>{job.phase || job.status}</span>
                    {job.speed && <span>{job.speed}</span>}
                    {job.eta && <span>ETA {job.eta}</span>}
                    {job.totalSize && <span>{job.totalSize}</span>}
                    {job.error && <span style={{ color: 'var(--danger)' }}>{job.error}</span>}
                  </div>
                  <div className="cf-progress-track">
                    <div
                      className={`cf-progress-fill ${
                        job.status === 'error' ? 'error' : job.status === 'completed' ? 'completed' : ''
                      }`}
                      style={{ width: `${Math.max(job.status === 'starting' ? 5 : 0, job.percent || 0)}%` }}
                    />
                  </div>
                </div>

                <div className="cf-queue-actions">
                  {(job.status === 'downloading' || job.status === 'starting' || job.status === 'merging') && (
                    <button className="cf-icon-btn" title="Cancel" onClick={() => onCancelJob(job.id)}>
                      <Square size={14} />
                    </button>
                  )}
                  {job.status === 'completed' && job.outputPath && (
                    <>
                      <button className="cf-icon-btn" title="Open File" onClick={() => window.clipfetch?.openPath?.(job.outputPath)}>
                        <ExternalLink size={14} />
                      </button>
                      <button className="cf-icon-btn" title="Reveal in Folder" onClick={() => window.clipfetch?.showInFolder?.(job.outputPath)}>
                        <FolderOpen size={14} />
                      </button>
                    </>
                  )}
                  {(job.status === 'error' || job.status === 'cancelled') && (
                    <button className="cf-icon-btn" title="Retry" onClick={() => onRetryJob(job)}>
                      <RotateCcw size={14} />
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}

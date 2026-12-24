export const THEMES = [
  {
    id: 'bloom-dusk',
    name: 'Bloom Dusk',
    accent: '#c7e538',
    accentHover: '#d7f44c',
    accentInk: '#121506',
    bgBase: '#120c18',
    panelBg: 'rgba(20, 16, 28, 0.78)',
    headerBg: 'rgba(15, 10, 21, 0.92)',
    border: 'rgba(255, 255, 255, 0.12)',
  },
  {
    id: 'midnight-slate',
    name: 'Midnight Slate',
    accent: '#38bdf8',
    accentHover: '#7dd3fc',
    accentInk: '#061522',
    bgBase: '#090e18',
    panelBg: 'rgba(13, 20, 34, 0.80)',
    headerBg: 'rgba(9, 14, 24, 0.94)',
    border: 'rgba(148, 163, 184, 0.18)',
  },
  {
    id: 'emerald-night',
    name: 'Emerald Night',
    accent: '#34d399',
    accentHover: '#6ee7b7',
    accentInk: '#051f16',
    bgBase: '#071411',
    panelBg: 'rgba(10, 26, 22, 0.80)',
    headerBg: 'rgba(7, 20, 17, 0.94)',
    border: 'rgba(110, 231, 183, 0.18)',
  },
  {
    id: 'obsidian-gold',
    name: 'Obsidian Gold',
    accent: '#f5c451',
    accentHover: '#ffd46e',
    accentInk: '#1c1404',
    bgBase: '#0f0d0b',
    panelBg: 'rgba(22, 19, 15, 0.82)',
    headerBg: 'rgba(15, 13, 11, 0.94)',
    border: 'rgba(245, 196, 81, 0.18)',
  },
  {
    id: 'cyber-neon',
    name: 'Cyber Neon',
    accent: '#f472b6',
    accentHover: '#f9a8d4',
    accentInk: '#1c0512',
    bgBase: '#0c0618',
    panelBg: 'rgba(20, 10, 36, 0.80)',
    headerBg: 'rgba(12, 6, 24, 0.94)',
    border: 'rgba(244, 114, 182, 0.22)',
  },
  {
    id: 'sunset-rose',
    name: 'Sunset Rose',
    accent: '#fb923c',
    accentHover: '#fdba74',
    accentInk: '#1e0c02',
    bgBase: '#160b0f',
    panelBg: 'rgba(30, 15, 22, 0.80)',
    headerBg: 'rgba(20, 10, 14, 0.94)',
    border: 'rgba(251, 146, 60, 0.20)',
  },
];

export const SCENES = [
  { id: 'aurora', name: 'Aurora Live', desc: 'Flowing dusk aurora & silhouette horizon' },
  { id: 'cosmic', name: 'Cosmic Drift', desc: 'Nebula glow & drifting starfield' },
  { id: 'rain', name: 'Midnight Rain', desc: 'Bokeh glow & calm rain streaks' },
  { id: 'ember', name: 'Solar Ember', desc: 'Warm violet-amber atmospheric horizon' },
  { id: 'emerald', name: 'Emerald Pulse', desc: 'Calm bioluminescent deep green waves' },
  { id: 'matrix', name: 'Neon Stream', desc: 'Soft digital falling trails' },
  { id: 'minimal', name: 'Minimal Dark', desc: 'Clean static low-CPU gradient' },
];

export const FORMAT_PRESETS = [
  {
    id: 'best-mkv',
    title: 'Master 8K / 4K',
    badge: 'MKV',
    kind: 'video',
    container: 'mkv',
    maxHeight: null,
    summary: 'Highest native video stream + lossless audio merged via FFmpeg.',
  },
  {
    id: 'universal-1080',
    title: 'Universal 1080p',
    badge: 'MP4',
    kind: 'video',
    container: 'mp4',
    maxHeight: 1080,
    summary: 'Crisp Full HD H.264/AAC compatible with Windows, phones, and editors.',
  },
  {
    id: 'compact-720',
    title: 'Compact 720p',
    badge: 'MP4',
    kind: 'video',
    container: 'mp4',
    maxHeight: 720,
    summary: 'Fast downloads and small file size for laptops and quick sharing.',
  },
  {
    id: 'studio-flac',
    title: 'Archival Audio',
    badge: 'FLAC',
    kind: 'audio',
    audioFormat: 'flac',
    audioBitrate: '0',
    summary: 'Lossless uncompressed audio extraction with embedded cover art.',
  },
  {
    id: 'portable-mp3',
    title: 'High-Bitrate MP3',
    badge: 'MP3 320k',
    kind: 'audio',
    audioFormat: 'mp3',
    audioBitrate: '320',
    summary: 'Maximum MP3 fidelity that plays everywhere including car stereos.',
  },
  {
    id: 'modern-opus',
    title: 'Efficiency Audio',
    badge: 'OPUS',
    kind: 'audio',
    audioFormat: 'opus',
    audioBitrate: '160',
    summary: 'Ultra-clean audio at a fraction of the size of legacy MP3.',
  },
];

export function formatBytes(bytes) {
  if (!bytes || !Number.isFinite(bytes) || bytes <= 0) return '—';
  const units = ['B', 'KB', 'MB', 'GB', 'TB'];
  let idx = 0;
  let val = bytes;
  while (val >= 1024 && idx < units.length - 1) {
    val /= 1024;
    idx += 1;
  }
  return `${val >= 100 || idx === 0 ? val.toFixed(0) : val.toFixed(1)} ${units[idx]}`;
}

export function formatNumber(n) {
  if (!n || !Number.isFinite(n)) return '—';
  if (n >= 1_000_000) return `${(n / 1_000_000).toFixed(1)}M`;
  if (n >= 1_000) return `${(n / 1_000).toFixed(1)}K`;
  return String(n);
}

export function isLikelyMediaUrl(text) {
  const s = String(text || '').trim();
  if (!/^https?:\/\/\S+$/i.test(s)) return false;
  return /(youtube\.com|youtu\.be|vimeo\.com|tiktok\.com|instagram\.com|twitter\.com|x\.com|soundcloud\.com|twitch\.tv|reddit\.com|facebook\.com|fb\.watch|dailymotion\.com|bilibili\.com|bandcamp\.com|music\.youtube\.com)/i.test(
    s
  );
}

export function extractUrls(text) {
  const rawLines = String(text || '')
    .split(/[\r\n\s,]+/)
    .map((s) => s.trim())
    .filter((s) => /^https?:\/\/\S+/i.test(s));
  return Array.from(new Set(rawLines));
}

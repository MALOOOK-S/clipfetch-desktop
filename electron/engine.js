const { spawn, execFile } = require('child_process');
const path = require('path');
const fs = require('fs');
const os = require('os');

const activeProcesses = new Map();

function probeCommand(cmd, args = ['--version']) {
  return new Promise((resolve) => {
    execFile(cmd, args, { timeout: 6000, windowsHide: true }, (err, stdout, stderr) => {
      if (err) {
        resolve({ found: false, command: cmd, version: null, path: null });
        return;
      }
      const line = String(stdout || stderr || '').trim().split(/\r?\n/)[0] || 'available';
      resolve({ found: true, command: cmd, version: line, path: cmd });
    });
  });
}

function whereBinary(name) {
  const tool = process.platform === 'win32' ? 'where.exe' : 'which';
  return new Promise((resolve) => {
    execFile(tool, [name], { timeout: 4000, windowsHide: true }, (err, stdout) => {
      if (err || !stdout) {
        resolve(null);
        return;
      }
      const first = String(stdout).trim().split(/\r?\n/)[0];
      resolve(first || null);
    });
  });
}

async function resolveBinary(name, extraCandidates = []) {
  const foundPath = await whereBinary(name);
  if (foundPath) {
    const info = await probeCommand(foundPath, name.startsWith('ff') ? ['-version'] : ['--version']);
    if (info.found) return { ...info, path: foundPath };
  }
  for (const candidate of extraCandidates) {
    if (candidate && fs.existsSync(candidate)) {
      const info = await probeCommand(candidate, name.startsWith('ff') ? ['-version'] : ['--version']);
      if (info.found) return { ...info, path: candidate };
    }
  }
  return probeCommand(name, name.startsWith('ff') ? ['-version'] : ['--version']);
}

async function getEngineStatus() {
  const localAppData = process.env.LOCALAPPDATA || '';
  const [ytdlp, ffmpeg, ffprobe] = await Promise.all([
    resolveBinary('yt-dlp', [
      path.join(localAppData, 'Microsoft', 'WinGet', 'Links', 'yt-dlp.exe'),
    ]),
    resolveBinary('ffmpeg', [
      path.join(localAppData, 'Microsoft', 'WinGet', 'Links', 'ffmpeg.exe'),
    ]),
    resolveBinary('ffprobe', [
      path.join(localAppData, 'Microsoft', 'WinGet', 'Links', 'ffprobe.exe'),
    ]),
  ]);

  return {
    ytdlp,
    ffmpeg,
    ffprobe,
    platform: process.platform,
    arch: process.arch,
    nodeVersion: process.version,
    electronVersion: process.versions.electron || null,
    ffmpegDir: ffmpeg.path && path.isAbsolute(ffmpeg.path) ? path.dirname(ffmpeg.path) : null,
  };
}

function isCookieLockError(text) {
  const s = String(text || '').toLowerCase();
  return (
    s.includes('could not copy chrome cookie') ||
    s.includes('could not copy') && s.includes('cookie database') ||
    s.includes('dpapi') && s.includes('cookie') ||
    s.includes('permission denied') && s.includes('cookies') ||
    s.includes('failed to decrypt with dpapi') ||
    s.includes('issues/7271')
  );
}

function buildCookieArgs(settings, skipCookies = false) {
  if (skipCookies || !settings) return [];
  if (settings.cookiesMode === 'file' && settings.cookiesFilePath && fs.existsSync(settings.cookiesFilePath)) {
    return ['--cookies', settings.cookiesFilePath];
  }
  if (settings.cookiesMode === 'browser' && settings.cookiesBrowser) {
    return ['--cookies-from-browser', settings.cookiesBrowser];
  }
  return [];
}

function formatDuration(seconds) {
  if (!Number.isFinite(seconds) || seconds <= 0) return '—';
  const s = Math.floor(seconds);
  const hrs = Math.floor(s / 3600);
  const mins = Math.floor((s % 3600) / 60);
  const secs = s % 60;
  if (hrs > 0) return `${hrs}:${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
  return `${mins}:${String(secs).padStart(2, '0')}`;
}

function detectPlatform(url) {
  try {
    const host = new URL(url).hostname.replace(/^www\./, '').toLowerCase();
    if (host.includes('youtube') || host === 'youtu.be') return 'YouTube';
    if (host.includes('tiktok')) return 'TikTok';
    if (host.includes('instagram')) return 'Instagram';
    if (host.includes('twitter') || host === 'x.com') return 'X / Twitter';
    if (host.includes('vimeo')) return 'Vimeo';
    if (host.includes('soundcloud')) return 'SoundCloud';
    if (host.includes('twitch')) return 'Twitch';
    if (host.includes('reddit')) return 'Reddit';
    if (host.includes('facebook') || host === 'fb.watch') return 'Facebook';
    if (host.includes('dailymotion')) return 'Dailymotion';
    if (host.includes('bilibili')) return 'Bilibili';
    return host;
  } catch {
    return 'Web';
  }
}

function summarizeFormats(rawFormats = []) {
  const videoHeights = new Map();
  const audioFormats = [];
  let bestAudioSize = 0;

  for (const f of rawFormats) {
    const hasVideo = f.vcodec && f.vcodec !== 'none';
    const hasAudio = f.acodec && f.acodec !== 'none';
    const size = f.filesize || f.filesize_approx || 0;

    if (!hasVideo && hasAudio) {
      if (size > bestAudioSize) bestAudioSize = size;
      audioFormats.push({
        formatId: f.format_id,
        ext: f.ext || 'm4a',
        acodec: f.acodec,
        abr: f.abr ? Math.round(f.abr) : null,
        asr: f.asr || null,
        filesize: size || null,
        note: f.format_note || '',
      });
    }

    if (hasVideo && f.height) {
      const h = Number(f.height);
      const fps = f.fps ? Math.round(f.fps) : 30;
      const existing = videoHeights.get(h);
      const codecScore = (c) => {
        if (!c) return 0;
        if (c.startsWith('av01')) return 4;
        if (c.startsWith('vp9') || c.startsWith('vp09')) return 3;
        if (c.startsWith('avc1') || c.startsWith('h264')) return 2;
        return 1;
      };
      const isBetter =
        !existing ||
        fps > existing.fps ||
        (fps === existing.fps && (size || 0) > (existing.filesize || 0)) ||
        (fps === existing.fps && codecScore(f.vcodec) > codecScore(existing.vcodec));

      if (isBetter) {
        videoHeights.set(h, {
          height: h,
          width: f.width || null,
          fps,
          ext: f.ext || 'mp4',
          vcodec: f.vcodec || '',
          acodec: hasAudio ? f.acodec : 'none',
          hasAudio,
          filesize: size || null,
          formatId: f.format_id,
          label:
            h >= 4320
              ? '8K Ultra HD'
              : h >= 2160
              ? '4K UHD'
              : h >= 1440
              ? '2K QHD'
              : h >= 1080
              ? 'Full HD'
              : h >= 720
              ? 'HD'
              : 'SD',
        });
      }
    }
  }

  const videoOptions = Array.from(videoHeights.values())
    .sort((a, b) => b.height - a.height)
    .map((v) => ({
      ...v,
      estimatedSize: v.filesize ? v.filesize + (v.hasAudio ? 0 : bestAudioSize) : null,
    }));

  const uniqueAudio = audioFormats
    .filter((a) => a.abr)
    .sort((a, b) => (b.abr || 0) - (a.abr || 0))
    .slice(0, 6);

  return { videoOptions, audioOptions: uniqueAudio };
}

function normalizeSingleInfo(json, originalUrl, note) {
  const { videoOptions, audioOptions } = summarizeFormats(json.formats || []);
  const subtitles = Object.entries(json.subtitles || {}).map(([lang, tracks]) => ({
    lang,
    auto: false,
    name: tracks?.[0]?.name || lang,
  }));
  const autoSubs = Object.entries(json.automatic_captions || {})
    .slice(0, 16)
    .map(([lang, tracks]) => ({
      lang,
      auto: true,
      name: tracks?.[0]?.name || lang,
    }));

  return {
    type: 'video',
    id: json.id || String(Date.now()),
    url: json.webpage_url || originalUrl,
    title: json.title || 'Untitled Media',
    uploader: json.uploader || json.channel || json.creator || 'Unknown Creator',
    thumbnail:
      json.thumbnail ||
      (json.thumbnails?.length ? json.thumbnails[json.thumbnails.length - 1].url : null),
    duration: json.duration || 0,
    durationText: formatDuration(json.duration),
    viewCount: json.view_count || null,
    uploadDate: json.upload_date || null,
    platform: json.extractor_key || detectPlatform(originalUrl),
    description: (json.description || '').slice(0, 320),
    videoOptions,
    audioOptions,
    subtitles: [...subtitles.slice(0, 30), ...autoSubs.slice(0, 12)],
    notice: note || null,
  };
}

function normalizePlaylistInfo(json, originalUrl, note) {
  const entries = (json.entries || []).filter(Boolean).map((entry, idx) => ({
    index: idx + 1,
    id: entry.id || `item-${idx + 1}`,
    url:
      entry.url && entry.url.startsWith('http')
        ? entry.url
        : entry.webpage_url ||
          (entry.id ? `https://www.youtube.com/watch?v=${entry.id}` : originalUrl),
    title: entry.title || `Track ${idx + 1}`,
    uploader: entry.uploader || entry.channel || json.uploader || json.channel || 'Unknown',
    duration: entry.duration || 0,
    durationText: formatDuration(entry.duration),
    thumbnail:
      entry.thumbnail ||
      (entry.thumbnails?.length ? entry.thumbnails[entry.thumbnails.length - 1].url : null),
  }));

  return {
    type: 'playlist',
    id: json.id || String(Date.now()),
    url: json.webpage_url || originalUrl,
    title: json.title || 'Untitled Playlist',
    uploader: json.uploader || json.channel || 'Multiple Creators',
    thumbnail:
      json.thumbnail ||
      (json.thumbnails?.length ? json.thumbnails[json.thumbnails.length - 1].url : null) ||
      entries.find((e) => e.thumbnail)?.thumbnail ||
      null,
    platform: json.extractor_key || detectPlatform(originalUrl),
    itemCount: entries.length,
    entries,
    notice: note || null,
  };
}

function runFetchOnce(ytdlpPath, url, mode, settings, skipCookies = false) {
  const isPlaylist = mode === 'playlist';
  const args = [
    '--dump-single-json',
    '--no-warnings',
    '--ignore-errors',
    '--socket-timeout',
    '20',
  ];
  if (isPlaylist) {
    args.push('--flat-playlist', '--yes-playlist');
  } else {
    args.push('--no-playlist');
  }
  args.push(...buildCookieArgs(settings, skipCookies));
  args.push(url);

  return new Promise((resolve, reject) => {
    const proc = spawn(ytdlpPath, args, { windowsHide: true });
    let stdout = '';
    let stderr = '';

    const timer = setTimeout(() => {
      try {
        proc.kill();
      } catch {}
      reject(new Error('Fetching metadata timed out. Check the link or your connection.'));
    }, 60000);

    proc.stdout.on('data', (chunk) => {
      stdout += chunk.toString('utf8');
    });
    proc.stderr.on('data', (chunk) => {
      stderr += chunk.toString('utf8');
    });
    proc.on('error', (err) => {
      clearTimeout(timer);
      reject(new Error(`Failed to launch yt-dlp: ${err.message}`));
    });
    proc.on('close', (code) => {
      clearTimeout(timer);
      const raw = stdout.trim();
      const cleanErr = stderr
        .replace(/\x1b\[[0-9;]*m/g, '')
        .trim()
        .split(/\r?\n/)
        .filter(Boolean)
        .slice(-3)
        .join(' ');
      if (!raw) {
        reject(new Error(cleanErr || `yt-dlp exited with code ${code} without metadata.`));
        return;
      }
      try {
        const json = JSON.parse(raw);
        resolve(json);
      } catch (parseErr) {
        reject(new Error(`Could not parse media info: ${parseErr.message}`));
      }
    });
  });
}

async function fetchMediaInfo(url, mode, settings) {
  const status = await getEngineStatus();
  if (!status.ytdlp.found) {
    throw new Error('yt-dlp is not installed or not found on PATH.');
  }

  const trimmed = String(url || '').trim();
  if (!/^https?:\/\/\S+/i.test(trimmed)) {
    throw new Error('Please enter a valid http:// or https:// URL.');
  }

  let json;
  let notice = null;
  try {
    json = await runFetchOnce(status.ytdlp.path, trimmed, mode, settings, false);
  } catch (err) {
    if (
      settings?.cookiesMode !== 'none' &&
      settings?.autoRetryNoCookies !== false &&
      isCookieLockError(err.message)
    ) {
      json = await runFetchOnce(status.ytdlp.path, trimmed, mode, settings, true);
      notice = 'Browser cookies were locked (browser is open). Automatically fetched without cookies!';
    } else {
      throw err;
    }
  }

  if (json._type === 'playlist' || Array.isArray(json.entries)) {
    return normalizePlaylistInfo(json, trimmed, notice);
  }
  return normalizeSingleInfo(json, trimmed, notice);
}

function normalizeClipSection(start, end) {
  const s = String(start || '').trim();
  const e = String(end || '').trim();
  if (!s && !e) return null;
  return `*${s || '00:00'}-${e || 'inf'}`;
}

function buildDownloadArgs(job, settings, engineStatus, skipCookies = false) {
  const outDir =
    job.downloadDir || settings.downloadDir || path.join(os.homedir(), 'Downloads', 'Clipfetch');
  if (!fs.existsSync(outDir)) {
    fs.mkdirSync(outDir, { recursive: true });
  }

  const template =
    job.filenameTemplate ||
    (job.playlistIndex
      ? `${String(job.playlistIndex).padStart(2, '0')} - %(title)s.%(ext)s`
      : settings.filenameTemplate || '%(title)s [%(id)s].%(ext)s');

  const args = [
    '--newline',
    '--progress',
    '--no-warnings',
    '--no-color',
    '--no-playlist',
    '--progress-template',
    'download:CFPROG|%(progress._percent_str)s|%(progress._speed_str)s|%(progress._eta_str)s|%(progress._total_bytes_str)s|%(progress.status)s',
    '-o',
    path.join(outDir, template),
  ];

  if (engineStatus.ffmpegDir) {
    args.push('--ffmpeg-location', engineStatus.ffmpegDir);
  }

  const speedLimit = job.speedLimit || settings.speedLimit;
  if (speedLimit && /^\d+[KMG]?$/i.test(String(speedLimit).trim())) {
    args.push('--limit-rate', String(speedLimit).trim());
  }

  args.push(...buildCookieArgs(settings, skipCookies));

  // Optional clip trim section via FFmpeg
  const clipSection = normalizeClipSection(job.clipStart, job.clipEnd);
  if (clipSection) {
    args.push('--download-sections', clipSection, '--force-keyframes-at-cuts');
  }

  if (job.kind === 'subtitles') {
    args.push('--skip-download', '--write-subs', '--write-auto-subs', '--convert-subs', 'srt');
    args.push('--sub-langs', job.subtitleLang || settings.subtitleLang || 'en,ar');
  } else if (job.kind === 'audio') {
    const audioFmt = job.audioFormat || 'mp3';
    args.push('-f', 'bestaudio/best', '-x', '--audio-format', audioFmt);
    if (audioFmt === 'mp3' || audioFmt === 'm4a' || audioFmt === 'opus') {
      const q = job.audioBitrate && String(job.audioBitrate) !== '0' ? `${job.audioBitrate}K` : '0';
      args.push('--audio-quality', q);
    } else {
      args.push('--audio-quality', '0');
    }
    if (job.normalizeAudio) {
      args.push('--postprocessor-args', 'ExtractAudio:-af loudnorm');
    }
  } else {
    const container = job.container || 'mp4';
    const maxHeight = job.maxHeight ? Number(job.maxHeight) : null;
    if (maxHeight && Number.isFinite(maxHeight)) {
      if (container === 'mp4') {
        args.push(
          '-f',
          `bv*[height<=${maxHeight}][ext=mp4]+ba[ext=m4a]/bv*[height<=${maxHeight}]+ba/b[height<=${maxHeight}]/b`
        );
      } else {
        args.push('-f', `bv*[height<=${maxHeight}]+ba/b[height<=${maxHeight}]/b`);
      }
    } else {
      if (container === 'mp4') {
        args.push('-f', 'bv*[ext=mp4]+ba[ext=m4a]/bv*+ba/b');
      } else {
        args.push('-f', 'bv*+ba/b');
      }
    }
    args.push('--merge-output-format', container);
  }

  if (job.kind !== 'subtitles' && job.embedSubtitles) {
    args.push('--write-subs', '--write-auto-subs', '--embed-subs');
    args.push('--sub-langs', job.subtitleLang || settings.subtitleLang || 'en,ar');
  }

  if (job.kind !== 'subtitles' && job.embedThumbnail) {
    args.push('--embed-thumbnail');
  }

  if (job.kind !== 'subtitles' && job.embedMetadata) {
    args.push('--embed-metadata');
  }

  if (job.sponsorBlock ?? settings.sponsorBlock) {
    args.push('--sponsorblock-remove', settings.sponsorBlockCategories || 'sponsor,intro,outro');
  }

  args.push(job.url);
  return { args, outDir };
}

function runDownloadAttempt(job, settings, status, onEvent, skipCookies = false) {
  return new Promise((resolve) => {
    const { args, outDir } = buildDownloadArgs(job, settings, status, skipCookies);

    onEvent({
      jobId: job.id,
      status: 'starting',
      phase: skipCookies
        ? 'Retrying without locked browser cookies...'
        : 'Connecting to source...',
      percent: skipCookies ? 2 : 0,
      downloadDir: outDir,
    });

    const proc = spawn(status.ytdlp.path, args, { windowsHide: true });
    activeProcesses.set(job.id, proc);

    let detectedFile = null;
    let lastError = '';
    let allErr = '';
    let stdoutBuf = '';

    const handleLine = (rawLine) => {
      const line = rawLine.trim();
      if (!line) return;

      if (line.startsWith('CFPROG|')) {
        const [, pctStr, speedStr, etaStr, totalStr] = line.split('|');
        const pctNum = parseFloat(String(pctStr || '').replace('%', '').trim());
        onEvent({
          jobId: job.id,
          status: 'downloading',
          phase: skipCookies ? 'Downloading (direct mode)...' : 'Downloading stream...',
          percent: Number.isFinite(pctNum) ? Math.min(99, Math.max(0, pctNum)) : undefined,
          speed: speedStr && speedStr !== 'NA' ? speedStr.trim() : null,
          eta: etaStr && etaStr !== 'NA' ? etaStr.trim() : null,
          totalSize: totalStr && totalStr !== 'NA' ? totalStr.trim() : null,
        });
        return;
      }

      const destMatch = line.match(/\[download\] Destination:\s*(.+)$/);
      if (destMatch) {
        detectedFile = destMatch[1].trim();
        onEvent({
          jobId: job.id,
          status: 'downloading',
          phase: 'Downloading...',
          outputPath: detectedFile,
        });
        return;
      }

      const alreadyMatch = line.match(/\[download\]\s+(.+?)\s+has already been downloaded/);
      if (alreadyMatch) {
        detectedFile = alreadyMatch[1].trim();
        return;
      }

      const mergeMatch = line.match(/\[Merger\] Merging formats into "(.+)"/);
      if (mergeMatch) {
        detectedFile = mergeMatch[1].trim();
        onEvent({
          jobId: job.id,
          status: 'merging',
          phase: 'Merging via FFmpeg...',
          percent: 99,
          outputPath: detectedFile,
        });
        return;
      }

      const extractMatch = line.match(/\[ExtractAudio\] Destination:\s*(.+)$/);
      if (extractMatch) {
        detectedFile = extractMatch[1].trim();
        onEvent({
          jobId: job.id,
          status: 'merging',
          phase: 'Converting audio via FFmpeg...',
          percent: 98,
          outputPath: detectedFile,
        });
        return;
      }

      if (
        line.startsWith('[EmbedSubtitle]') ||
        line.startsWith('[Metadata]') ||
        line.startsWith('[ThumbnailsConvertor]') ||
        line.startsWith('[SponsorBlock]')
      ) {
        onEvent({
          jobId: job.id,
          status: 'merging',
          phase: 'Embedding metadata & artwork...',
          percent: 99,
        });
      }
    };

    proc.stdout.on('data', (chunk) => {
      stdoutBuf += chunk.toString('utf8');
      const lines = stdoutBuf.split(/\r?\n/);
      stdoutBuf = lines.pop() || '';
      for (const line of lines) handleLine(line);
    });

    proc.stderr.on('data', (chunk) => {
      const text = chunk.toString('utf8').replace(/\x1b\[[0-9;]*m/g, '').trim();
      if (text) {
        allErr += '\n' + text;
        lastError = text.split(/\r?\n/).slice(-2).join(' ');
      }
    });

    proc.on('close', (code) => {
      if (stdoutBuf.trim()) handleLine(stdoutBuf);
      const wasCancelled = proc.__cancelled === true;
      activeProcesses.delete(job.id);
      resolve({
        code,
        wasCancelled,
        detectedFile,
        outDir,
        lastError,
        allErr,
      });
    });

    proc.on('error', (err) => {
      activeProcesses.delete(job.id);
      resolve({
        code: -1,
        wasCancelled: false,
        detectedFile: null,
        outDir,
        lastError: err.message,
        allErr: err.message,
      });
    });
  });
}

async function startDownload(job, settings, onEvent) {
  const status = await getEngineStatus();
  if (!status.ytdlp.found) {
    onEvent({
      jobId: job.id,
      status: 'error',
      phase: 'Failed',
      error: 'yt-dlp is not installed or not found on PATH.',
    });
    return;
  }

  let result = await runDownloadAttempt(job, settings, status, onEvent, false);

  // Automatic smart recovery when Chrome/Edge/Brave cookie DB is locked on Windows!
  if (
    !result.wasCancelled &&
    result.code !== 0 &&
    settings?.cookiesMode !== 'none' &&
    settings?.autoRetryNoCookies !== false &&
    isCookieLockError(result.allErr)
  ) {
    result = await runDownloadAttempt(job, settings, status, onEvent, true);
  }

  if (result.wasCancelled) {
    onEvent({
      jobId: job.id,
      status: 'cancelled',
      phase: 'Cancelled',
      percent: 0,
    });
    return;
  }

  if (result.code === 0) {
    onEvent({
      jobId: job.id,
      status: 'completed',
      phase: 'Completed',
      percent: 100,
      outputPath: result.detectedFile,
      downloadDir: result.outDir,
    });
  } else {
    let friendlyErr = result.lastError || `Download exited with code ${result.code}`;
    if (isCookieLockError(result.allErr)) {
      friendlyErr =
        'Browser cookies are locked. Close your browser or switch Cookies to Disabled / cookies.txt.';
    }
    onEvent({
      jobId: job.id,
      status: 'error',
      phase: 'Failed',
      error: friendlyErr,
    });
  }
}

async function testCookies(settings) {
  const status = await getEngineStatus();
  if (!status.ytdlp.found) return { ok: false, message: 'yt-dlp not found.' };
  if (settings.cookiesMode === 'none') {
    return { ok: true, message: 'Direct mode (no cookies needed for public videos).' };
  }
  if (settings.cookiesMode === 'file') {
    if (!settings.cookiesFilePath || !fs.existsSync(settings.cookiesFilePath)) {
      return { ok: false, message: 'cookies.txt file does not exist.' };
    }
    return { ok: true, message: 'cookies.txt file found and ready.' };
  }
  try {
    await runFetchOnce(
      status.ytdlp.path,
      'https://www.youtube.com/watch?v=dQw4w9WgXcQ',
      'single',
      settings,
      false
    );
    return { ok: true, message: `${settings.cookiesBrowser} cookies read successfully!` };
  } catch (err) {
    if (isCookieLockError(err.message)) {
      return {
        ok: false,
        locked: true,
        message: `${settings.cookiesBrowser} is currently open and locking its cookies DB. Close the browser, use cookies.txt, or switch to Disabled (auto-fallback is ON).`,
      };
    }
    return { ok: false, message: err.message };
  }
}

async function updateYtdlp() {
  const status = await getEngineStatus();
  if (!status.ytdlp.found) return { ok: false, message: 'yt-dlp not found.' };
  return new Promise((resolve) => {
    execFile(status.ytdlp.path, ['-U'], { timeout: 60000, windowsHide: true }, (err, stdout, stderr) => {
      const msg = String(stdout || stderr || err?.message || 'Done').trim();
      resolve({ ok: !err, message: msg.split(/\r?\n/).slice(-3).join(' ') });
    });
  });
}

function cancelDownload(jobId) {
  const proc = activeProcesses.get(jobId);
  if (!proc) return false;
  proc.__cancelled = true;
  try {
    if (process.platform === 'win32' && proc.pid) {
      spawn('taskkill', ['/pid', String(proc.pid), '/f', '/t'], { windowsHide: true });
    } else {
      proc.kill('SIGTERM');
    }
    return true;
  } catch {
    return false;
  }
}

function cancelAllDownloads() {
  for (const jobId of activeProcesses.keys()) {
    cancelDownload(jobId);
  }
}

module.exports = {
  getEngineStatus,
  fetchMediaInfo,
  startDownload,
  cancelDownload,
  cancelAllDownloads,
  detectPlatform,
  testCookies,
  updateYtdlp,
  isCookieLockError,
};

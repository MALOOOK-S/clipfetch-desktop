package com.clipfetch.app;

import android.content.ClipData;
import android.content.ClipboardManager;
import android.content.Context;
import android.content.Intent;
import android.media.MediaScannerConnection;
import android.net.Uri;
import android.os.Environment;

import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import com.yausername.ffmpeg.FFmpeg;
import com.yausername.youtubedl_android.YoutubeDL;
import com.yausername.youtubedl_android.YoutubeDLRequest;
import com.yausername.youtubedl_android.YoutubeDLResponse;

import java.io.File;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;

@CapacitorPlugin(name = "ClipfetchEngine")
public class ClipfetchEnginePlugin extends Plugin {
    private static boolean initialized = false;
    private static final ExecutorService executor = Executors.newCachedThreadPool();

    private synchronized void ensureInit() throws Exception {
        if (!initialized) {
            Context ctx = getContext().getApplicationContext();
            YoutubeDL.getInstance().init(ctx);
            FFmpeg.getInstance().init(ctx);
            initialized = true;
        }
    }

    private File getDownloadDir() {
        File dir = new File(
            Environment.getExternalStoragePublicDirectory(Environment.DIRECTORY_DOWNLOADS),
            "Clipfetch"
        );
        if (!dir.exists()) {
            dir.mkdirs();
        }
        return dir;
    }

    @PluginMethod
    public void getEngineStatus(PluginCall call) {
        executor.execute(() -> {
            JSObject out = new JSObject();
            try {
                ensureInit();
                String ver = YoutubeDL.getInstance().version(getContext().getApplicationContext());
                JSObject ytdlp = new JSObject();
                ytdlp.put("found", true);
                ytdlp.put("version", ver != null ? ver : "Android");
                ytdlp.put("path", "embedded://youtubedl-android");

                JSObject ffmpeg = new JSObject();
                ffmpeg.put("found", true);
                ffmpeg.put("version", "embedded FFmpeg");
                ffmpeg.put("path", "embedded://ffmpeg");

                out.put("ytdlp", ytdlp);
                out.put("ffmpeg", ffmpeg);
                out.put("ffprobe", ffmpeg);
                out.put("platform", "android");
                out.put("arch", System.getProperty("os.arch"));
                call.resolve(out);
            } catch (Exception e) {
                JSObject missing = new JSObject();
                missing.put("found", false);
                missing.put("version", e.getMessage());
                out.put("ytdlp", missing);
                out.put("ffmpeg", missing);
                out.put("ffprobe", missing);
                out.put("platform", "android");
                call.resolve(out);
            }
        });
    }

    @PluginMethod
    public void updateYtdlp(PluginCall call) {
        executor.execute(() -> {
            try {
                ensureInit();
                YoutubeDL.UpdateStatus status = YoutubeDL.getInstance().updateYoutubeDL(
                    getContext().getApplicationContext(),
                    YoutubeDL.UpdateChannel._STABLE
                );
                JSObject res = new JSObject();
                res.put("ok", true);
                res.put("message", "yt-dlp status: " + (status != null ? status.name() : "DONE"));
                call.resolve(res);
            } catch (Exception e) {
                JSObject res = new JSObject();
                res.put("ok", false);
                res.put("message", e.getMessage());
                call.resolve(res);
            }
        });
    }

    @PluginMethod
    public void fetchInfo(PluginCall call) {
        String url = call.getString("url", "");
        String mode = call.getString("mode", "single");
        if (url == null || !url.trim().startsWith("http")) {
            call.reject("Please enter a valid http:// or https:// URL.");
            return;
        }

        executor.execute(() -> {
            try {
                ensureInit();
                YoutubeDLRequest req = new YoutubeDLRequest(url.trim());
                req.addOption("--dump-single-json");
                req.addOption("--no-warnings");
                req.addOption("--ignore-errors");
                if ("playlist".equals(mode)) {
                    req.addOption("--flat-playlist");
                    req.addOption("--yes-playlist");
                } else {
                    req.addOption("--no-playlist");
                }
                YoutubeDLResponse resp = YoutubeDL.getInstance().execute(req);
                String out = resp.getOut();
                if (out == null || out.trim().isEmpty()) {
                    call.reject(resp.getErr() != null ? resp.getErr() : "Empty response from yt-dlp.");
                    return;
                }
                JSObject result = new JSObject();
                result.put("rawJson", out.trim());
                call.resolve(result);
            } catch (Exception e) {
                call.reject("Fetch failed: " + e.getMessage());
            }
        });
    }

    @PluginMethod
    public void startDownload(PluginCall call) {
        JSObject job = call.getObject("job");
        if (job == null) {
            call.reject("Missing job payload");
            return;
        }
        String jobId = job.getString("id", String.valueOf(System.currentTimeMillis()));
        String url = job.getString("url", "");
        String title = job.getString("title", url);
        String kind = job.getString("kind", "video");
        String container = job.getString("container", "mp4");
        String audioFormat = job.getString("audioFormat", "mp3");
        String audioBitrate = job.getString("audioBitrate", "320");
        Integer maxHeight = job.getInteger("maxHeight", 0);
        boolean embedSubs = Boolean.TRUE.equals(job.getBoolean("embedSubtitles", false));
        String subLang = job.getString("subtitleLang", "en,ar");
        boolean embedThumb = Boolean.TRUE.equals(job.getBoolean("embedThumbnail", true));
        boolean embedMeta = Boolean.TRUE.equals(job.getBoolean("embedMetadata", true));
        boolean sponsorBlock = Boolean.TRUE.equals(job.getBoolean("sponsorBlock", false));
        boolean normalizeAudio = Boolean.TRUE.equals(job.getBoolean("normalizeAudio", false));
        String clipStart = job.getString("clipStart", "");
        String clipEnd = job.getString("clipEnd", "");

        JSObject started = new JSObject();
        started.put("started", true);
        started.put("jobId", jobId);
        call.resolve(started);

        executor.execute(() -> {
            File outDir = getDownloadDir();
            JSObject startEvt = new JSObject();
            startEvt.put("jobId", jobId);
            startEvt.put("url", url);
            startEvt.put("title", title);
            startEvt.put("kind", kind);
            startEvt.put("qualityLabel", job.getString("qualityLabel", ""));
            startEvt.put("status", "starting");
            startEvt.put("phase", "Initializing Android engine...");
            startEvt.put("percent", 2);
            startEvt.put("downloadDir", outDir.getAbsolutePath());
            notifyListeners("downloadProgress", startEvt);

            try {
                ensureInit();
                YoutubeDLRequest req = new YoutubeDLRequest(url);
                req.addOption("--no-playlist");
                req.addOption("--no-warnings");
                req.addOption("-o", outDir.getAbsolutePath() + "/%(title)s [%(id)s].%(ext)s");

                if ((clipStart != null && !clipStart.isEmpty()) || (clipEnd != null && !clipEnd.isEmpty())) {
                    String s = (clipStart == null || clipStart.isEmpty()) ? "00:00" : clipStart;
                    String e = (clipEnd == null || clipEnd.isEmpty()) ? "inf" : clipEnd;
                    req.addOption("--download-sections", "*" + s + "-" + e);
                    req.addOption("--force-keyframes-at-cuts");
                }

                if ("subtitles".equals(kind)) {
                    req.addOption("--skip-download");
                    req.addOption("--write-subs");
                    req.addOption("--write-auto-subs");
                    req.addOption("--convert-subs", "srt");
                    req.addOption("--sub-langs", subLang);
                } else if ("audio".equals(kind)) {
                    req.addOption("-f", "bestaudio/best");
                    req.addOption("-x");
                    req.addOption("--audio-format", audioFormat);
                    if ("mp3".equals(audioFormat) || "m4a".equals(audioFormat) || "opus".equals(audioFormat)) {
                        String q = (audioBitrate != null && !"0".equals(audioBitrate)) ? audioBitrate + "K" : "0";
                        req.addOption("--audio-quality", q);
                    } else {
                        req.addOption("--audio-quality", "0");
                    }
                    if (normalizeAudio) {
                        req.addOption("--postprocessor-args", "ExtractAudio:-af loudnorm");
                    }
                } else {
                    if (maxHeight != null && maxHeight > 0) {
                        if ("mp4".equals(container)) {
                            req.addOption("-f", "bv*[height<=" + maxHeight + "][ext=mp4]+ba[ext=m4a]/bv*[height<=" + maxHeight + "]+ba/b[height<=" + maxHeight + "]/b");
                        } else {
                            req.addOption("-f", "bv*[height<=" + maxHeight + "]+ba/b[height<=" + maxHeight + "]/b");
                        }
                    } else {
                        if ("mp4".equals(container)) {
                            req.addOption("-f", "bv*[ext=mp4]+ba[ext=m4a]/bv*+ba/b");
                        } else {
                            req.addOption("-f", "bv*+ba/b");
                        }
                    }
                    req.addOption("--merge-output-format", container);
                }

                if (!"subtitles".equals(kind) && embedSubs) {
                    req.addOption("--write-subs");
                    req.addOption("--write-auto-subs");
                    req.addOption("--embed-subs");
                    req.addOption("--sub-langs", subLang);
                }
                if (!"subtitles".equals(kind) && embedThumb) {
                    req.addOption("--embed-thumbnail");
                }
                if (!"subtitles".equals(kind) && embedMeta) {
                    req.addOption("--embed-metadata");
                }
                if (sponsorBlock) {
                    req.addOption("--sponsorblock-remove", "sponsor,intro,outro");
                }

                YoutubeDL.getInstance().execute(req, jobId, (progress, etaInSeconds, line) -> {
                    JSObject evt = new JSObject();
                    evt.put("jobId", jobId);
                    evt.put("status", progress >= 99 ? "merging" : "downloading");
                    evt.put("phase", progress >= 99 ? "Merging via FFmpeg..." : "Downloading on device...");
                    evt.put("percent", Math.max(0, Math.min(99, Math.round(progress))));
                    if (etaInSeconds >= 0) {
                        evt.put("eta", etaInSeconds + "s");
                    }
                    notifyListeners("downloadProgress", evt);
                    return kotlin.Unit.INSTANCE;
                });

                // Trigger Android MediaScanner so file appears in Gallery / Music / Files
                MediaScannerConnection.scanFile(
                    getContext().getApplicationContext(),
                    new String[]{ outDir.getAbsolutePath() },
                    null,
                    null
                );

                JSObject done = new JSObject();
                done.put("jobId", jobId);
                done.put("url", url);
                done.put("title", title);
                done.put("kind", kind);
                done.put("qualityLabel", job.getString("qualityLabel", ""));
                done.put("status", "completed");
                done.put("phase", "Saved to Downloads/Clipfetch");
                done.put("percent", 100);
                done.put("outputPath", outDir.getAbsolutePath());
                done.put("downloadDir", outDir.getAbsolutePath());
                notifyListeners("downloadProgress", done);
            } catch (Exception e) {
                JSObject err = new JSObject();
                err.put("jobId", jobId);
                err.put("url", url);
                err.put("title", title);
                err.put("kind", kind);
                err.put("status", "error");
                err.put("phase", "Failed");
                err.put("error", e.getMessage() != null ? e.getMessage() : "Download failed");
                notifyListeners("downloadProgress", err);
            }
        });
    }

    @PluginMethod
    public void cancelDownload(PluginCall call) {
        String jobId = call.getString("jobId", "");
        boolean ok = YoutubeDL.getInstance().destroyProcessById(jobId);
        JSObject res = new JSObject();
        res.put("cancelled", ok);
        call.resolve(res);
    }

    @PluginMethod
    public void readClipboard(PluginCall call) {
        try {
            ClipboardManager cm = (ClipboardManager) getContext().getSystemService(Context.CLIPBOARD_SERVICE);
            String txt = "";
            if (cm != null && cm.hasPrimaryClip()) {
                ClipData.Item item = cm.getPrimaryClip().getItemAt(0);
                if (item != null && item.getText() != null) {
                    txt = item.getText().toString();
                }
            }
            JSObject res = new JSObject();
            res.put("text", txt);
            call.resolve(res);
        } catch (Exception e) {
            JSObject res = new JSObject();
            res.put("text", "");
            call.resolve(res);
        }
    }

    @PluginMethod
    public void writeClipboard(PluginCall call) {
        String txt = call.getString("text", "");
        ClipboardManager cm = (ClipboardManager) getContext().getSystemService(Context.CLIPBOARD_SERVICE);
        if (cm != null) {
            cm.setPrimaryClip(ClipData.newPlainText("Clipfetch", txt));
        }
        call.resolve();
    }

    @PluginMethod
    public void openExternal(PluginCall call) {
        String url = call.getString("url", "");
        try {
            Intent intent = new Intent(Intent.ACTION_VIEW, Uri.parse(url));
            intent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
            getContext().startActivity(intent);
            call.resolve();
        } catch (Exception e) {
            call.reject(e.getMessage());
        }
    }

    @PluginMethod
    public void openPath(PluginCall call) {
        try {
            Intent intent = new Intent(Intent.ACTION_VIEW);
            intent.setDataAndType(
                Uri.parse("content://com.android.externalstorage.documents/document/primary%3ADownload%2FClipfetch"),
                "vnd.android.document/directory"
            );
            intent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
            getContext().startActivity(intent);
        } catch (Exception e) {
            try {
                Intent fallback = new Intent(android.app.DownloadManager.ACTION_VIEW_DOWNLOADS);
                fallback.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
                getContext().startActivity(fallback);
            } catch (Exception ignored) {}
        }
        JSObject res = new JSObject();
        res.put("ok", true);
        call.resolve(res);
    }
}

const path = require("path");
const fs = require("fs");
const express = require("express");
const cors = require("cors");
const ytdl = require("@distube/ytdl-core");
const YTDlpWrap = require("yt-dlp-wrap").default;

const app = express();
const PORT = 5000;

app.use(cors());
app.use(express.json());

const FRONTEND_PATH = path.join(__dirname, "..", "frontend");
app.use(express.static(FRONTEND_PATH));
const YT_DLP_BINARY = path.join(
  __dirname,
  "bin",
  process.platform === "win32" ? "yt-dlp.exe" : "yt-dlp"
);
let ytDlpInitPromise = null;

function parseQuality(quality) {
  const q = String(quality || "360").replace("p", "");
  const parsed = Number.parseInt(q, 10);

  if ([360, 720, 1080].includes(parsed)) {
    return parsed;
  }

  return 360;
}

function getFileSafeTitle(title = "video") {
  return title.replace(/[<>:"/\\|?*\x00-\x1F]/g, "").trim() || "video";
}

async function ensureYtDlpReady() {
  if (fs.existsSync(YT_DLP_BINARY)) {
    return;
  }

  if (!ytDlpInitPromise) {
    ytDlpInitPromise = (async () => {
      fs.mkdirSync(path.dirname(YT_DLP_BINARY), { recursive: true });
      await YTDlpWrap.downloadFromGithub(YT_DLP_BINARY);
    })();
  }

  await ytDlpInitPromise;
}

async function getDirectMediaUrl(ytDlp, videoUrl, formatSelector) {
  const output = await ytDlp.execPromise([
    videoUrl,
    "-f",
    formatSelector,
    "-g",
    "--no-playlist",
    "--no-warnings"
  ]);

  const directUrl = String(output || "")
    .split(/\r?\n/)
    .map((line) => line.trim())
    .find((line) => line.startsWith("http"));

  return directUrl || null;
}

function normalizeYouTubeUrl(inputUrl) {
  const rawUrl = String(inputUrl || "").trim();
  if (!rawUrl) {
    return null;
  }

  try {
    const videoId = ytdl.getURLVideoID(rawUrl);
    return `https://www.youtube.com/watch?v=${videoId}`;
  } catch (_error) {
    try {
      const parsed = new URL(rawUrl);
      const host = parsed.hostname.toLowerCase();

      if (host.includes("youtu.be")) {
        const videoId = parsed.pathname.replace("/", "").trim();
        if (videoId) {
          return `https://www.youtube.com/watch?v=${videoId}`;
        }
      }

      if (host.includes("youtube.com")) {
        const shortsMatch = parsed.pathname.match(/^\/shorts\/([^/?]+)/i);
        if (shortsMatch?.[1]) {
          return `https://www.youtube.com/watch?v=${shortsMatch[1]}`;
        }
      }
    } catch (_parseError) {
      return null;
    }
  }

  return null;
}

app.get("/api/info", async (req, res) => {
  try {
    const { url } = req.query;
    const normalizedUrl = normalizeYouTubeUrl(url);

    if (!url) {
      return res.status(400).json({ error: "Missing YouTube URL." });
    }
    if (!normalizedUrl) {
      return res.status(400).json({ error: "Invalid YouTube URL." });
    }

    if (!ytdl.validateURL(normalizedUrl)) {
      return res.status(400).json({ error: "Invalid YouTube URL." });
    }

    const info = await ytdl.getBasicInfo(normalizedUrl);
    const details = info.videoDetails;

    const response = {
      title: details.title,
      thumbnail:
        details.thumbnails?.[details.thumbnails.length - 1]?.url || "",
      author: details.author?.name || "Unknown",
      views: Number.parseInt(details.viewCount || "0", 10),
      duration: Number.parseInt(details.lengthSeconds || "0", 10)
    };

    return res.json(response);
  } catch (error) {
    return res.status(500).json({
      error: "Failed to fetch video information.",
      details: error.message
    });
  }
});

app.get("/api/download", async (req, res) => {
  try {
    const { url, quality = "360", format = "mp4" } = req.query;
    const normalizedUrl = normalizeYouTubeUrl(url);

    if (!url) {
      return res.status(400).json({ error: "Missing YouTube URL." });
    }
    if (!normalizedUrl) {
      return res.status(400).json({ error: "Invalid YouTube URL." });
    }

    if (!ytdl.validateURL(normalizedUrl)) {
      return res.status(400).json({ error: "Invalid YouTube URL." });
    }

    await ensureYtDlpReady();
    const ytDlp = new YTDlpWrap(YT_DLP_BINARY);
    const normalizedFormat = String(format).toLowerCase();
    const targetHeight = parseQuality(quality);

    if (normalizedFormat === "mp3") {
      const directAudioUrl = await getDirectMediaUrl(
        ytDlp,
        normalizedUrl,
        "bestaudio[ext=m4a]/bestaudio"
      );

      if (!directAudioUrl) {
        return res.status(404).json({
          error: "Audio URL unavailable for this video."
        });
      }

      return res.redirect(directAudioUrl);
    }

    const directVideoUrl = await getDirectMediaUrl(
      ytDlp,
      normalizedUrl,
      `best[height<=${targetHeight}][ext=mp4]/best[ext=mp4]/best`
    );

    if (!directVideoUrl) {
      return res.status(404).json({
        error: "Video URL unavailable for selected quality."
      });
    }

    return res.redirect(directVideoUrl);
  } catch (error) {
    return res.status(500).json({
      error: "Failed to download video/audio.",
      details: error.message
    });
  }
});

app.get("*", (_req, res) => {
  res.sendFile(path.join(FRONTEND_PATH, "index.html"));
});

app.listen(PORT, () => {
  console.log(`Server running at http://localhost:${PORT}`);
});

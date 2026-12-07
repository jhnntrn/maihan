import { get, put } from "@vercel/blob";

const SETTINGS_PATH = "data/settings.json";
const MAX_TITLE_LENGTH = 120;
const BLOB_ACCESS = "private";

function isAuthed(request) {
  const expectedSecret = process.env.ADMIN_API_SECRET;
  if (!expectedSecret) return false;
  return request.headers["x-admin-secret"] === expectedSecret;
}

async function readJsonBody(request) {
  if (request.body && typeof request.body === "object") {
    return request.body;
  }

  const chunks = [];
  for await (const chunk of request) {
    chunks.push(chunk);
  }

  const text = Buffer.concat(chunks).toString("utf8");
  return text ? JSON.parse(text) : null;
}

function blobTokenIsMissing() {
  return !process.env.BLOB_READ_WRITE_TOKEN;
}

// Only these keys are kept: two short titles, the counter switch and the wallpaper.
function cleanSettings(input) {
  if (!input || typeof input !== "object" || Array.isArray(input)) return null;
  const out = {};
  for (const key of ["tabTitle", "awayTitle"]) {
    if (input[key] == null) continue;
    if (typeof input[key] !== "string") return null;
    out[key] = input[key].trim().slice(0, MAX_TITLE_LENGTH);
  }
  if (input.clockStopped != null) {
    if (typeof input.clockStopped !== "boolean") return null;
    out.clockStopped = input.clockStopped;
  }
  if (input.clockStoppedAt != null) {
    const when = new Date(input.clockStoppedAt);
    if (typeof input.clockStoppedAt !== "string" || Number.isNaN(when.getTime())) {
      return null;
    }
    out.clockStoppedAt = when.toISOString();
  }
  if (input.wallpaper != null) {
    const src = input.wallpaper;
    if (typeof src !== "string") return null;
    const allowed =
      src === "" ||
      src.startsWith("/api/blob?pathname=events%2F") ||
      src.startsWith("/api/blob?pathname=events/") ||
      src.startsWith("/events/") ||
      src.startsWith("/images/");
    if (typeof src !== "string" || src.length > 400 || !allowed || /["'()\\\s]/.test(src)) {
      return null;
    }
    out.wallpaper = src;
  }
  if (input.wallpaperFocus != null) {
    if (typeof input.wallpaperFocus !== "string" || !/^\d{1,3}% \d{1,3}%$/.test(input.wallpaperFocus)) {
      return null;
    }
    out.wallpaperFocus = input.wallpaperFocus;
  }
  if (input.wallpaperDim != null) {
    const dim = Number(input.wallpaperDim);
    if (!Number.isFinite(dim)) return null;
    out.wallpaperDim = Math.min(100, Math.max(0, Math.round(dim)));
  }
  return out;
}

async function streamToText(stream) {
  const response = new Response(stream);
  return response.text();
}

export default async function handler(request, response) {
  response.setHeader("Cache-Control", "no-store");

  try {
    if (request.method === "GET") {
      if (blobTokenIsMissing()) {
        return response
          .status(500)
          .json({ error: "BLOB_READ_WRITE_TOKEN is missing." });
      }

      const result = await get(SETTINGS_PATH, { access: BLOB_ACCESS });

      if (!result || result.statusCode !== 200 || !result.stream) {
        return response.status(200).json({});
      }

      const settings = cleanSettings(JSON.parse(await streamToText(result.stream)));
      return response.status(200).json(settings || {});
    }

    if (request.method === "PUT") {
      if (!isAuthed(request)) {
        return response.status(401).json({ error: "Unauthorized" });
      }

      if (blobTokenIsMissing()) {
        return response
          .status(500)
          .json({ error: "BLOB_READ_WRITE_TOKEN is missing." });
      }

      const settings = cleanSettings(await readJsonBody(request));
      if (!settings) {
        return response
          .status(400)
          .json({ error: "Expected text titles, a true/false clock switch, a valid date and a site photo path." });
      }

      const blob = await put(SETTINGS_PATH, JSON.stringify(settings, null, 2), {
        access: BLOB_ACCESS,
        allowOverwrite: true,
        cacheControlMaxAge: 60,
        contentType: "application/json",
      });

      return response.status(200).json({ ok: true, url: blob.url });
    }

    response.setHeader("Allow", "GET, PUT");
    return response.status(405).json({ error: "Method not allowed" });
  } catch (error) {
    return response.status(500).json({
      error: error instanceof Error ? error.message : "Blob operation failed.",
    });
  }
}

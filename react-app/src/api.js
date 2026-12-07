import eventsUrl from "../../shared/events.json?url";
import loveNotesUrl from "../../shared/loveNotes.json?url";

const EVENTS_API_URL = "/api/events";
const LOVE_NOTES_API_URL = "/api/love-notes";
const SETTINGS_API_URL = "/api/settings";

export const DEFAULT_SETTINGS = {
  tabTitle: "There was a we",
  awayTitle: "",
  // The together counter. While stopped, it stays frozen at clockStoppedAt.
  clockStopped: true,
  clockStoppedAt: "2026-09-01T17:45:00+07:00",
  // Site background photo. Empty means the original /images/background.jpg.
  wallpaper: "",
  // Which part of the photo stays in view (CSS background-position).
  wallpaperFocus: "75% 20%",
  // How dark the overlay is, 0 to 100. 50 is the original look.
  wallpaperDim: 50,
};

export const DEFAULT_WALLPAPER = "/images/background.jpg";

// Sets the CSS variables the site background reads.
export function applyWallpaper(settings) {
  const root = document.documentElement;
  const src = settings?.wallpaper || DEFAULT_WALLPAPER;
  root.style.setProperty("--wallpaper", `url("${src.replace(/"/g, "%22")}")`);
  root.style.setProperty("--wallpaper-pos", settings?.wallpaperFocus || DEFAULT_SETTINGS.wallpaperFocus);
  root.style.setProperty("--wallpaper-dim", String(settings?.wallpaperDim ?? DEFAULT_SETTINGS.wallpaperDim));
}

async function fetchJson(url) {
  const response = await fetch(url, { cache: "no-store" });
  if (!response.ok) {
    throw new Error(`Request failed with ${response.status}`);
  }
  return response.json();
}

export async function fetchEvents() {
  try {
    const data = await fetchJson(EVENTS_API_URL);
    return normalizeEvents(Array.isArray(data) ? data : []);
  } catch {
    const data = await fetchJson(eventsUrl);
    return normalizeEvents(Array.isArray(data) ? data : []);
  }
}

export async function fetchLoveNotes() {
  try {
    const data = await fetchJson(LOVE_NOTES_API_URL);
    return Array.isArray(data)
      ? data.filter((note) => typeof note === "string")
      : [];
  } catch {
    const data = await fetchJson(loveNotesUrl);
    return Array.isArray(data)
      ? data.filter((note) => typeof note === "string")
      : [];
  }
}

export async function fetchSettings() {
  try {
    const data = await fetchJson(SETTINGS_API_URL);
    return { ...DEFAULT_SETTINGS, ...(data && typeof data === "object" ? data : {}) };
  } catch {
    return { ...DEFAULT_SETTINGS };
  }
}

export async function saveSettings(settings, adminSecret) {
  const response = await fetch(SETTINGS_API_URL, {
    method: "PUT",
    headers: {
      "Content-Type": "application/json",
      "x-admin-secret": adminSecret,
    },
    body: JSON.stringify(settings),
  });

  if (!response.ok) {
    const error = await response.json().catch(() => null);
    throw new Error(error?.error || `Save failed with ${response.status}`);
  }

  return response.json();
}

// Fills {days} in a title with the together-days count.
export function fillTitle(template, { days } = {}) {
  return String(template || "").replaceAll("{days}", days ?? "").trim();
}

export async function saveEvents(events, adminSecret) {
  const response = await fetch(EVENTS_API_URL, {
    method: "PUT",
    headers: {
      "Content-Type": "application/json",
      "x-admin-secret": adminSecret,
    },
    body: JSON.stringify(events),
  });

  if (!response.ok) {
    const error = await response.json().catch(() => null);
    throw new Error(error?.error || `Save failed with ${response.status}`);
  }

  return response.json();
}

export async function saveLoveNotes(notes, adminSecret) {
  const response = await fetch(LOVE_NOTES_API_URL, {
    method: "PUT",
    headers: {
      "Content-Type": "application/json",
      "x-admin-secret": adminSecret,
    },
    body: JSON.stringify(notes),
  });

  if (!response.ok) {
    const error = await response.json().catch(() => null);
    throw new Error(error?.error || `Save failed with ${response.status}`);
  }

  return response.json();
}

export async function uploadImageDataUrl(dataUrl, filename, adminSecret) {
  if (!adminSecret) {
    throw new Error("Editor secret is missing.");
  }

  const response = await fetch("/api/upload", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "x-admin-secret": adminSecret,
    },
    body: JSON.stringify({ dataUrl, filename }),
  });

  if (!response.ok) {
    const error = await response.json().catch(() => null);
    throw new Error(error?.error || `Upload failed with ${response.status}`);
  }

  return response.json();
}

async function uploadDraftPictures(pictures, adminSecret) {
  const uploadedPictures = [];
  let uploadCount = 0;

  for (const picture of pictures || []) {
    if (!String(picture).startsWith("data:image/")) {
      uploadedPictures.push(picture);
      continue;
    }

    const blob = await uploadImageDataUrl(
      picture,
      `event-photo-${Date.now()}-${uploadCount + 1}.jpg`,
      adminSecret,
    );
    uploadedPictures.push(blob.url);
    uploadCount += 1;
  }

  return { pictures: uploadedPictures, uploadCount };
}

export async function prepareEventsForBlob(events, adminSecret) {
  let totalUploads = 0;
  const preparedEvents = [];

  for (const event of events) {
    const result = await uploadDraftPictures(event.pictures, adminSecret);
    totalUploads += result.uploadCount;
    preparedEvents.push({ ...event, pictures: result.pictures });
  }

  return { events: preparedEvents, uploadCount: totalUploads };
}

function normalizeBlobPictureUrl(src) {
  if (!src || typeof src !== "string") return src;
  if (src.startsWith("/api/blob?")) return src;

  try {
    const url = new URL(src);
    if (!url.hostname.endsWith(".private.blob.vercel-storage.com")) {
      return src;
    }
    const pathname = url.pathname.replace(/^\/+/, "");
    return pathname
      ? `/api/blob?pathname=${encodeURIComponent(pathname)}`
      : src;
  } catch {
    return src;
  }
}

export function normalizeEvents(events) {
  return events.map((event) => ({
    ...event,
    pictures: Array.isArray(event.pictures)
      ? event.pictures.map(normalizeBlobPictureUrl)
      : [],
  }));
}


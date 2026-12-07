import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import defaultLoveNotes from "../../../shared/loveNotes.json";
import {
  fetchEvents,
  fetchLoveNotes,
  normalizeEvents,
  prepareEventsForBlob,
  saveEvents,
  saveLoveNotes,
  DEFAULT_SETTINGS,
  DEFAULT_WALLPAPER,
  uploadImageDataUrl,
  fetchSettings,
  fillTitle,
  saveSettings,
} from "../api";
import {
  formatEventDate,
  formatPeriodLength,
  isBreak,
  isPeriod,
} from "../eventModel";
import { ACTIVITIES, ACTIVITY_GROUPS, activityFor } from "../activities";
import { MOODS, moodFor, stickersFor } from "../moods";
import { fileToOptimizedPicture } from "./images";

const DRAFT_KEY = "maihan-admin-draft";
const MONTH_FORMAT = new Intl.DateTimeFormat("en-US", {
  month: "long",
  year: "numeric",
});

function createEventId() {
  if (typeof crypto !== "undefined" && crypto.randomUUID) {
    return crypto.randomUUID();
  }
  return String(Date.now());
}

function eventKey(event) {
  return event.id ?? event.time;
}

function toDateInput(value) {
  return value ? String(value).slice(0, 10) : "";
}

function fromDateInput(value) {
  return value ? `${value}T00:00:00` : "";
}

function todayInput() {
  const now = new Date();
  const offset = now.getTimezoneOffset() * 60000;
  return new Date(now.getTime() - offset).toISOString().slice(0, 10);
}

function plural(count, word) {
  return `${count} ${word}${count === 1 ? "" : "s"}`;
}

function serialize(data) {
  return JSON.stringify(data);
}

// Returns a list of problems for one event; an empty list means it can save.
function validateEvent(event) {
  const problems = [];
  if (!event.name?.trim()) problems.push("Add a title.");
  if (!event.time) problems.push("Pick a date.");
  if (isPeriod(event) || event.kind === "period") {
    if (!event.endTime) problems.push("Pick an end date.");
    else if (event.time && event.endTime < event.time) {
      problems.push("The end date is before the start date.");
    }
  }
  return problems;
}

function readStoredDraft() {
  try {
    const raw = localStorage.getItem(DRAFT_KEY);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

/* ------------------------------------------------------------------ */

function LoginScreen({ onLogin, error }) {
  const [password, setPassword] = useState("");

  return (
    <main className="studio-login">
      <form
        className="studio-login-card"
        onSubmit={(event) => {
          event.preventDefault();
          onLogin(password);
        }}
      >
        <h1>Event Studio</h1>
        <p>Sign in to edit the timeline.</p>
        <label className="field">
          <span className="field-label">Password</span>
          <input
            type="password"
            value={password}
            onChange={(event) => setPassword(event.target.value)}
            autoComplete="current-password"
            aria-invalid={Boolean(error)}
            aria-describedby={error ? "login-error" : undefined}
            required
            autoFocus
          />
        </label>
        {error ? (
          <p className="field-error" id="login-error" role="alert">
            {error}
          </p>
        ) : null}
        <button type="submit" className="btn btn-primary btn-block">
          Sign in
        </button>
        <a className="studio-back" href="/">
          ← Back to the timeline
        </a>
      </form>
    </main>
  );
}

function Toast({ toast, onClose }) {
  useEffect(() => {
    const timeout = window.setTimeout(onClose, 4200);
    return () => window.clearTimeout(timeout);
  }, [toast, onClose]);

  return (
    <div className={`toast toast-${toast.type}`} role="status">
      <span>{toast.message}</span>
      <button type="button" onClick={onClose} aria-label="Dismiss">
        ×
      </button>
    </div>
  );
}

/* ------------------------------------------------------------------ */

function PhotoField({ pictures, onChange, notify }) {
  const [dropActive, setDropActive] = useState(false);
  const [busy, setBusy] = useState(false);
  const [urlInput, setUrlInput] = useState("");
  const fileInputRef = useRef(null);

  const add = (list) => {
    onChange(Array.from(new Set([...pictures, ...list].filter(Boolean))));
  };

  const handleFiles = async (files) => {
    setBusy(true);
    try {
      const prepared = [];
      for (const file of files) {
        const picture = await fileToOptimizedPicture(file);
        if (picture) prepared.push(picture);
      }
      if (prepared.length) {
        add(prepared);
        notify(`Added ${plural(prepared.length, "photo")}.`);
      }
    } finally {
      setBusy(false);
    }
  };

  const move = (index, step) => {
    const target = index + step;
    if (target < 0 || target >= pictures.length) return;
    const next = [...pictures];
    [next[index], next[target]] = [next[target], next[index]];
    onChange(next);
  };

  const makeCover = (index) => {
    const next = [...pictures];
    const [picked] = next.splice(index, 1);
    onChange([picked, ...next]);
  };

  return (
    <div className="field">
      <span className="field-label" id="photos-label">
        Photos
      </span>
      <div
        className={`dropzone ${dropActive ? "is-active" : ""}`}
        onDragOver={(event) => {
          event.preventDefault();
          setDropActive(true);
        }}
        onDragLeave={() => setDropActive(false)}
        onDrop={(event) => {
          event.preventDefault();
          setDropActive(false);
          const files = Array.from(event.dataTransfer.files || []);
          if (files.length) handleFiles(files);
          else {
            const text = event.dataTransfer.getData("text/uri-list") ||
              event.dataTransfer.getData("text/plain");
            if (text) add(text.split(/\s+/));
          }
        }}
      >
        <p>
          {busy ? "Preparing photos…" : "Drop photos here, or"}{" "}
          {!busy ? (
            <button
              type="button"
              className="btn-link"
              onClick={() => fileInputRef.current?.click()}
            >
              choose files
            </button>
          ) : null}
        </p>
        <p className="field-hint">
          Large photos are resized before upload. The first photo is the cover.
        </p>
        <input
          ref={fileInputRef}
          type="file"
          accept="image/*"
          multiple
          hidden
          onChange={(event) => {
            handleFiles(Array.from(event.target.files || []));
            event.target.value = "";
          }}
        />
      </div>

      <div className="url-row">
        <input
          type="url"
          value={urlInput}
          placeholder="https://…"
          aria-label="Photo link"
          onChange={(event) => setUrlInput(event.target.value)}
          onKeyDown={(event) => {
            if (event.key === "Enter") {
              event.preventDefault();
              if (urlInput.trim()) add([urlInput.trim()]);
              setUrlInput("");
            }
          }}
        />
        <button
          type="button"
          className="btn"
          disabled={!urlInput.trim()}
          onClick={() => {
            add([urlInput.trim()]);
            setUrlInput("");
          }}
        >
          Add link
        </button>
      </div>

      {pictures.length ? (
        <ol className="photo-grid" aria-labelledby="photos-label">
          {pictures.map((src, index) => (
            <li key={`${index}-${src.slice(-32)}`} className="photo-tile">
              <img src={src} alt={`Photo ${index + 1}`} loading="lazy" />
              {index === 0 ? <span className="photo-cover">Cover</span> : null}
              <div className="photo-actions">
                <button
                  type="button"
                  className="icon-btn"
                  onClick={() => move(index, -1)}
                  disabled={index === 0}
                  aria-label={`Move photo ${index + 1} earlier`}
                >
                  ←
                </button>
                <button
                  type="button"
                  className="icon-btn"
                  onClick={() => move(index, 1)}
                  disabled={index === pictures.length - 1}
                  aria-label={`Move photo ${index + 1} later`}
                >
                  →
                </button>
                {index !== 0 ? (
                  <button
                    type="button"
                    className="icon-btn"
                    onClick={() => makeCover(index)}
                    aria-label={`Make photo ${index + 1} the cover`}
                    title="Make cover"
                  >
                    ★
                  </button>
                ) : null}
                <button
                  type="button"
                  className="icon-btn icon-btn-danger"
                  onClick={() => onChange(pictures.filter((_, i) => i !== index))}
                  aria-label={`Remove photo ${index + 1}`}
                >
                  ×
                </button>
              </div>
            </li>
          ))}
        </ol>
      ) : null}
    </div>
  );
}

function EventPreview({ event }) {
  const breakPeriod = isBreak(event) || event.mood === "break";
  const mood = moodFor(event);
  const activity = activityFor(event);
  const date = event.time ? formatEventDate(event) : "No date yet";

  return (
    <article
      className={`preview-card ${breakPeriod ? "is-break" : ""} ${
        activity ? `energy-${mood?.energy || "calm"}` : ""
      } ${
        mood && !breakPeriod ? "has-mood" : ""
      }`}
      style={mood ? { "--mood-tint": mood.tint } : undefined}
      aria-label="Timeline preview"
    >
      {activity ? (
        <span className="preview-stickers" title={activity.label} aria-hidden="true">
          {stickersFor(activity, mood).map((sticker, i, all) => (
            <span
              key={`${sticker}-${i}`}
              className={`preview-sticker sticker-${i} ${
                mood?.sticker && i === all.length - 1 ? "sticker-mood" : ""
              }`}
            >
              {sticker}
            </span>
          ))}
        </span>
      ) : null}
      <p className="preview-date">
        {date}
        {isPeriod(event) ? ` · ${formatPeriodLength(event)}` : ""}
      </p>
      {breakPeriod ? (
        <p className="preview-break">We took a break</p>
      ) : mood ? (
        <p className="preview-mood">
          {mood.emoji} {mood.label}
        </p>
      ) : null}
      <h3>{event.name?.trim() || "Untitled event"}</h3>
      {event.description ? <p>{event.description}</p> : null}
      {event.pictures?.length ? (
        <div className="preview-photos">
          {event.pictures.slice(0, 3).map((src, index) => (
            <img key={`${index}-${src.slice(-24)}`} src={src} alt="" />
          ))}
        </div>
      ) : null}
    </article>
  );
}

function EventEditor({ event, onChange, onDelete, onClose, notify }) {
  const problems = validateEvent(event);
  const period = event.kind === "period";
  const update = (patch) => onChange({ ...event, ...patch });

  const setMood = (id) => {
    const next = { ...event };
    if (id) next.mood = id;
    else delete next.mood;
    if (period) next.isBreak = id === "break";
    onChange(next);
  };

  const setKind = (kind) => {
    if (kind === "period") {
      update({ kind, endTime: event.endTime || event.time });
    } else {
      const next = { ...event };
      delete next.kind;
      delete next.endTime;
      delete next.isBreak;
      onChange(next);
    }
  };

  return (
    <section className="editor" aria-label="Edit event">
      <div className="editor-head">
        <button type="button" className="btn-link editor-back" onClick={onClose}>
          ← All events
        </button>
        <h2>{event.name?.trim() || "New event"}</h2>
        <button type="button" className="btn btn-danger-quiet" onClick={onDelete}>
          Delete
        </button>
      </div>

      <div className="editor-body">
        <div className="editor-form">
          <fieldset className="field segmented">
            <legend className="field-label">Type</legend>
            <label className={!period ? "is-selected" : ""}>
              <input
                type="radio"
                name="kind"
                checked={!period}
                onChange={() => setKind("moment")}
              />
              Moment
              <small>One day</small>
            </label>
            <label className={period ? "is-selected" : ""}>
              <input
                type="radio"
                name="kind"
                checked={period}
                onChange={() => setKind("period")}
              />
              Period
              <small>A stretch of days</small>
            </label>
          </fieldset>

          {period ? (
            <label className="check">
              <input
                type="checkbox"
                checked={Boolean(event.isBreak)}
                onChange={(e) =>
                  update({
                    isBreak: e.target.checked,
                    mood: e.target.checked
                      ? "break"
                      : event.mood === "break"
                        ? undefined
                        : event.mood,
                  })
                }
              />
              <span>
                This was a break
                <small>
                  Shown as a muted card. Its days are taken off the
                  &ldquo;together&rdquo; counter.
                </small>
              </span>
            </label>
          ) : null}

          <fieldset className="field mood-picker">
            <legend className="field-label">Mood</legend>
            <div className="mood-options">
              <label className={!event.mood ? "is-selected" : ""}>
                <input
                  type="radio"
                  name="mood"
                  checked={!event.mood}
                  onChange={() => setMood(null)}
                />
                <span className="mood-swatch mood-swatch-none" aria-hidden="true" />
                Month color
              </label>
              {MOODS.map((mood) => (
                <label
                  key={mood.id}
                  className={event.mood === mood.id ? "is-selected" : ""}
                  style={{ "--mood-tint": mood.tint }}
                >
                  <input
                    type="radio"
                    name="mood"
                    checked={event.mood === mood.id}
                    onChange={() => setMood(mood.id)}
                  />
                  <span aria-hidden="true">{mood.emoji}</span>
                  {mood.label}
                </label>
              ))}
            </div>
            <p className="field-hint">
              Sets the card color. Without one, the card uses its month color.
            </p>
          </fieldset>

          <fieldset className="field mood-picker">
            <legend className="field-label">What we did</legend>
            <div className="mood-options">
              <label className={!event.activity ? "is-selected" : ""}>
                <input
                  type="radio"
                  name="activity"
                  checked={!event.activity}
                  onChange={() => {
                    const next = { ...event };
                    delete next.activity;
                    onChange(next);
                  }}
                />
                None
              </label>
            </div>
            {ACTIVITY_GROUPS.map((group) => (
              <div key={group.id} className="activity-group">
                <p className="activity-group-label">{group.label}</p>
                <div className="mood-options">
                  {ACTIVITIES.filter((activity) => activity.group === group.id).map((activity) => (
                    <label
                      key={activity.id}
                      className={event.activity === activity.id ? "is-selected" : ""}
                    >
                      <input
                        type="radio"
                        name="activity"
                        checked={event.activity === activity.id}
                        onChange={() => update({ activity: activity.id })}
                      />
                      <span aria-hidden="true">{activity.emoji}</span>
                      {activity.label}
                    </label>
                  ))}
                </div>
              </div>
            ))}
            <p className="field-hint">
              Adds stickers around the card, and a little decoration for most types.
            </p>
          </fieldset>

          <label className="field">
            <span className="field-label">Title</span>
            <input
              type="text"
              value={event.name || ""}
              onChange={(e) => update({ name: e.target.value })}
              placeholder={period && event.isBreak ? "A short break" : "First date"}
            />
          </label>

          <div className={`field-row ${period ? "two" : ""}`}>
            <label className="field">
              <span className="field-label">{period ? "Start date" : "Date"}</span>
              <input
                type="date"
                value={toDateInput(event.time)}
                onChange={(e) => update({ time: fromDateInput(e.target.value) })}
              />
            </label>
            {period ? (
              <label className="field">
                <span className="field-label">End date</span>
                <input
                  type="date"
                  value={toDateInput(event.endTime)}
                  min={toDateInput(event.time) || undefined}
                  onChange={(e) =>
                    update({ endTime: fromDateInput(e.target.value) })
                  }
                />
              </label>
            ) : null}
          </div>

          <label className="field">
            <span className="field-label">Description</span>
            <textarea
              rows={3}
              value={event.description || ""}
              onChange={(e) => update({ description: e.target.value })}
            />
          </label>

          <PhotoField
            pictures={event.pictures || []}
            onChange={(pictures) => update({ pictures })}
            notify={notify}
          />

          {problems.length ? (
            <ul className="field-error" role="status">
              {problems.map((problem) => (
                <li key={problem}>{problem}</li>
              ))}
            </ul>
          ) : null}
        </div>

        <aside className="editor-preview">
          <p className="field-label">Preview</p>
          <EventPreview event={event} />
        </aside>
      </div>
    </section>
  );
}

function EventsPane({ events, setEvents, selectedId, setSelectedId, notify }) {
  const [query, setQuery] = useState("");

  const groups = useMemo(() => {
    const q = query.trim().toLowerCase();
    const filtered = events
      .filter(
        (event) =>
          !q ||
          event.name?.toLowerCase().includes(q) ||
          event.description?.toLowerCase().includes(q),
      )
      .sort((a, b) => (b.time || "").localeCompare(a.time || ""));

    const byMonth = new Map();
    for (const event of filtered) {
      const date = new Date(event.time);
      const label = Number.isNaN(date.getTime())
        ? "No date"
        : MONTH_FORMAT.format(date);
      if (!byMonth.has(label)) byMonth.set(label, []);
      byMonth.get(label).push(event);
    }
    return [...byMonth.entries()];
  }, [events, query]);

  const selected = events.find((event) => eventKey(event) === selectedId);

  // On phones the editor replaces the list, so start it at the top.
  useEffect(() => {
    if (selectedId && window.matchMedia("(max-width: 720px)").matches) {
      window.scrollTo({ top: 0 });
    }
  }, [selectedId]);

  const addEvent = () => {
    const event = {
      id: createEventId(),
      name: "",
      description: "",
      time: fromDateInput(todayInput()),
      pictures: [],
    };
    setEvents([...events, event]);
    setSelectedId(event.id);
    setQuery("");
  };

  const updateEvent = (next) => {
    setEvents(
      events.map((event) => (eventKey(event) === selectedId ? next : event)),
    );
  };

  const deleteEvent = () => {
    if (!selected) return;
    const label = selected.name?.trim() || "this event";
    if (!window.confirm(`Delete “${label}”? You can still discard it before saving.`)) {
      return;
    }
    setEvents(events.filter((event) => eventKey(event) !== selectedId));
    setSelectedId(null);
    notify(`Deleted ${label}.`);
  };

  return (
    <div className={`events-pane ${selected ? "has-selection" : ""}`}>
      <section className="event-list" aria-label="Events">
        <div className="event-list-tools">
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search events"
            aria-label="Search events"
          />
          <button type="button" className="btn btn-primary" onClick={addEvent}>
            + New event
          </button>
        </div>
        {groups.length ? (
          groups.map(([month, list]) => (
            <div key={month} className="event-group">
              <h3>{month}</h3>
              <ul>
                {list.map((event) => {
                  const id = eventKey(event);
                  const invalid = validateEvent(event).length > 0;
                  return (
                    <li key={id}>
                      <button
                        type="button"
                        className={`event-row ${id === selectedId ? "is-selected" : ""}`}
                        onClick={() => setSelectedId(id)}
                        aria-current={id === selectedId ? "true" : undefined}
                      >
                        {event.pictures?.[0] ? (
                          <img src={event.pictures[0]} alt="" loading="lazy" />
                        ) : (
                          <span className="event-row-thumb" aria-hidden="true" />
                        )}
                        <span className="event-row-text">
                          <strong>{event.name?.trim() || "Untitled event"}</strong>
                          <span>
                            {event.time ? formatEventDate(event) : "No date"}
                          </span>
                        </span>
                        <span className="event-row-tags">
                          {activityFor(event) ? (
                            <span className="tag" title={activityFor(event).label}>
                              {activityFor(event).emoji}
                            </span>
                          ) : null}
                          {moodFor(event) && !isBreak(event) ? (
                            <span
                              className="tag tag-mood"
                              style={{ "--mood-tint": moodFor(event).tint }}
                              title={moodFor(event).label}
                            >
                              {moodFor(event).emoji}
                            </span>
                          ) : null}
                          {isBreak(event) ? (
                            <span className="tag tag-break">Break</span>
                          ) : event.kind === "period" ? (
                            <span className="tag">Period</span>
                          ) : null}
                          {invalid ? (
                            <span className="tag tag-warn">Needs info</span>
                          ) : null}
                        </span>
                      </button>
                    </li>
                  );
                })}
              </ul>
            </div>
          ))
        ) : (
          <p className="empty">
            {query ? "No events match that search." : "No events yet."}
          </p>
        )}
      </section>

      {selected ? (
        <EventEditor
          key={selectedId}
          event={selected}
          onChange={updateEvent}
          onDelete={deleteEvent}
          onClose={() => setSelectedId(null)}
          notify={notify}
        />
      ) : (
        <section className="editor editor-empty">
          <p>Pick an event to edit it, or add a new one.</p>
          <button type="button" className="btn btn-primary" onClick={addEvent}>
            + New event
          </button>
        </section>
      )}
    </div>
  );
}

function NotesPane({ notes, setNotes }) {
  const listRef = useRef(null);

  const addNote = () => {
    setNotes(["", ...notes]);
    requestAnimationFrame(() => listRef.current?.querySelector("textarea")?.focus());
  };

  return (
    <section className="notes-pane" aria-label="Love notes">
      <div className="notes-head">
        <p>These rotate under the counter on the main page, typed one at a time.</p>
        <button type="button" className="btn btn-primary" onClick={addNote}>
          + New note
        </button>
      </div>
      {notes.length ? (
        <ol className="notes-list" ref={listRef}>
          {notes.map((note, index) => (
            <li key={index} className="note-row">
              <span className="note-index" aria-hidden="true">
                {index + 1}
              </span>
              <textarea
                rows={1}
                value={note}
                aria-label={`Love note ${index + 1}`}
                onChange={(e) =>
                  setNotes(notes.map((n, i) => (i === index ? e.target.value : n)))
                }
              />
              <button
                type="button"
                className="icon-btn icon-btn-danger"
                onClick={() => setNotes(notes.filter((_, i) => i !== index))}
                aria-label={`Delete love note ${index + 1}`}
              >
                ×
              </button>
            </li>
          ))}
        </ol>
      ) : (
        <p className="empty">No love notes yet.</p>
      )}
    </section>
  );
}

const STOPPED_FORMAT = new Intl.DateTimeFormat("en-US", {
  dateStyle: "long",
  timeStyle: "short",
});

// ISO string <-> the value a datetime-local input wants, in local time.
function toLocalInput(iso) {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "";
  const pad = (n) => String(n).padStart(2, "0");
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(
    date.getHours(),
  )}:${pad(date.getMinutes())}`;
}

function ClockControl({ settings, setSettings }) {
  const stopped = settings.clockStopped;
  const stoppedAt = new Date(settings.clockStoppedAt);
  const validStop = !Number.isNaN(stoppedAt.getTime());

  return (
    <fieldset className={`field clock-control ${stopped ? "is-stopped" : "is-running"}`}>
      <legend className="field-label">Together counter</legend>
      <div className="clock-status">
        <span className="clock-dot" aria-hidden="true" />
        <p>
          {stopped
            ? `Stopped${validStop ? ` at ${STOPPED_FORMAT.format(stoppedAt)}` : ""}. The counter stays frozen there.`
            : "Running. The counter keeps counting up every second."}
        </p>
      </div>
      <div className="clock-actions">
        {stopped ? (
          <button
            type="button"
            className="btn btn-primary"
            onClick={() => setSettings({ ...settings, clockStopped: false })}
          >
            ▶ Start the clock again
          </button>
        ) : (
          <button
            type="button"
            className="btn btn-primary"
            onClick={() =>
              setSettings({
                ...settings,
                clockStopped: true,
                clockStoppedAt: new Date().toISOString(),
              })
            }
          >
            ■ Stop the clock now
          </button>
        )}
      </div>
      {stopped ? (
        <label className="clock-when">
          <span>Stopped at</span>
          <input
            type="datetime-local"
            value={toLocalInput(settings.clockStoppedAt)}
            onChange={(e) => {
              const when = new Date(e.target.value);
              if (!Number.isNaN(when.getTime())) {
                setSettings({ ...settings, clockStoppedAt: when.toISOString() });
              }
            }}
          />
        </label>
      ) : null}
      <p className="field-hint">
        Takes effect when you press Save. Time while the clock was stopped counts again once
        it runs, unless you add a break for those days.
      </p>
    </fieldset>
  );
}

// Site background photo: upload one or pick a moment's photo, tap the preview to
// choose what stays in view, and set how dark the overlay is.
function WallpaperControl({ settings, setSettings, events, notify }) {
  const fileRef = useRef(null);
  const [picking, setPicking] = useState(false);
  const src = settings.wallpaper || DEFAULT_WALLPAPER;
  const focus = settings.wallpaperFocus || DEFAULT_SETTINGS.wallpaperFocus;
  const dim = settings.wallpaperDim ?? DEFAULT_SETTINGS.wallpaperDim;
  const [fx, fy] = focus.split(" ").map((v) => parseInt(v, 10));
  const overlay = `linear-gradient(180deg, rgba(0,0,0,${dim * 0.009}), rgba(0,0,0,${dim * 0.011}))`;
  const choices = useMemo(() => {
    const seen = new Set();
    const out = [];
    for (const event of events || []) {
      for (const pic of event.pictures || []) {
        if (typeof pic !== "string" || pic.startsWith("data:") || seen.has(pic)) continue;
        seen.add(pic);
        out.push({ src: pic, name: event.name });
      }
    }
    return out;
  }, [events]);

  const update = (patch) => setSettings({ ...settings, ...patch });
  const setFocusFrom = (e) => {
    const box = e.currentTarget.getBoundingClientRect();
    const x = Math.round(((e.clientX - box.left) / box.width) * 100);
    const y = Math.round(((e.clientY - box.top) / box.height) * 100);
    update({ wallpaperFocus: `${Math.min(100, Math.max(0, x))}% ${Math.min(100, Math.max(0, y))}%` });
  };
  const previewStyle = {
    backgroundImage: `${overlay}, url("${src}")`,
    backgroundPosition: `0 0, ${focus}`,
  };

  return (
    <fieldset className="field wallpaper-control">
      <legend className="field-label">Site wallpaper</legend>
      <div className="wallpaper-previews">
        <button
          type="button"
          className="wallpaper-preview is-phone"
          style={previewStyle}
          onClick={setFocusFrom}
          aria-label="Phone preview. Tap to choose what stays in view."
        >
          <span className="wallpaper-dot" style={{ left: `${fx}%`, top: `${fy}%` }} />
          <span className="wallpaper-tag">Phone</span>
        </button>
        <button
          type="button"
          className="wallpaper-preview is-wide"
          style={previewStyle}
          onClick={setFocusFrom}
          aria-label="Computer preview. Click to choose what stays in view."
        >
          <span className="wallpaper-dot" style={{ left: `${fx}%`, top: `${fy}%` }} />
          <span className="wallpaper-tag">Computer</span>
        </button>
      </div>
      <p className="field-hint">Tap a preview on the part of the photo that should stay in view.</p>

      <div className="wallpaper-actions">
        <button type="button" className="btn btn-primary" onClick={() => fileRef.current?.click()}>
          Upload a photo
        </button>
        <button type="button" className="btn" onClick={() => setPicking((v) => !v)} aria-expanded={picking}>
          {picking ? "Hide moment photos" : "Pick from your moments"}
        </button>
        {settings.wallpaper ? (
          <button
            type="button"
            className="btn btn-link"
            onClick={() =>
              update({ wallpaper: "", wallpaperFocus: DEFAULT_SETTINGS.wallpaperFocus })
            }
          >
            Use the original photo
          </button>
        ) : null}
        <input
          ref={fileRef}
          type="file"
          accept="image/*"
          hidden
          onChange={async (e) => {
            const file = e.target.files?.[0];
            e.target.value = "";
            if (!file) return;
            const dataUrl = await fileToOptimizedPicture(file);
            if (!dataUrl) {
              notify("That file isn't a photo.", "error");
              return;
            }
            update({ wallpaper: dataUrl, wallpaperFocus: "50% 50%" });
          }}
        />
      </div>

      {picking ? (
        <div className="wallpaper-grid" role="list">
          {choices.length ? (
            choices.map((c) => (
              <button
                key={c.src}
                type="button"
                role="listitem"
                className={`wallpaper-choice ${c.src === settings.wallpaper ? "is-on" : ""}`}
                onClick={() => {
                  update({ wallpaper: c.src, wallpaperFocus: "50% 50%" });
                  setPicking(false);
                }}
                title={c.name}
              >
                <img src={c.src} alt={c.name || ""} loading="lazy" />
              </button>
            ))
          ) : (
            <p className="field-hint">No saved moment photos yet.</p>
          )}
        </div>
      ) : null}

      <label className="wallpaper-dim">
        <span>Darkness</span>
        <input
          type="range"
          min="0"
          max="100"
          step="5"
          value={dim}
          onChange={(e) => update({ wallpaperDim: Number(e.target.value) })}
        />
        <span className="wallpaper-dim-value">{dim === 50 ? "Original" : `${dim}%`}</span>
      </label>
      <p className="field-hint">
        Darker keeps the pink text easy to read on bright photos. Takes effect when you press Save.
      </p>
    </fieldset>
  );
}

function SitePane({ settings, setSettings, events, notify }) {
  const set = (key) => (e) => setSettings({ ...settings, [key]: e.target.value });
  const sampleDays = "642";
  const shown = fillTitle(settings.tabTitle, { days: sampleDays }) || DEFAULT_SETTINGS.tabTitle;
  const away = fillTitle(settings.awayTitle, { days: sampleDays });

  return (
    <section className="site-pane" aria-label="Site settings">
      <ClockControl settings={settings} setSettings={setSettings} />
      <WallpaperControl
        settings={settings}
        setSettings={setSettings}
        events={events}
        notify={notify}
      />

      <label className="field">
        <span className="field-label">Browser tab title</span>
        <input
          type="text"
          maxLength={120}
          value={settings.tabTitle}
          placeholder={DEFAULT_SETTINGS.tabTitle}
          onChange={set("tabTitle")}
        />
        <span className="field-hint">
          Write <code>{"{days}"}</code> to show how many days you've been together, for
          example "{"{days}"} days of us 💗".
        </span>
      </label>

      <label className="field">
        <span className="field-label">When someone switches to another tab (optional)</span>
        <input
          type="text"
          maxLength={120}
          value={settings.awayTitle}
          placeholder="Come back 🥺"
          onChange={set("awayTitle")}
        />
        <span className="field-hint">Leave it empty to keep the same title.</span>
      </label>

      <div className="tab-preview" aria-label="Preview">
        <p className="field-label">Preview</p>
        <div className="tab-preview-row">
          <span className="tab-preview-tab is-active">
            <span aria-hidden="true">💗</span>
            {shown}
          </span>
          {away ? (
            <span className="tab-preview-tab">
              <span aria-hidden="true">💗</span>
              {away}
            </span>
          ) : null}
        </div>
        <p className="field-hint">
          {away ? "Left: while they're looking. Right: while they're on another tab. " : ""}
          {"{days}"} shows a sample number here.
        </p>
      </div>
    </section>
  );
}

/* ------------------------------------------------------------------ */

export default function AdminStudio() {
  const [authed, setAuthed] = useState(
    () => sessionStorage.getItem("adminAuthed") === "true",
  );
  const [adminSecret, setAdminSecret] = useState(
    () => sessionStorage.getItem("adminSecret") || "",
  );
  const [loginError, setLoginError] = useState("");
  const [saved, setSaved] = useState(null);
  const [draft, setDraft] = useState(null);
  const [restorable, setRestorable] = useState(null);
  const [tab, setTab] = useState("events");
  const [selectedId, setSelectedId] = useState(null);
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [toast, setToast] = useState(null);
  const importRef = useRef(null);

  const notify = useCallback((message, type = "info") => {
    setToast({ id: Date.now(), message, type });
  }, []);
  const closeToast = useCallback(() => setToast(null), []);

  const dirty = Boolean(saved && draft && serialize(saved) !== serialize(draft));

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const [events, notes, settings] = await Promise.all([
        fetchEvents(),
        fetchLoveNotes(),
        fetchSettings(),
      ]);
      const data = {
        events,
        loveNotes: notes.length ? notes : defaultLoveNotes,
        settings,
      };
      setSaved(data);
      setDraft(data);
      const stored = readStoredDraft();
      if (stored?.draft && serialize(stored.draft) !== serialize(data)) {
        setRestorable(stored);
      }
    } catch {
      notify("Could not load the timeline data.", "error");
    } finally {
      setLoading(false);
    }
  }, [notify]);

  useEffect(() => {
    if (authed) load();
  }, [authed, load]);

  // Keep an in-browser copy of unsaved work so a refresh never loses it.
  useEffect(() => {
    if (!draft || restorable) return;
    if (dirty) {
      localStorage.setItem(
        DRAFT_KEY,
        JSON.stringify({ draft, savedAt: new Date().toISOString() }),
      );
    } else {
      localStorage.removeItem(DRAFT_KEY);
    }
  }, [draft, dirty, restorable]);

  useEffect(() => {
    if (!dirty) return undefined;
    const warn = (event) => {
      event.preventDefault();
      event.returnValue = "";
    };
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [dirty]);

  const setEvents = (events) => setDraft((d) => ({ ...d, events }));
  const setNotes = (loveNotes) => setDraft((d) => ({ ...d, loveNotes }));
  const setSiteSettings = (settings) => setDraft((d) => ({ ...d, settings }));

  // The studio's own tab shows a dot while there are unsaved changes.
  useEffect(() => {
    document.title = `${dirty ? "• " : ""}Event Studio`;
  }, [dirty]);

  const handleLogin = (password) => {
    const secret = import.meta.env.VITE_ADMIN_PASSWORD || "mtriyeumaihan";
    const apiSecret = import.meta.env.VITE_ADMIN_API_SECRET || password;
    if (password !== secret) {
      setLoginError("That password didn't work. Try again.");
      return;
    }
    sessionStorage.setItem("adminAuthed", "true");
    sessionStorage.setItem("adminSecret", apiSecret);
    setAdminSecret(apiSecret);
    setLoginError("");
    setAuthed(true);
  };

  const handleSave = async () => {
    const invalid = draft.events.find((event) => validateEvent(event).length);
    if (invalid) {
      setTab("events");
      setSelectedId(eventKey(invalid));
      notify("One event still needs a title or date before saving.", "error");
      return;
    }

    setSaving(true);
    try {
      const notes = draft.loveNotes.map((note) => note.trim()).filter(Boolean);
      const prepared = await prepareEventsForBlob(draft.events, adminSecret);
      await saveEvents(prepared.events, adminSecret);
      await saveLoveNotes(notes, adminSecret);
      const draftSettings = draft.settings ?? saved?.settings ?? DEFAULT_SETTINGS;
      const settings = {
        tabTitle: (draftSettings.tabTitle || "").trim() || DEFAULT_SETTINGS.tabTitle,
        awayTitle: (draftSettings.awayTitle || "").trim(),
        clockStopped: draftSettings.clockStopped ?? DEFAULT_SETTINGS.clockStopped,
        clockStoppedAt: draftSettings.clockStoppedAt || DEFAULT_SETTINGS.clockStoppedAt,
        wallpaper: draftSettings.wallpaper || "",
        wallpaperFocus: draftSettings.wallpaperFocus || DEFAULT_SETTINGS.wallpaperFocus,
        wallpaperDim: draftSettings.wallpaperDim ?? DEFAULT_SETTINGS.wallpaperDim,
      };
      if (settings.wallpaper.startsWith("data:image/")) {
        const uploaded = await uploadImageDataUrl(
          settings.wallpaper,
          `wallpaper-${Date.now()}.jpg`,
          adminSecret,
        );
        settings.wallpaper = uploaded.url;
      }
      await saveSettings(settings, adminSecret);
      const next = {
        events: normalizeEvents(prepared.events),
        loveNotes: notes,
        settings,
      };
      setSaved(next);
      setDraft(next);
      localStorage.removeItem(DRAFT_KEY);
      notify(
        `Saved. The timeline now has ${plural(next.events.length, "event")}${
          prepared.uploadCount
            ? ` and ${plural(prepared.uploadCount, "new photo")}`
            : ""
        }.`,
      );
    } catch (error) {
      notify(error.message || "Save failed. Your changes are still here.", "error");
    } finally {
      setSaving(false);
    }
  };

  const discard = () => {
    if (!window.confirm("Discard all unsaved changes?")) return;
    setDraft(saved);
    setSelectedId(null);
    localStorage.removeItem(DRAFT_KEY);
  };

  const download = () => {
    const blob = new Blob([JSON.stringify(draft, null, 2)], {
      type: "application/json",
    });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = "memory-data.json";
    link.click();
    window.setTimeout(() => URL.revokeObjectURL(url), 0);
  };

  const importFile = async (file) => {
    try {
      const parsed = JSON.parse(await file.text());
      const events = Array.isArray(parsed) ? parsed : parsed.events;
      if (!Array.isArray(events)) throw new Error("That file has no events list.");
      setDraft((d) => ({
        ...d,
        events: normalizeEvents(events),
        loveNotes: Array.isArray(parsed.loveNotes)
          ? parsed.loveNotes.filter((note) => typeof note === "string")
          : d.loveNotes,
      }));
      setSelectedId(null);
      notify(`Imported ${plural(events.length, "event")}. Save to publish them.`);
    } catch (error) {
      notify(error.message || "Import failed.", "error");
    }
  };

  if (!authed) return <LoginScreen onLogin={handleLogin} error={loginError} />;

  return (
    <div className="studio">
      <header className="studio-bar">
        <div className="studio-title">
          <a href="/" className="studio-back" aria-label="Back to the timeline">
            ←
          </a>
          <h1>Event Studio</h1>
          <span className={`save-state ${dirty ? "is-dirty" : ""}`} role="status">
            {saving ? "Saving…" : dirty ? "Unsaved changes" : "All changes saved"}
          </span>
        </div>
        <div className="studio-actions">
          <details className="menu">
            <summary className="btn">More</summary>
            <div className="menu-panel">
              <button type="button" onClick={download} disabled={!draft}>
                Download backup (JSON)
              </button>
              <button type="button" onClick={() => importRef.current?.click()}>
                Import from JSON
              </button>
              <button
                type="button"
                onClick={() => {
                  if (!dirty || window.confirm("Reload and drop unsaved changes?")) load();
                }}
              >
                Reload from server
              </button>
            </div>
          </details>
          {dirty ? (
            <button type="button" className="btn" onClick={discard} disabled={saving}>
              Discard
            </button>
          ) : null}
          <button
            type="button"
            className="btn btn-primary"
            onClick={handleSave}
            disabled={!dirty || saving}
          >
            {saving ? "Saving…" : "Save"}
          </button>
        </div>
        <input
          ref={importRef}
          type="file"
          accept="application/json"
          hidden
          onChange={(event) => {
            const file = event.target.files?.[0];
            if (file) importFile(file);
            event.target.value = "";
          }}
        />
      </header>

      {restorable ? (
        <div className="banner" role="alert">
          <span>
            You have unsaved changes from{" "}
            {new Date(restorable.savedAt).toLocaleString("en-US", {
              dateStyle: "medium",
              timeStyle: "short",
            })}
            .
          </span>
          <button
            type="button"
            className="btn btn-primary"
            onClick={() => {
              setDraft({
                ...restorable.draft,
                settings: restorable.draft.settings ?? saved?.settings,
              });
              setRestorable(null);
            }}
          >
            Restore them
          </button>
          <button
            type="button"
            className="btn"
            onClick={() => {
              localStorage.removeItem(DRAFT_KEY);
              setRestorable(null);
            }}
          >
            Discard
          </button>
        </div>
      ) : null}

      <nav className="tabs" aria-label="Sections">
        {[
          ["events", "Events", draft?.events.length],
          ["notes", "Love notes", draft?.loveNotes.length],
          ["site", "Site", null],
        ].map(([id, label, count]) => (
          <button
            key={id}
            type="button"
            className={`tab ${tab === id ? "is-active" : ""}`}
            aria-current={tab === id ? "page" : undefined}
            onClick={() => setTab(id)}
          >
            {label}
            {count != null ? <span className="tab-count">{count}</span> : null}
          </button>
        ))}
      </nav>

      <main className="studio-main">
        {loading || !draft ? (
          <p className="empty">Loading…</p>
        ) : tab === "events" ? (
          <EventsPane
            events={draft.events}
            setEvents={setEvents}
            selectedId={selectedId}
            setSelectedId={setSelectedId}
            notify={notify}
          />
        ) : tab === "notes" ? (
          <NotesPane notes={draft.loveNotes} setNotes={setNotes} />
        ) : (
          <SitePane
            settings={{ ...DEFAULT_SETTINGS, ...(draft.settings || {}) }}
            setSettings={setSiteSettings}
            events={draft.events}
            notify={notify}
          />
        )}
      </main>

      {toast ? <Toast key={toast.id} toast={toast} onClose={closeToast} /> : null}
    </div>
  );
}

import { useEffect, useMemo, useRef, useState } from "react";

const BOARD_SIZE = 12;
const DATE_FORMAT = new Intl.DateTimeFormat("en-US", {
  month: "short",
  day: "numeric",
  year: "numeric",
});

function formatDate(time) {
  const date = new Date(time);
  return Number.isNaN(date.getTime()) ? "" : DATE_FORMAT.format(date);
}

// Small seeded random so a shuffle gives a stable layout until the next one.
function seeded(seed) {
  let value = seed % 2147483647 || 1;
  return () => {
    value = (value * 48271) % 2147483647;
    return value / 2147483647;
  };
}

function pinFor(rand) {
  const roll = rand();
  if (roll < 0.45) return "pin";
  if (roll < 0.85) return "tape";
  return "clip";
}

/* A cork board of random pinned polaroids, with a shuffle and a "see all" view. */
export function PhotoWall({ photos, notes = [], onOpen }) {
  const [seed, setSeed] = useState(() => Math.floor(Math.random() * 1e9) + 1);
  const [showAll, setShowAll] = useState(false);
  const boardRef = useRef(null);

  const board = useMemo(() => {
    const rand = seeded(seed);
    const picked = showAll
      ? photos
      : [...photos]
          .map((photo) => ({ photo, order: rand() }))
          .sort((a, b) => a.order - b.order)
          .slice(0, BOARD_SIZE)
          .map(({ photo }) => photo);
    return picked.map((photo) => ({
      photo,
      tilt: (rand() * 2 - 1) * 7,
      shiftX: (rand() * 2 - 1) * 10,
      shiftY: (rand() * 2 - 1) * 12,
      pin: pinFor(rand),
    }));
  }, [photos, seed, showAll]);

  const note = useMemo(() => {
    const usable = notes.filter((n) => n && n.trim());
    if (!usable.length) return null;
    return usable[seed % usable.length];
  }, [notes, seed]);

  const shuffle = () => {
    setShowAll(false);
    setSeed((s) => (s * 7919 + 104729) % 1e9 || 1);
  };

  const toggleAll = () => {
    setShowAll((v) => !v);
    requestAnimationFrame(() =>
      boardRef.current?.scrollIntoView({ behavior: "smooth", block: "start" }),
    );
  };

  return (
    <section className="photo-wall" aria-label="Photo wall">
      <div className="photo-wall-header">
        <h2>Photo wall</h2>
        <p>
          {showAll
            ? `All ${photos.length} photos, pinned up.`
            : `${Math.min(BOARD_SIZE, photos.length)} random memories pinned up. Shuffle for more.`}
        </p>
      </div>

      <div className="cork-actions">
        <button type="button" className="cork-btn cork-btn-primary" onClick={shuffle}>
          <span aria-hidden="true">🔀</span> Shuffle the board
        </button>
        {photos.length > BOARD_SIZE ? (
          <button type="button" className="cork-btn" onClick={toggleAll}>
            {showAll ? "Back to 12" : `See all ${photos.length}`}
          </button>
        ) : null}
      </div>

      <div
        ref={boardRef}
        className={`cork-board ${showAll ? "is-all" : ""}`}
        key={`${seed}-${showAll}`}
      >
        {board.map(({ photo, tilt, shiftX, shiftY, pin }, index) => (
          <button
            key={photo.id}
            type="button"
            className={`cork-photo cork-${pin}`}
            style={{
              "--tilt": `${tilt.toFixed(1)}deg`,
              "--shift-x": `${shiftX.toFixed(0)}px`,
              "--shift-y": `${shiftY.toFixed(0)}px`,
              "--delay": `${Math.min(index, 16) * 45}ms`,
              order: index,
            }}
            onClick={() => onOpen(photo)}
            aria-label={`${photo.eventName}, photo ${photo.photoIndex + 1}. Open`}
          >
            <span className="cork-fastener" aria-hidden="true" />
            <img src={photo.src} alt="" loading="lazy" decoding="async" />
            <span className="cork-caption">{photo.eventName}</span>
          </button>
        ))}
        {note && !showAll ? (
          <p
            className="cork-note"
            style={{ "--tilt": `${(seed % 9) - 4}deg`, order: (seed % Math.max(1, board.length - 1)) + 1 }}
          >
            {note}
          </p>
        ) : null}
      </div>
    </section>
  );
}

/* Full-screen viewer: one moment's photos with prev/next, a strip and a jump link. */
export function PhotoViewer({ photo, photos, onClose, onOpenMoment, closeLabel }) {
  const set = useMemo(() => {
    const same = photos.filter((p) => p.eventTime === photo.eventTime);
    return same.length ? same : [photo];
  }, [photo, photos]);

  const [index, setIndex] = useState(() =>
    Math.max(0, set.findIndex((p) => p.src === photo.src)),
  );
  const current = set[index] || photo;
  const touchX = useRef(null);
  const stripRef = useRef(null);

  const go = (step) => setIndex((i) => (i + step + set.length) % set.length);

  useEffect(() => {
    const onKey = (event) => {
      if (event.key === "ArrowRight") setIndex((i) => (i + 1) % set.length);
      if (event.key === "ArrowLeft") setIndex((i) => (i - 1 + set.length) % set.length);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [set.length]);

  useEffect(() => {
    stripRef.current
      ?.querySelector(".is-current")
      ?.scrollIntoView({ behavior: "smooth", block: "nearest", inline: "center" });
  }, [index]);

  const many = set.length > 1;

  return (
    <div className="viewer" onClick={(e) => e.stopPropagation()}>
      <button type="button" className="viewer-close" onClick={onClose} aria-label={closeLabel} autoFocus>
        ×
      </button>
      {many ? (
        <>
          <button type="button" className="viewer-nav viewer-prev" onClick={() => go(-1)} aria-label="Previous photo">
            ‹
          </button>
          <button type="button" className="viewer-nav viewer-next" onClick={() => go(1)} aria-label="Next photo">
            ›
          </button>
        </>
      ) : null}

      <div
        className="viewer-stage"
        onTouchStart={(e) => {
          touchX.current = e.touches[0].clientX;
        }}
        onTouchEnd={(e) => {
          if (touchX.current == null || !many) return;
          const dx = e.changedTouches[0].clientX - touchX.current;
          if (Math.abs(dx) > 40) go(dx < 0 ? 1 : -1);
          touchX.current = null;
        }}
      >
        <img key={current.src} src={current.src} alt={current.eventName} />
      </div>

      <div className="viewer-bar">
        <div className="viewer-title">
          <strong>{current.eventName}</strong>
          <span>
            {formatDate(current.eventTime)}
            {many ? ` · photo ${index + 1} of ${set.length}` : ""}
          </span>
        </div>
        {many ? (
          <div className="viewer-strip" ref={stripRef}>
            {set.map((p, i) => (
              <button
                key={p.src}
                type="button"
                className={i === index ? "is-current" : ""}
                onClick={() => setIndex(i)}
                aria-label={`Photo ${i + 1}`}
                aria-current={i === index ? "true" : undefined}
              >
                <img src={p.src} alt="" loading="lazy" />
              </button>
            ))}
          </div>
        ) : null}
        {current.eventTime && onOpenMoment ? (
          <button type="button" className="viewer-go" onClick={() => onOpenMoment(current.eventTime)}>
            Open this moment →
          </button>
        ) : null}
      </div>
    </div>
  );
}

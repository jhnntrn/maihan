import { createPortal } from "react-dom";
import { memo, useEffect, useMemo, useRef, useState } from "react";
import {
  AnimatePresence,
  motion,
  useAnimation,
  useInView,
  useMotionValue,
} from "motion/react";
import {
  formatEventDate,
  formatPeriodLength,
  isPeriod,
  looksLikeBreak,
} from "./eventModel";
import { activityFor } from "./activities";
import { moodFor, stickersFor } from "./moods";
import { hasHolidayFx, playHolidayFx } from "./fx/holidayFx";
import { PaperFlowers, TearDrops } from "./fx/PaperFx";

// Moods that bring rain and tears, and the one that brings healing
// (the card gets taped down at two corners and flowers bloom).
const SAD_MOODS = new Set(["sad", "missing", "bittersweet", "conflict", "break"]);
const MAKEUP_FLOWERS = [
  { x: "97%", y: "-3%", s: 0.95 },
  { x: "89%", y: "4%", s: 0.6 },
  { x: "1%", y: "96%", s: 0.9 },
  { x: "10%", y: "101%", s: 0.6 },
];

const STRIP_COPIES = 3;
const PHOTO_SPEED_PX_PER_SECOND = 20;
const NUDGE_RESUME_DELAY_MS = 4000;

function Event({
  event,
  idx,
  variants,
  reduceMotion = false,
  locale,
  copy,
  mobileLightMotion = false,
  onOpenPhoto,
}) {
  const cardRef = useRef(null);
  const inView = useInView(cardRef, {
    margin: "0px 0px -10% 0px",
    amount: 0.45,
  });
  // The card in the middle of the screen (where scrolling locks a card) is
  // the one that pastes in and plays its effects, never one still on its way.
  const focused = useInView(cardRef, { margin: "-40% 0px -40% 0px" });
  const [hasEntered, setHasEntered] = useState(false);
  // On while this card is (or was last) the focused one; off once it leaves
  // the screen, so it pastes in again next time.
  const [shown, setShown] = useState(false);
  useEffect(() => {
    if (focused) setShown(true);
    else if (!inView) setShown(false);
  }, [focused, inView]);

  const photosStripRef = useRef(null);
  const [loopDistance, setLoopDistance] = useState(400);
  const glideControls = useAnimation();
  const [isPaused, setIsPaused] = useState(false);
  const resumeTimeout = useRef(null);
  const x = useMotionValue(0);
  const [activePhoto, setActivePhoto] = useState(null);
  const hasLoopStarted = useRef(false);

  const basePhotos = useMemo(() => {
    const photos = Array.isArray(event.pictures) ? event.pictures : [];
    if (!photos.length) return [];
    if (photos.length >= 4) return photos;
    const repeats = Math.ceil(4 / photos.length);
    return Array.from({ length: repeats }, () => photos)
      .flat()
      .slice(0, 4);
  }, [event.pictures]);

  const direction = event.side === "left" ? 1 : -1;

  const loopedPhotos = useMemo(() => {
    if (!basePhotos.length) return [];
    return Array.from({ length: STRIP_COPIES }, () => basePhotos).flat();
  }, [basePhotos]);

  useEffect(() => {
    if (!basePhotos.length) return undefined;
    const measure = () => {
      const strip = photosStripRef.current;
      if (!strip) return;
      const distance = (strip.scrollWidth || 0) / STRIP_COPIES;
      setLoopDistance(distance);
    };

    measure();

    if (typeof ResizeObserver === "undefined") {
      window.addEventListener("resize", measure);
      return () => window.removeEventListener("resize", measure);
    }

    const ro = new ResizeObserver(() => measure());
    ro.observe(photosStripRef.current);
    window.addEventListener("resize", measure);

    return () => {
      ro.disconnect();
      window.removeEventListener("resize", measure);
    };
  }, [basePhotos.length]);

  useEffect(() => {
    if (focused) setHasEntered(true);
  }, [focused]);

  // Holiday effect: plays every time this card scrolls into view. Leaving the
  // view re-arms it.
  const fxPlayedRef = useRef(false);
  const fxMoodId = moodFor(event)?.id;
  const isSadDay = SAD_MOODS.has(fxMoodId);
  const isMakeup = fxMoodId === "makeup";
  const typeFx = activityFor(event)?.id;
  // A holiday type keeps its own effect (scaled down by a sad mood); a plain
  // sad day gets rain, and making up gets flowers.
  const fxActivityId = hasHolidayFx(typeFx) ? typeFx : isSadDay ? "rain" : isMakeup ? "bloom" : null;
  const fxEnergy = moodFor(event)?.energy;
  const inViewRef = useRef(inView);
  useEffect(() => {
    inViewRef.current = inView;
    if (!inView) {
      fxPlayedRef.current = false;
      return undefined;
    }
    if (!focused) return undefined;
    if (fxPlayedRef.current || reduceMotion || !hasHolidayFx(fxActivityId)) return undefined;
    const timer = window.setTimeout(() => {
      fxPlayedRef.current = true;
      playHolidayFx(fxActivityId, fxEnergy, () => inViewRef.current);
    }, 380);
    return () => window.clearTimeout(timer);
  }, [inView, focused, fxActivityId, fxEnergy, reduceMotion]);

  useEffect(
    () => () => {
      if (resumeTimeout.current) {
        clearTimeout(resumeTimeout.current);
      }
    },
    []
  );

  const glideDuration =
    loopDistance > 0 ? loopDistance / PHOTO_SPEED_PX_PER_SECOND : 12;


  // Ensure initial position sits at the seam so the first frame has no leading gap
  useEffect(() => {
    if (!basePhotos.length || loopDistance <= 0) return;
    const startX = direction === 1 ? -loopDistance : 0;
    glideControls.set({ x: startX });
    x.set(startX);
    hasLoopStarted.current = false;
  }, [
    basePhotos.length,
    direction,
    glideControls,
    loopDistance,
    x,
  ]);

  useEffect(() => {
    if (reduceMotion) return;
    if (!basePhotos.length || loopDistance <= 0) return;
    const startX = direction === 1 ? -loopDistance : 0;
    const endX = direction === 1 ? 0 : -loopDistance;
    const minX = Math.min(startX, endX);
    const maxX = Math.max(startX, endX);

    if (inView && !isPaused) {
      const current = x.get();
      // Force the first run to start at the seam, otherwise a stale 0 would shorten the duration.
      let bounded = hasLoopStarted.current
        ? Math.max(minX, Math.min(maxX, current))
        : startX;
      hasLoopStarted.current = true;

      const totalDist = Math.abs(endX - startX) || 1;
      const remainingDist = Math.abs(endX - bounded);
      const frac = Math.max(0.01, Math.min(1, remainingDist / totalDist));

      glideControls.set({ x: bounded });
      x.set(bounded);
      glideControls.start({
        x: [bounded, endX],
        transition: {
          repeat: Infinity,
          repeatType: "loop",
          ease: "linear",
          duration: glideDuration * frac,
          times: [0, 1],
        },
      });
    } else if (!inView) {
      // A pause stops the glide where it is (see pauseGlide/nudgeStrip), so
      // only leaving the viewport resets it.
      glideControls.stop();
      glideControls.set({ x: startX });
    }
  }, [
    basePhotos.length,
    direction,
    glideControls,
    glideDuration,
    inView,
    isPaused,
    loopDistance,
    reduceMotion,
    x,
  ]);

  const pauseGlide = () => {
    setIsPaused(true);
    glideControls.stop();
    x.set(x.get()); // freeze at current offset
  };

  const resumeGlide = (delay = 0) => {
    if (resumeTimeout.current) clearTimeout(resumeTimeout.current);
    resumeTimeout.current = setTimeout(() => {
      setIsPaused(false);
    }, delay);
  };

  useEffect(() => {
    if (!inView && activePhoto) {
      setActivePhoto(null);
    }
  }, [inView, activePhoto]);

  // The timeline hands photos to the shared viewer (same as the corkboard);
  // the old single-photo modal stays as a fallback.
  const openPhoto = (src) => (onOpenPhoto ? onOpenPhoto(src, event) : setActivePhoto(src));

  // Buttons give a way through the strip that needs no drag or hover.
  const nudgeStrip = (step) => {
    const strip = photosStripRef.current;
    const first = strip?.querySelector(".event-photo-button");
    if (!strip || !first || !loopDistance) return;
    const gap = parseFloat(getComputedStyle(strip).columnGap) || 14;
    const distance = first.getBoundingClientRect().width + gap;
    const span = loopDistance;
    const wrap = (val) => ((((val + span) % span) + span) % span) - span;
    const target = wrap(x.get() - step * distance);

    setIsPaused(true);
    glideControls.stop();
    if (reduceMotion) {
      glideControls.set({ x: target });
      x.set(target);
    } else {
      glideControls.start({
        x: target,
        transition: { duration: 0.35, ease: "easeOut" },
      });
    }
    hasLoopStarted.current = true;
    resumeGlide(reduceMotion ? 0 : NUDGE_RESUME_DELAY_MS);
  };

  const period = isPeriod(event);
  const breakPeriod = looksLikeBreak(event);
  const mood = moodFor(event);
  const activity = activityFor(event);

  useEffect(() => {
    if (!activePhoto) return undefined;

    const onKey = (e) => {
      if (e.key === "Escape") {
        setActivePhoto(null);
      }
    };

    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [activePhoto]);

  const modal = (
    <AnimatePresence>
      {activePhoto ? (
        <motion.div
          className="photo-modal-backdrop"
          role="dialog"
          aria-modal="true"
          aria-label={`${event.name} photo`}
          onClick={() => setActivePhoto(null)}
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.18, ease: "easeOut" }}
        >
          <motion.div
            className="photo-modal"
            onClick={(e) => e.stopPropagation()}
            initial={{ opacity: 0, scale: 0.96, y: 12 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.96, y: 12 }}
            transition={{ duration: 0.2, ease: "easeOut" }}
          >
            <button
              type="button"
              className="photo-modal-close"
              onClick={() => setActivePhoto(null)}
              aria-label={copy?.closePhoto || "Close photo"}
              autoFocus
            >
              ×
            </button>
            <img src={activePhoto} alt={event.name} />
          </motion.div>
        </motion.div>
      ) : null}
    </AnimatePresence>
  );

  return (
    <>
      <motion.article
        className={`timeline-card vertical side-${event.side} card-${
          event.cardType || "month-1"
        } ${period ? "is-period" : ""} ${breakPeriod ? "is-break" : ""} ${
          mood && !breakPeriod ? `has-mood mood-${mood.id}` : ""
        } ${activity ? `has-activity activity-${activity.id} energy-${mood?.energy || "calm"}` : ""} ${
          hasEntered ? "is-pasted" : ""
        }`}
        data-event-id={event.time}
        data-event-index={idx}
        data-progress-key={event.progressKey}
        ref={cardRef}
        variants={variants}
        custom={event.side}
        initial={reduceMotion || mobileLightMotion ? false : "hidden"}
        animate={
          reduceMotion || mobileLightMotion
            ? undefined
            : shown
            ? "visible"
            : "hidden"
        }
        transition={
          reduceMotion || mobileLightMotion
            ? undefined
            : {
                delay: 0,
              }
        }
        style={
          mobileLightMotion
            ? {
                "--mood-tint": mood?.tint,
                opacity: hasEntered ? 1 : 0,
                transform: hasEntered
                  ? "translate3d(0, 0, 0)"
                  : `translate3d(${event.side === "left" ? -10 : 10}px, -10px, 0) rotate(${event.side === "left" ? -4 : 4}deg) scale(1.04)`,
                transition:
                  "opacity 380ms ease-out, transform 680ms cubic-bezier(0.22, 1.35, 0.36, 1)",
                willChange: hasEntered ? "auto" : "opacity, transform",
              }
            : mood
              ? { "--mood-tint": mood.tint }
              : undefined
        }
      >
        {activity ? (
          <>
            <span className="event-decor" aria-hidden="true" />
            <span className="event-weather" aria-hidden="true" />
            {activity.garland ? (
              <span className="event-garland" aria-hidden="true">
                {Array.from({ length: 9 }, (_, i) => (
                  <span
                    key={i}
                    style={{ "--drop": `${Math.round(Math.sin((Math.PI * i) / 8) * 12)}px` }}
                  >
                    {activity.garland}
                  </span>
                ))}
              </span>
            ) : null}
            <span className="event-stickers" title={activity.label}>
              {stickersFor(activity, mood).map((sticker, i, all) => (
                <span
                  key={`${sticker}-${i}`}
                  className={`event-sticker sticker-${i} ${
                    mood?.sticker && i === all.length - 1 ? "sticker-mood" : ""
                  }`}
                  aria-hidden="true"
                >
                  {sticker}
                </span>
              ))}
              <span className="visually-hidden">{activity.label}</span>
            </span>
            {hasHolidayFx(activity.id) && !reduceMotion ? (
              <button
                type="button"
                className="fx-replay"
                onClick={() => playHolidayFx(activity.id, mood?.energy)}
                aria-label={`Play the ${activity.label} effect again`}
              >
                {activity.emoji}
              </button>
            ) : null}
          </>
        ) : (
          <span className="paste-tape" aria-hidden="true" />
        )}
        {isMakeup && !reduceMotion ? (
          <span className={`makeup-mend ${shown ? "is-mending" : ""}`} aria-hidden="true">
            <span className="mend-tape" style={{ left: "4%", top: "6%", "--mr": "-38deg", "--md": "0.3s" }} />
            <span className="mend-tape" style={{ left: "96%", top: "94%", "--mr": "-38deg", "--md": "0.55s" }} />
            <PaperFlowers active={shown} spots={MAKEUP_FLOWERS} />
          </span>
        ) : null}
        <div className="timeline-dot" aria-hidden="true" />
        <div className="timeline-line" aria-hidden="true" />
        <div className="timeline-meta">
          <p className="event-date">
            {formatEventDate(event, locale)}
            {period ? (
              <span className="event-length">
                {" · "}
                {formatPeriodLength(event)}
              </span>
            ) : null}
          </p>
          {breakPeriod ? (
            <p className="event-break-label">We took a break</p>
          ) : mood ? (
            <p className="event-mood">
              <span aria-hidden="true">{mood.emoji}</span> {mood.label}
            </p>
          ) : null}
          <h3 className="event-name">{event.name}</h3>
        </div>
        <p className="event-desc">
          {event.description}
          {isSadDay && !reduceMotion ? <TearDrops active={shown} count={3} /> : null}
        </p>
        {basePhotos.length ? (
          <div className="event-photos-clip">
            <div className="event-photos-nav">
              <button
                type="button"
                className="event-photos-step"
                onClick={() => nudgeStrip(-1)}
                aria-label={`Previous ${event.name} photo`}
              >
                <span aria-hidden="true">‹</span>
              </button>
              <button
                type="button"
                className="event-photos-step"
                onClick={() => nudgeStrip(1)}
                aria-label={`Next ${event.name} photo`}
              >
                <span aria-hidden="true">›</span>
              </button>
            </div>
            <motion.div
              className="event-photos"
              ref={photosStripRef}
              animate={reduceMotion ? undefined : glideControls}
              onMouseEnter={pauseGlide}
              onMouseLeave={() => resumeGlide(0)}
              onFocus={pauseGlide}
              onBlur={() => resumeGlide(0)}
              drag="x"
              dragElastic={0.08}
              onDragStart={() => pauseGlide()}
              onDragEnd={(_, info) => {
                if (!loopDistance) {
                  resumeGlide(0);
                  return;
                }
                const rangeStart = -loopDistance;
                const rangeEnd = 0;
                const span = Math.abs(rangeEnd - rangeStart) || 1;
                const wrap = (val) => {
                  const raw = (((val - rangeStart) % span) + span) % span;
                  return rangeStart + raw;
                };
                const delta = info?.delta?.x ?? 0;
                const current = x.get() + delta;
                const normalized = wrap(current);
                glideControls.stop();
                glideControls.set({ x: normalized });
                x.set(normalized);
                hasLoopStarted.current = true;
                resumeGlide(0);
              }}
              style={{ touchAction: "pan-y", x }}
            >
              {loopedPhotos.map((src, i) => (
                <button
                  key={`${event.time}-${i}`}
                  type="button"
                  className="event-photo-button"
                  onClick={() => openPhoto(src)}
                  aria-label={`${event.name} photo ${i + 1}`}
                >
                  <img src={src} alt="" loading="lazy" draggable="false" />
                </button>
              ))}
            </motion.div>
          </div>
        ) : null}
      </motion.article>

      {typeof document !== "undefined"
        ? createPortal(modal, document.body)
        : null}
    </>
  );
}

// Memoized so the page re-rendering (the clock ticks every second) doesn't
// re-render every card.
export default memo(Event);

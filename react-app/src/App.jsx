import {
  memo,
  useCallback,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { BASE_DATE, clampToStop, diffParts } from "../../shared/dateDiff";
import AdminStudio from "./admin/AdminStudio";
import adminCss from "./admin/admin.css?raw";
import currentCss from "./styles.css?raw";
import originalCss from "./styles.original.css?raw";
import defaultLoveNotes from "../../shared/loveNotes.json";
import Event from "./Event";
import {
  applyWallpaper,
  DEFAULT_SETTINGS,
  DEFAULT_WALLPAPER,
  fetchEvents,
  fetchLoveNotes,
  fetchSettings,
  fillTitle,
} from "./api";
import { PhotoViewer, PhotoWall } from "./PhotoWall";
import BreakChapter from "./BreakChapter";
import useStampOnView from "./fx/useStampOnView";
import { breakMsBetween, isBreak } from "./eventModel";
import PaperClock from "./story/PaperClock";
import "./story/paperClock.css";
import "./story/mobilePerf.css";
import LoveScrap from "./story/LoveScrap";
import useStorySnap from "./story/useStorySnap";

// Demo switch: ?hero=old shows the previous counter for comparison.
const OLD_HERO =
  typeof window !== "undefined" &&
  new URLSearchParams(window.location.search).get("hero") === "old";

const MOBILE_QUERY = "(max-width: 768px)";
const NUMBER_FORMAT = new Intl.NumberFormat("en-US");

const COPY = {
  sentenceIntro: "We were together for ",
  conjunction: " and ",
  totalsHeading: "Which came to",
  unitLabels: {
    years: ["year", "years"],
    months: ["month", "months"],
    days: ["day", "days"],
    hours: ["hour", "hours"],
    minutes: ["minute", "minutes"],
    seconds: ["second", "seconds"],
  },
  totalDays: "days",
  totalHours: "hours",
  totalMinutes: "minutes",
  totalSeconds: "seconds",
  // Used while the clock is running (switch in admin, Site tab).
  runningIntro: "We have been together for ",
  runningTotalsHeading: "That's",
  timelineHeading: "Our story <3",
  onThisDayHeading: "On this day",
  thisMonthHeading: "This month in our memories",
  storyProgress: "Story progress",
  memoryMode: "Memory mode",
  closeMemoryMode: "Close memory mode",
  loadingEvents: "Loading events...",
  errorEvents: "Could not load events.",
  closePhoto: "Close photo",
};

// Handmade paper: each card is pasted onto the page. It drops in a little
// tilted and lifted, then slaps flat with a small overshoot.
const CARD_VARIANTS = {
  hidden: (side) => ({
    opacity: 0,
    y: -16,
    x: side === "left" ? -10 : 10,
    rotate: side === "left" ? -5 : 5,
    scale: 1.05,
  }),
  visible: {
    opacity: 1,
    y: 0,
    x: 0,
    rotate: 0,
    scale: 1,
    transition: {
      type: "spring",
      damping: 13,
      stiffness: 260,
      opacity: { duration: 0.18 },
    },
  },
};

function compareEventsByTime(a, b) {
  return Date.parse(a.time) - Date.parse(b.time);
}

function preloadImage(src) {
  return new Promise((resolve) => {
    if (!src) {
      resolve();
      return;
    }

    const image = new Image();
    image.onload = () => resolve();
    image.onerror = () => resolve();
    image.src = src;
  });
}

function createRandomSeed() {
  if (typeof crypto !== "undefined" && crypto.getRandomValues) {
    const values = new Uint32Array(1);
    crypto.getRandomValues(values);
    return values[0] || Date.now();
  }
  return Math.floor(Math.random() * 2147483647) || Date.now();
}

function seededRandom(seed) {
  let value = seed % 2147483647 || 1;
  return () => {
    value = (value * 48271) % 2147483647;
    return value / 2147483647;
  };
}

function cssEscape(value) {
  const stringValue = String(value);
  if (typeof CSS !== "undefined" && CSS.escape) {
    return CSS.escape(stringValue);
  }
  return stringValue.replace(/"/g, '\\"');
}

function scrollToEventTime(time) {
  const target = document.querySelector(`[data-event-id="${cssEscape(time)}"]`);
  target?.scrollIntoView({ behavior: "smooth", block: "center" });
}

function monthCardType(date) {
  return `month-${date.getMonth() + 1}`;
}

function progressEventKey(event) {
  return `event-${event.id || event.time}`;
}

function scrollToProgressKey(key) {
  const target = document.querySelector(
    `[data-progress-key="${cssEscape(key)}"]`,
  );
  target?.scrollIntoView({ behavior: "smooth", block: "center" });
}

const ClockSentence = memo(function ClockSentence({
  visibleUnits,
  prevDiffRef,
  sentenceIntro,
  conjunction,
}) {
  return (
    <section className="sentence" aria-live="polite">
      <p className="sentence-text">
        <span className="sentence-intro">{sentenceIntro}</span>
        <span className="sentence-list">
          <AnimatePresence initial={false} mode="popLayout">
            {visibleUnits.map((unit, index) => {
              const isLast = index === visibleUnits.length - 1;
              const isSecondLast = index === visibleUnits.length - 2;
              const separator =
                visibleUnits.length === 1
                  ? ""
                  : isLast
                    ? ""
                    : isSecondLast
                      ? conjunction || " and "
                      : ", ";

              const prevVal = prevDiffRef.current?.[unit.key] ?? unit.value;
              const currDigits = String(unit.value).split("");
              const prevDigits = String(prevVal).split("");

              return (
                <motion.span
                  layout
                  key={unit.key}
                  className="unit"
                  initial={{ opacity: 0, y: 8, scale: 0.98 }}
                  animate={{ opacity: 1, y: 0, scale: 1 }}
                  exit={{ opacity: 0, y: -8, scale: 0.98 }}
                  transition={{ duration: 0.28, ease: "easeOut" }}
                >
                  <span className="unit-number">
                    {currDigits.map((digit, i) => (
                      <span
                        key={`${unit.key}-${i}-${digit}`}
                        className={`unit-digit ${
                          prevDigits[i] !== digit ? "flip" : ""
                        }`}
                      >
                        {digit}
                      </span>
                    ))}
                  </span>
                  <span className="unit-label">
                    {` ${unit.label}${separator}`}
                  </span>
                </motion.span>
              );
            })}
          </AnimatePresence>
        </span>
      </p>
    </section>
  );
});

const Totals = memo(function Totals({ totals, prevTotalsRef, labels }) {
  const items = useMemo(
    () => [
      {
        key: "days",
        label: labels?.totalDays || "total days",
        value: totals.days,
      },
      {
        key: "hours",
        label: labels?.totalHours || "total hours",
        value: totals.hours,
      },
      {
        key: "minutes",
        label: labels?.totalMinutes || "total minutes",
        value: totals.minutes,
      },
      {
        key: "seconds",
        label: labels?.totalSeconds || "total seconds",
        value: totals.seconds,
      },
    ],
    [totals, labels],
  );

  return (
    <section className="totals" aria-label="Total time we were together">
      {items.map((t) => {
        const prev = prevTotalsRef.current?.[t.key] ?? t.value;
        const padLen = Math.max(t.value.length, String(prev).length);
        const currDigits = t.value.padStart(padLen, " ").split("");
        const prevDigits = String(prev).padStart(padLen, " ").split("");

        return (
          <div className="total-item" key={t.key}>
            <span className="total-value">
              {currDigits.map((digit, i) => (
                <span
                  key={`${t.key}-${i}-${digit}`}
                  className={`total-digit ${
                    digit === "," ? "total-separator" : ""
                  } ${prevDigits[i] !== digit ? "flip" : ""}`}
                >
                  {digit}
                </span>
              ))}
            </span>
            <span className="total-label">{t.label}</span>
          </div>
        );
      })}
    </section>
  );
});

function StoryProgressRail({ items, activeKey, visible, label, onSelect }) {
  if (!items.length) return null;
  const activeIndex = Math.max(
    0,
    items.findIndex((item) => item.key === activeKey),
  );
  const visibleItems = items
    .map((item, index) => ({ ...item, originalIndex: index }))
    .filter((item) => {
      const distance = Math.abs(item.originalIndex - activeIndex);
      if (item.type === "year") return distance <= 22;
      if (item.type === "month") return distance <= 10;
      return distance <= 5;
    });

  return (
    <nav
      className={`story-progress ${visible ? "story-progress-visible" : ""}`}
      aria-label={label}
    >
      <div className="story-progress-line" aria-hidden="true" />
      {visibleItems.map((item) => {
        const distance = item.originalIndex - activeIndex;
        const distanceClass =
          Math.abs(distance) > 14
            ? "is-distant"
            : Math.abs(distance) > 7
              ? "is-far"
              : "";
        const directionClass =
          distance < -2 ? "is-past" : distance > 2 ? "is-future" : "";

        return (
          <button
            key={item.key}
            type="button"
            className={`story-progress-step step-${item.type} ${directionClass} ${distanceClass} ${
              activeKey === item.key ? "active" : ""
            }`}
            onClick={() => onSelect(item)}
            title={item.title || item.label}
            aria-label={item.title || item.label}
          >
            <span aria-hidden="true">✦</span>
            <span className="story-progress-label">{item.label}</span>
          </button>
        );
      })}
    </nav>
  );
}

function LoadingExperience() {
  return (
    <motion.div
      className="loading-experience"
      aria-label="Loading Tri Tran and Han Tran"
      initial={{ opacity: 1 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0, y: "-4%" }}
      transition={{ duration: 0.44, ease: "easeOut" }}
    >
      <motion.div
        className="loading-name-block"
        initial={{ scale: 0.94, rotate: -2 }}
        animate={{ scale: 1, rotate: 0 }}
        transition={{ duration: 0.8, ease: [0.18, 0.9, 0.26, 1.08] }}
      >
        <span data-text="Tri Tran and">Tri Tran and</span>
        <span data-text="Han Tran">Han Tran</span>
      </motion.div>
    </motion.div>
  );
}

function MemoryIntroStack({ photos, visible }) {
  if (!visible || !photos.length) return null;
  const messyPile = [
    { x: -34, y: 20, rotate: -17, scale: 0.94 },
    { x: 26, y: -14, rotate: 13, scale: 1.03 },
    { x: -10, y: 8, rotate: 4, scale: 0.99 },
    { x: 46, y: 24, rotate: 21, scale: 0.9 },
    { x: -48, y: -20, rotate: -28, scale: 0.86 },
    { x: 8, y: -34, rotate: -8, scale: 0.96 },
    { x: -24, y: 38, rotate: 24, scale: 0.88 },
    { x: 52, y: -30, rotate: -19, scale: 0.84 },
    { x: 2, y: 18, rotate: 9, scale: 1.06 },
  ];

  return (
    <motion.div
      className="memory-intro"
      aria-hidden="true"
      initial={{ opacity: 1 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0, scale: 0.98 }}
      transition={{ duration: 0.42, ease: "easeOut" }}
    >
      <div className="memory-intro-stack">
        {photos.map((photo, index) => {
          const landing = messyPile[index % messyPile.length];
          const entryX = landing.x * -0.7;

          return (
            <motion.img
              key={`${photo.id}-intro`}
              src={photo.src}
              alt=""
              draggable="false"
              initial={{
                opacity: 0,
                y: "-62vh",
                x: entryX,
                rotate: landing.rotate - 34,
                scale: landing.scale * 0.78,
              }}
              animate={{
                opacity: 1,
                y: landing.y,
                x: landing.x,
                rotate: landing.rotate,
                scale: landing.scale,
              }}
              transition={{
                delay: index * 0.1,
                duration: 0.78,
                ease: [0.18, 0.9, 0.26, 1.08],
              }}
              style={{ zIndex: index + 1 }}
            />
          );
        })}
      </div>
    </motion.div>
  );
}

function shuffleWithSeed(items, seed) {
  const rand = seededRandom(seed);
  return [...items]
    .map((item) => ({ item, order: rand() }))
    .sort((a, b) => a.order - b.order)
    .map(({ item }) => item);
}

function MemoryModeOverlay({ photos, labels, locale, onClose, onOpenMoment }) {
  const [deck, setDeck] = useState(() =>
    shuffleWithSeed(photos, createRandomSeed()),
  );
  // Pulled photos, so "Back" can return to earlier ones.
  const [history, setHistory] = useState([]);
  const [position, setPosition] = useState(-1);
  const touchX = useRef(null);
  const current = position >= 0 ? history[position] : null;

  useEffect(() => {
    setDeck(shuffleWithSeed(photos, createRandomSeed()));
    setHistory([]);
    setPosition(-1);
  }, [photos]);

  const remainingCount = deck.length;
  const canGoForward = position < history.length - 1 || remainingCount > 0;
  const canGoBack = position > 0;

  const pullNext = useCallback(() => {
    if (position < history.length - 1) {
      setPosition((p) => p + 1);
      return;
    }
    if (!deck.length) return;
    const [next, ...rest] = deck;
    setHistory((h) => [
      ...h,
      { ...next, memoryRotate: Math.round((Math.random() * 8 - 4) * 10) / 10 },
    ]);
    setPosition(history.length);
    setDeck(rest);
  }, [deck, history.length, position]);

  const goBack = useCallback(() => {
    setPosition((p) => Math.max(0, p - 1));
  }, []);

  useEffect(() => {
    const onKey = (event) => {
      if (event.key === "Escape") onClose();
      if (event.key === "ArrowRight" || event.key === " ") {
        event.preventDefault();
        pullNext();
      }
      if (event.key === "ArrowLeft") goBack();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose, pullNext, goBack]);

  if (!photos.length) return null;

  const compactDeck =
    typeof window !== "undefined" && window.matchMedia("(max-width: 680px)").matches;
  const visibleStack = deck.slice(0, compactDeck ? 4 : 8);
  const deckSpread = compactDeck ? 0.18 : 1;
  const messyDeck = [
    { x: -42, y: 28, rotate: -24, scale: 0.9 },
    { x: 26, y: -18, rotate: 17, scale: 0.98 },
    { x: -12, y: -34, rotate: -7, scale: 0.93 },
    { x: 48, y: 34, rotate: 29, scale: 0.86 },
    { x: -56, y: -8, rotate: 12, scale: 0.84 },
    { x: 4, y: 22, rotate: -31, scale: 0.95 },
    { x: 38, y: -44, rotate: -15, scale: 0.8 },
    { x: -30, y: 50, rotate: 21, scale: 0.82 },
  ];
  const eventDate = current?.eventTime
    ? new Date(current.eventTime).toLocaleDateString(locale, {
        day: "numeric",
        month: "long",
        year: "numeric",
      })
    : "";

  return (
    <motion.div
      className="memory-mode"
      role="dialog"
      aria-modal="true"
      aria-label={labels.memoryMode}
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
    >
      <button
        type="button"
        className="memory-mode-close"
        onClick={onClose}
        aria-label={labels.closeMemoryMode}
        autoFocus
      >
        ×
      </button>
      <section className="memory-mode-stage">
        <div className="memory-mode-pile">
          <button
            type="button"
            className="memory-mode-deck"
            onClick={pullNext}
            disabled={!remainingCount}
            aria-label={`Pull a photo from the pile, ${remainingCount} left`}
          >
            {visibleStack.map((photo, index) => {
              const base = messyDeck[index % messyDeck.length];
              const landing = {
                ...base,
                x: base.x * deckSpread,
                y: base.y * deckSpread,
                rotate: base.rotate * (compactDeck ? 0.4 : 1),
              };
              return (
                <motion.img
                  key={`deck-${photo.id}`}
                  src={photo.src}
                  alt=""
                  initial={false}
                  animate={landing}
                  transition={{ duration: 0.24, ease: "easeOut" }}
                  style={{ zIndex: visibleStack.length - index }}
                />
              );
            })}
          </button>
          <span className="memory-mode-count" aria-live="polite">
            {remainingCount} left
          </span>
        </div>

        <div
          className="memory-mode-focus"
          onTouchStart={(e) => {
            touchX.current = e.touches[0].clientX;
          }}
          onTouchEnd={(e) => {
            if (touchX.current == null) return;
            const dx = e.changedTouches[0].clientX - touchX.current;
            touchX.current = null;
            if (dx < -40) pullNext();
            else if (dx > 40) goBack();
          }}
        >
          <AnimatePresence mode="wait">
            {current ? (
              <motion.button
                type="button"
                key={current.id}
                className="memory-mode-current"
                onClick={pullNext}
                aria-label={canGoForward ? "Next memory" : current.eventName}
                initial={{
                  opacity: 0,
                  y: -80,
                  x: -120,
                  rotate: 18,
                  scale: 0.82,
                }}
                animate={{
                  opacity: 1,
                  y: 0,
                  x: 0,
                  rotate: current.memoryRotate ?? -2,
                  scale: 1,
                }}
                exit={{ opacity: 0, y: 70, x: 90, rotate: -12, scale: 0.86 }}
                transition={{ duration: 0.34, ease: "easeOut" }}
              >
                <img src={current.src} alt="" />
              </motion.button>
            ) : (
              <motion.button
                type="button"
                key="empty"
                className="memory-mode-placeholder"
                onClick={pullNext}
                disabled={!remainingCount}
                initial={{ opacity: 0, scale: 0.96 }}
                animate={{ opacity: 1, scale: 1 }}
                exit={{ opacity: 0, scale: 0.96 }}
              >
                <span>
                  {remainingCount ? "Pull a memory" : "You reached the end of the stack"}
                </span>
                {remainingCount ? (
                  <small>Tap here, tap the pile, or swipe</small>
                ) : null}
              </motion.button>
            )}
          </AnimatePresence>
        </div>

        <div className="memory-mode-actions">
          <button
            type="button"
            className="memory-mode-back"
            onClick={goBack}
            disabled={!canGoBack}
            aria-label="Previous memory"
          >
            ‹
          </button>
          <button
            type="button"
            className="memory-mode-pull"
            onClick={pullNext}
            disabled={!canGoForward}
          >
            {position < history.length - 1
              ? "Next"
              : remainingCount
                ? `Pull next (${remainingCount})`
                : "No more photos"}
          </button>
        </div>

        <AnimatePresence mode="wait">
          {current ? (
            <motion.div
              key={current.id}
              className="memory-mode-info"
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: 8 }}
            >
              <strong>{current.eventName}</strong>
              {eventDate ? <span>{eventDate}</span> : null}
              {current.eventTime && onOpenMoment ? (
                <button
                  type="button"
                  className="memory-mode-open"
                  onClick={() => onOpenMoment(current.eventTime)}
                >
                  Open this moment →
                </button>
              ) : null}
            </motion.div>
          ) : (
            <motion.div
              key="empty-info"
              className="memory-mode-info is-empty"
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: 8 }}
            >
              Pull a photo to see its memory info.
            </motion.div>
          )}
        </AnimatePresence>
      </section>
    </motion.div>
  );
}

function TimelinePage({ themeLink = null }) {
  const prefersReducedMotion = useReducedMotion();
  const [isMobile, setIsMobile] = useState(() =>
    typeof window !== "undefined"
      ? window.matchMedia(MOBILE_QUERY).matches
      : false,
  );
  const randomSeed = useMemo(() => createRandomSeed(), []);
  const introSeed = useMemo(() => createRandomSeed(), []);
  const [now, setNow] = useState(() => new Date());
  const [noteIndex, setNoteIndex] = useState(0);
  const [events, setEvents] = useState([]);
  const [loveNotes, setLoveNotes] = useState(defaultLoveNotes);
  const [loadingEvents, setLoadingEvents] = useState(true);
  const [eventsError, setEventsError] = useState("");
  const [typedNote, setTypedNote] = useState("");
  const [notePhase, setNotePhase] = useState("typing");
  const [activeWallPhoto, setActiveWallPhoto] = useState(null);
  const [memoryOpen, setMemoryOpen] = useState(false);
  const [memoryModeOpen, setMemoryModeOpen] = useState(false);
  const [storyProgressVisible, setStoryProgressVisible] = useState(false);
  const [activeProgressKey, setActiveProgressKey] = useState("");
  const [loadingExperienceVisible, setLoadingExperienceVisible] =
    useState(true);
  const [loaderMinimumDone, setLoaderMinimumDone] = useState(false);
  const [loaderImagesLoaded, setLoaderImagesLoaded] = useState(false);
  const [introVisible, setIntroVisible] = useState(false);
  // The opening photo pile has played (or was skipped), so the intro can start.
  const [pileDone, setPileDone] = useState(false);

  const storyRef = useRef(null);
  const topControlsRef = useRef(null);
  const prevDiffRef = useRef(null);
  const prevTotalsRef = useRef({
    days: null,
    hours: null,
    minutes: null,
    seconds: null,
  });

  useEffect(() => {
    const mediaQuery = window.matchMedia(MOBILE_QUERY);
    const updateIsMobile = () => setIsMobile(mediaQuery.matches);
    updateIsMobile();

    mediaQuery.addEventListener("change", updateIsMobile);
    return () => mediaQuery.removeEventListener("change", updateIsMobile);
  }, []);

  useEffect(() => {
    const id = setInterval(() => setNow(new Date()), 1000);
    return () => clearInterval(id);
  }, []);

  const [settings, setSettings] = useState(DEFAULT_SETTINGS);

  // The site background photo, its focus point and darkness come from settings.
  useEffect(() => {
    applyWallpaper(settings);
  }, [settings]);

  useEffect(() => {
    let cancelled = false;

    setEventsError("");
    setLoadingEvents(true);

    async function loadEvents() {
      try {
        const [data, notes, siteSettings] = await Promise.all([
          fetchEvents(),
          fetchLoveNotes(),
          fetchSettings(),
        ]);
        if (!cancelled) {
          setEvents(data);
          setLoveNotes(notes);
          setSettings(siteSettings);
        }
      } catch {
        if (!cancelled) {
          setEventsError("Could not load events.");
          setEvents([]);
        }
      } finally {
        if (!cancelled) {
          setLoadingEvents(false);
        }
      }
    }

    loadEvents();

    return () => {
      cancelled = true;
    };
  }, []);

  const locale = "en-US";
  // Past tense while the clock is stopped, present while it runs.
  const t = useMemo(
    () =>
      settings.clockStopped
        ? COPY
        : { ...COPY, sentenceIntro: COPY.runningIntro, totalsHeading: COPY.runningTotalsHeading },
    [settings.clockStopped],
  );
  const mobileLightMotion = isMobile && !prefersReducedMotion;

  const stopDate = useMemo(
    () => (settings.clockStopped ? new Date(settings.clockStoppedAt) : null),
    [settings.clockStopped, settings.clockStoppedAt],
  );
  const clockNow = useMemo(() => clampToStop(now, stopDate), [now, stopDate]);

  // Days spent on a break do not count toward time together.
  const breakMs = useMemo(
    () => breakMsBetween(events, BASE_DATE, clockNow),
    [events, clockNow],
  );
  const togetherNow = useMemo(
    () => new Date(clockNow.getTime() - breakMs),
    [clockNow, breakMs],
  );

  const diff = useMemo(
    () => diffParts(BASE_DATE, togetherNow),
    [togetherNow],
  );

  const visibleUnits = useMemo(() => {
    const labelFor = (key, value) => {
      const labels = t.unitLabels?.[key];
      if (!labels) return value === 1 ? key : `${key}s`;
      if (Array.isArray(labels)) {
        return value === 1 ? labels[0] : labels[1];
      }
      return labels;
    };

    const units = [
      {
        key: "years",
        label: labelFor("years", diff.years),
        value: diff.years,
      },
      {
        key: "months",
        label: labelFor("months", diff.months),
        value: diff.months,
      },
      {
        key: "days",
        label: labelFor("days", diff.days),
        value: diff.days,
      },
      {
        key: "hours",
        label: labelFor("hours", diff.hours),
        value: diff.hours,
        padLength: 2,
      },
      {
        key: "minutes",
        label: labelFor("minutes", diff.minutes),
        value: diff.minutes,
        padLength: 2,
      },
      {
        key: "seconds",
        label: labelFor("seconds", diff.seconds),
        value: diff.seconds,
        padLength: 2,
      },
    ];

    const nonZero = units.filter((u) => u.value > 0);
    if (nonZero.length) return nonZero;
    // If everything is zero (very first tick), show seconds only
    return [units[units.length - 1]];
  }, [diff, t]);

  useEffect(() => {
    prevDiffRef.current = diff;
  }, [diff]);

  const totals = useMemo(() => {
    const ms = Math.max(0, togetherNow.getTime() - BASE_DATE.getTime());
    const totalSeconds = Math.floor(ms / 1000);
    const totalMinutes = Math.floor(ms / (1000 * 60));
    const totalHours = Math.floor(ms / (1000 * 60 * 60));
    const totalDays = Math.floor(ms / (1000 * 60 * 60 * 24));

    return {
      days: NUMBER_FORMAT.format(totalDays),
      hours: NUMBER_FORMAT.format(totalHours),
      minutes: NUMBER_FORMAT.format(totalMinutes),
      seconds: NUMBER_FORMAT.format(totalSeconds),
    };
  }, [togetherNow]);

  // The browser tab title comes from admin (Site tab). {days} becomes the
  // together-days count, and an optional "away" title shows while the tab is
  // in the background.
  const tabTitle = fillTitle(settings.tabTitle, { days: totals.days }) || DEFAULT_SETTINGS.tabTitle;
  const awayTitle = fillTitle(settings.awayTitle, { days: totals.days });

  useEffect(() => {
    const apply = () => {
      document.title = document.hidden && awayTitle ? awayTitle : tabTitle;
    };
    apply();
    document.addEventListener("visibilitychange", apply);
    return () => document.removeEventListener("visibilitychange", apply);
  }, [tabTitle, awayTitle]);

  useEffect(() => {
    prevTotalsRef.current = totals;
  }, [totals]);

  useEffect(() => {
    // The typing note box only shows with the old hero; the new one puts the
    // notes in Our story. Typing re-renders the page every 55ms, so skip it.
    if (!OLD_HERO || !loveNotes.length) return undefined;

    let cancelled = false;
    let timeoutId;
    const currentNote = loveNotes[noteIndex % loveNotes.length];

    const type = (i) => {
      if (cancelled) return;
      if (i <= currentNote.length) {
        setTypedNote(currentNote.slice(0, i));
        setNotePhase("typing");
        timeoutId = setTimeout(() => type(i + 1), 55);
      } else {
        setNotePhase("done");
        timeoutId = setTimeout(() => erase(currentNote.length), 1800);
      }
    };

    const erase = (i) => {
      if (cancelled) return;
      if (i >= 0) {
        setTypedNote(currentNote.slice(0, i));
        setNotePhase("erasing");
        timeoutId = setTimeout(() => erase(i - 1), 26);
      } else {
        setNotePhase("typing");
        setNoteIndex((prev) => (prev + 1) % loveNotes.length);
      }
    };

    type(1);

    return () => {
      cancelled = true;
      if (timeoutId) clearTimeout(timeoutId);
    };
  }, [loveNotes, noteIndex]);

  const enrichedEvents = useMemo(() => {
    const sorted = [...events].sort(compareEventsByTime);

    const assignSides = (list) => {
      // Pseudo-random per page load; still deterministic during a session
      let seed = randomSeed % 2147483647 || 1;

      const rand = () => {
        seed = (seed * 48271) % 2147483647;
        return seed / 2147483647;
      };

      let lastSide = null;
      let runLength = 0;

      return list.map(() => {
        let side = rand() < 0.5 ? "left" : "right";

        if (side === lastSide) {
          runLength += 1;
          if (runLength >= 4) {
            side = side === "left" ? "right" : "left";
            runLength = 1;
          }
        } else {
          runLength = 1;
        }

        lastSide = side;
        return side;
      });
    };

    const sides = assignSides(sorted);

    return sorted.map((evt, idx) => {
      const d = new Date(evt.time);
      return {
        ...evt,
        side: sides[idx],
        idx,
        monthKey: `${d.getFullYear()}-${d.getMonth()}`,
        monthLabel: d.toLocaleString(locale, {
          month: "long",
          year: "numeric",
        }),
        cardType: monthCardType(d),
        progressKey: progressEventKey(evt),
      };
    });
  }, [events, locale, randomSeed]);

  const timelineItems = useMemo(() => {
    const items = [];
    let lastMonth = null;
    enrichedEvents.forEach((evt, idx) => {
      // Breaks get their own chapter outside the month groups, and the month
      // after a break starts with its own heading again.
      if (isBreak(evt)) {
        items.push({ type: "break", data: evt, idx });
        lastMonth = null;
        return;
      }
      if (evt.monthKey !== lastMonth) {
        const monthProgressKey = `month-${evt.monthKey}`;
        items.push({
          type: "month",
          id: monthProgressKey,
          progressKey: monthProgressKey,
          label: evt.monthLabel,
        });
        lastMonth = evt.monthKey;
      }
      items.push({ type: "event", data: evt, idx });
    });
    if (OLD_HERO || !loveNotes.length) return items;
    // Tuck the love notes in between moments at random (fresh each visit):
    // after every 2 to 4 moments, never before the first or after the last.
    const rand = seededRandom(randomSeed + 7);
    const notes = shuffleWithSeed(loveNotes, randomSeed + 11);
    const withNotes = [];
    let gap = 2 + Math.floor(rand() * 3);
    let noteNo = 0;
    const lastEventAt = items.map((it) => it.type).lastIndexOf("event");
    items.forEach((item, idx) => {
      withNotes.push(item);
      if (item.type !== "event" || idx >= lastEventAt) return;
      gap -= 1;
      if (gap > 0 || noteNo >= notes.length) return;
      const next = items[idx + 1];
      if (next?.type === "break") return;
      withNotes.push({
        type: "note",
        id: `note-${noteNo}`,
        text: notes[noteNo],
        tilt: Math.round((rand() * 6 - 3) * 10) / 10,
        side: ["left", "center", "right"][Math.floor(rand() * 3)],
      });
      noteNo += 1;
      gap = 2 + Math.floor(rand() * 3);
    });
    return withNotes;
  }, [enrichedEvents, loveNotes, randomSeed]);
  useStampOnView(".timeline-month", [timelineItems]);
  useStorySnap([timelineItems]);

  const storyProgressItems = useMemo(() => {
    const items = [];
    let lastYear = null;
    let lastMonth = null;

    enrichedEvents.forEach((event) => {
      const date = new Date(event.time);
      const year = date.getFullYear();
      const monthKey = `${year}-${date.getMonth()}`;

      if (year !== lastYear) {
        items.push({
          key: `year-${year}`,
          targetKey: event.progressKey,
          type: "year",
          label: String(year),
        });
        lastYear = year;
      }

      if (monthKey !== lastMonth) {
        items.push({
          key: event.progressKey,
          targetKey: event.progressKey,
          type: "month",
          label: date.toLocaleString(locale, { month: "short" }),
          title: `${date.toLocaleString(locale, {
            month: "long",
            year: "numeric",
          })}: ${event.name}`,
        });
        lastMonth = monthKey;
        return;
      }

      items.push({
        key: event.progressKey,
        targetKey: event.progressKey,
        type: "event",
        label: event.name,
      });
    });

    return items;
  }, [enrichedEvents, locale]);

  const photoWallItems = useMemo(
    () =>
      enrichedEvents.flatMap((event) =>
        (event.pictures || []).map((src, photoIndex) => ({
          id: `${event.id || event.time}-${photoIndex}-${src.slice(0, 24)}`,
          src,
          eventName: event.name,
          eventTime: event.time,
          photoIndex,
        })),
      ),
    [enrichedEvents],
  );

  const introPhotos = useMemo(() => {
    const rand = seededRandom(introSeed);
    return [...photoWallItems]
      .map((photo) => ({ photo, order: rand() }))
      .sort((a, b) => a.order - b.order)
      .slice(0, 9)
      .map(({ photo }) => photo);
  }, [introSeed, photoWallItems]);

  const memoryMatches = useMemo(() => {
    const month = now.getMonth();
    const day = now.getDate();
    const year = now.getFullYear();
    return enrichedEvents
      .map((event) => ({ event, date: new Date(event.time) }))
      .filter(
        ({ date }) => date.getFullYear() < year && date.getMonth() === month,
      )
      .sort((a, b) => {
        const aExact = a.date.getDate() === day ? 0 : 1;
        const bExact = b.date.getDate() === day ? 0 : 1;
        return (
          aExact - bExact ||
          Math.abs(a.date.getDate() - day) - Math.abs(b.date.getDate() - day)
        );
      })
      .map((match) => {
        const exactDay = match.date.getDate() === day;
        return {
          ...match,
          exactDay,
          label: exactDay ? t.onThisDayHeading : t.thisMonthHeading,
        };
      });
  }, [enrichedEvents, now, t]);

  useEffect(() => {
    const node = storyRef.current;
    if (!node || typeof IntersectionObserver === "undefined") {
      setStoryProgressVisible(false);
      return undefined;
    }

    const observer = new IntersectionObserver(
      ([entry]) => setStoryProgressVisible(entry.isIntersecting),
      { threshold: 0.04 },
    );

    observer.observe(node);
    return () => observer.disconnect();
  }, [storyProgressItems.length]);

  useEffect(() => {
    if (!storyProgressVisible || !storyProgressItems.length) {
      return undefined;
    }

    const updateActiveProgress = () => {
      const checkpoint = window.innerHeight * 0.42;
      let active = storyProgressItems[0].key;

      storyProgressItems.forEach((item) => {
        const target = document.querySelector(
          `[data-progress-key="${cssEscape(item.targetKey)}"]`,
        );
        if (!target) return;

        const rect = target.getBoundingClientRect();
        if (rect.top <= checkpoint) {
          active = item.key;
        }
      });

      setActiveProgressKey(active);
    };

    updateActiveProgress();
    window.addEventListener("scroll", updateActiveProgress, { passive: true });
    window.addEventListener("resize", updateActiveProgress);

    return () => {
      window.removeEventListener("scroll", updateActiveProgress);
      window.removeEventListener("resize", updateActiveProgress);
    };
  }, [storyProgressItems, storyProgressVisible]);

  useEffect(() => {
    if (prefersReducedMotion) {
      setLoaderMinimumDone(true);
      return undefined;
    }

    const timeout = window.setTimeout(
      () => setLoaderMinimumDone(true),
      4000,
    );
    return () => window.clearTimeout(timeout);
  }, [prefersReducedMotion]);

  useEffect(() => {
    if (prefersReducedMotion) {
      setLoaderImagesLoaded(true);
      return undefined;
    }

    if (loadingEvents) {
      setLoaderImagesLoaded(false);
      return undefined;
    }

    let cancelled = false;
    // Only wait for what the first screen shows: the background and the
    // intro pile. The rest of the photos load lazily as they scroll in.
    const sources = Array.from(
      new Set([settings.wallpaper || DEFAULT_WALLPAPER, ...introPhotos.map((p) => p.src)]),
    );

    setLoaderImagesLoaded(false);
    Promise.allSettled(sources.map(preloadImage)).then(() => {
      if (!cancelled) setLoaderImagesLoaded(true);
    });

    return () => {
      cancelled = true;
    };
  }, [loadingEvents, introPhotos, prefersReducedMotion, settings.wallpaper]);

  useEffect(() => {
    if (prefersReducedMotion) {
      setLoadingExperienceVisible(false);
      return;
    }

    setLoadingExperienceVisible(!(loaderMinimumDone && loaderImagesLoaded));
  }, [loaderImagesLoaded, loaderMinimumDone, prefersReducedMotion]);

  useEffect(() => {
    if (loadingExperienceVisible) {
      setIntroVisible(false);
      return undefined;
    }
    if (prefersReducedMotion || !introPhotos.length) {
      setIntroVisible(false);
      if (!loadingEvents) setPileDone(true);
      return undefined;
    }

    setIntroVisible(true);
    const timeout = window.setTimeout(() => {
      setIntroVisible(false);
      setPileDone(true);
    }, 2800);
    return () => window.clearTimeout(timeout);
  }, [introPhotos.length, loadingExperienceVisible, loadingEvents, prefersReducedMotion]);

  const reduceMotion = prefersReducedMotion;

  useEffect(() => {
    if (!memoryOpen && !activeWallPhoto) return undefined;

    const onKey = (event) => {
      if (event.key !== "Escape") return;
      setActiveWallPhoto(null);
      setMemoryOpen(false);
    };
    const onPointerDown = (event) => {
      if (!topControlsRef.current?.contains(event.target)) {
        setMemoryOpen(false);
      }
    };

    window.addEventListener("keydown", onKey);
    if (memoryOpen) document.addEventListener("pointerdown", onPointerDown);
    return () => {
      window.removeEventListener("keydown", onKey);
      document.removeEventListener("pointerdown", onPointerDown);
    };
  }, [memoryOpen, activeWallPhoto]);

  const closeMemoryMode = useCallback(() => setMemoryModeOpen(false), []);
  // Stable handlers so the memoized cards don't re-render on every tick.
  const openCardPhoto = useCallback(
    (src, evt) => setActiveWallPhoto({ src, eventName: evt.name, eventTime: evt.time }),
    [],
  );
  const openBreakPhoto = useCallback(
    (src, evt) =>
      setActiveWallPhoto({ src, eventName: evt.name, eventTime: evt.time, fromStory: true }),
    [],
  );

  const scrollToMemoryEvent = (memory) => {
    if (!memory) return;
    scrollToEventTime(memory.event.time);
    setMemoryOpen(false);
  };

  return (
    <main className="app">
      <AnimatePresence>
        {loadingExperienceVisible ? <LoadingExperience /> : null}
      </AnimatePresence>
      <AnimatePresence>
        {introVisible ? (
          <MemoryIntroStack photos={introPhotos} visible={introVisible} />
        ) : null}
      </AnimatePresence>
      <StoryProgressRail
        items={storyProgressItems}
        activeKey={activeProgressKey}
        visible={storyProgressVisible}
        label={t.storyProgress}
        onSelect={(item) => scrollToProgressKey(item.targetKey)}
      />
      <div className="top-controls" ref={topControlsRef}>
        <button
          type="button"
          className="memory-mode-button"
          onClick={() => setMemoryModeOpen(true)}
          disabled={!photoWallItems.length}
        >
          {t.memoryMode}
        </button>
        {memoryMatches.length ? (
          <div className="memory-widget">
            <button
              type="button"
              className="memory-bell"
              onClick={() => setMemoryOpen((open) => !open)}
              aria-label={`${memoryMatches.length} memory reminder${
                memoryMatches.length === 1 ? "" : "s"
              }`}
              aria-expanded={memoryOpen}
              aria-controls="memory-popover"
            >
              <svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
                <path d="M6 8a6 6 0 1 1 12 0c0 7 3 8 3 8H3s3-1 3-8" />
                <path d="M10.3 20a1.94 1.94 0 0 0 3.4 0" />
              </svg>
              <span className="memory-count" aria-hidden="true">
                {memoryMatches.length}
              </span>
            </button>
            {memoryOpen ? (
              <ul className="memory-popover" id="memory-popover">
                {memoryMatches.map((memory) => (
                  <li key={`${memory.event.time}-${memory.event.name}`}>
                    <button
                      type="button"
                      className="memory-preview"
                      onClick={() => scrollToMemoryEvent(memory)}
                    >
                      <span className="memory-preview-badge">
                        {memory.label}
                      </span>
                      <strong>{memory.event.name}</strong>
                      <span className="memory-preview-date">
                        {memory.date.toLocaleDateString(locale, {
                          day: "numeric",
                          month: "short",
                          year: "numeric",
                        })}
                      </span>
                    </button>
                  </li>
                ))}
              </ul>
            ) : null}
          </div>
        ) : null}
      </div>
      {themeLink}
      {OLD_HERO ? <header className="hero-spacer" aria-hidden="true" /> : null}

      {OLD_HERO ? (
        <>
          <ClockSentence
            visibleUnits={visibleUnits}
            prevDiffRef={prevDiffRef}
            sentenceIntro={t.sentenceIntro}
            conjunction={t.conjunction}
          />

          <h2 className="totals-heading">{t.totalsHeading}</h2>
          <Totals totals={totals} prevTotalsRef={prevTotalsRef} labels={t} />
        </>
      ) : (
        <PaperClock
          diff={diff}
          totals={totals}
          sentenceIntro={t.sentenceIntro}
          totalsHeading={t.totalsHeading}
          ready={pileDone}
          reduceMotion={reduceMotion}
        />
      )}

      {OLD_HERO && loveNotes.length ? (
        <section className="note" aria-label="Love note">
          <p
            key={noteIndex}
            className={`note-text ${notePhase}`}
            aria-hidden="true"
          >
            {typedNote}
          </p>
          <span className="visually-hidden">
            {loveNotes[noteIndex % loveNotes.length]}
          </span>
        </section>
      ) : null}

      <section className="timeline" aria-label="Our storyline" ref={storyRef}>
        <h2>{t.timelineHeading}</h2>
        {eventsError ? <p className="timeline-note">{t.errorEvents}</p> : null}
        {loadingEvents ? (
          <p className="timeline-note">{t.loadingEvents}</p>
        ) : null}
        <div className="timeline-list">
          {timelineItems.map((item) => {
            if (item.type === "break") {
              return (
                <BreakChapter
                  key={`break-${item.data.time}-${item.idx}`}
                  event={item.data}
                  locale={locale}
                  onOpenPhoto={openBreakPhoto}
                />
              );
            }
            if (item.type === "note") {
              return (
                <LoveScrap
                  key={item.id}
                  text={item.text}
                  tilt={item.tilt}
                  side={isMobile ? "center" : item.side}
                  reduceMotion={reduceMotion}
                />
              );
            }
            if (item.type === "month") {
              return (
                <div
                  key={item.id}
                  className="timeline-month"
                  data-progress-key={item.progressKey}
                >
                  <span>{item.label}</span>
                </div>
              );
            }
            return (
              <Event
                key={`${item.data.time}-${item.idx}`}
                event={item.data}
                idx={item.idx}
                variants={CARD_VARIANTS}
                reduceMotion={reduceMotion}
                locale={locale}
                copy={t}
                mobileLightMotion={mobileLightMotion}
                onOpenPhoto={openCardPhoto}
              />
            );
          })}
        </div>
      </section>

      {photoWallItems.length ? (
        <PhotoWall
          photos={photoWallItems}
          notes={loveNotes}
          onOpen={(photo) => setActiveWallPhoto(photo)}
        />
      ) : null}

      <AnimatePresence>
        {memoryModeOpen ? (
          <MemoryModeOverlay
            photos={photoWallItems}
            labels={t}
            locale={locale}
            onClose={closeMemoryMode}
            onOpenMoment={(time) => {
              closeMemoryMode();
              window.setTimeout(() => scrollToEventTime(time), 80);
            }}
          />
        ) : null}
        {activeWallPhoto ? (
          <motion.div
            className="photo-modal-backdrop viewer-backdrop"
            role="dialog"
            aria-modal="true"
            aria-label={`${activeWallPhoto.eventName} photo`}
            onClick={() => setActiveWallPhoto(null)}
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.18, ease: "easeOut" }}
          >
            <PhotoViewer
              key={activeWallPhoto.src}
              photo={activeWallPhoto}
              photos={photoWallItems}
              closeLabel={t.closePhoto}
              onClose={() => setActiveWallPhoto(null)}
              onOpenMoment={
                activeWallPhoto.fromStory
                  ? null
                  : (time) => {
                      setActiveWallPhoto(null);
                      window.setTimeout(() => scrollToEventTime(time), 60);
                    }
              }
            />
          </motion.div>
        ) : null}
      </AnimatePresence>
    </main>
  );
}

const NOW_PATH = "/now";

function themeFor(path) {
  if (path.startsWith("/admin")) return adminCss;
  if (path.startsWith(NOW_PATH)) return currentCss;
  return originalCss;
}

export default function App() {
  const [path, setPath] = useState(() => {
    if (typeof window === "undefined") return "/";
    // Old links to /original now land on the main page, which is the original.
    if (window.location.pathname.startsWith("/original")) {
      window.history.replaceState({}, "", "/");
    }
    return window.location.pathname;
  });

  useEffect(() => {
    const handlePop = () => setPath(window.location.pathname);
    window.addEventListener("popstate", handlePop);
    return () => window.removeEventListener("popstate", handlePop);
  }, []);

  const isNow = path.startsWith(NOW_PATH);

  // Only one stylesheet is ever mounted, so the themes never cascade into
  // each other.
  useLayoutEffect(() => {
    let node = document.getElementById("theme-sheet");
    if (!node) {
      node = document.createElement("style");
      node.id = "theme-sheet";
      document.head.appendChild(node);
    }
    node.textContent = themeFor(path);

    // Keep the hidden /now page out of search results.
    let robots = document.querySelector('meta[name="robots"]');
    if (isNow) {
      if (!robots) {
        robots = document.createElement("meta");
        robots.name = "robots";
        document.head.appendChild(robots);
      }
      robots.content = "noindex";
    } else if (robots) {
      robots.remove();
    }
  }, [path, isNow]);

  const navigate = (to) => {
    window.history.pushState({}, "", to);
    setPath(to);
    window.scrollTo({ top: 0 });
  };

  if (path.startsWith("/admin")) return <AdminStudio />;

  // /now is hidden: nothing on the main page links to it, so it's reachable
  // only by its URL. It keeps a way back to the main page. The link lives
  // inside the page so overlays (memory mode, photo viewer) stack above it.
  return (
    <TimelinePage
      themeLink={
        isNow ? (
          <button type="button" className="theme-link" onClick={() => navigate("/")}>
            the original
          </button>
        ) : null
      }
    />
  );
}

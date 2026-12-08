import { useCallback, useEffect, useRef, useState } from "react";
import { AnimatePresence, motion } from "motion/react";

// "Play our story": a scrapbook cover, then the site plays itself one moment
// at a time (each card glides to the middle, pastes in, its effect plays,
// it holds, then on to the next). Month changes get a chapter page that
// turns in and out. At the end a closing page hands the site back.

const SPEEDS = [
  { id: "slow", label: "0.75×", factor: 1.4 },
  { id: "normal", label: "1×", factor: 1 },
  { id: "fast", label: "1.5×", factor: 0.65 },
];

const HOLD_MS = 4200; // a plain card
const HOLD_FX_MS = 6400; // a card with a holiday, rain or bloom effect
const HOLD_BREAK_MS = 9000; // the break chapter rips, then mends
const CHAPTER_MS = 1900; // a chapter page stays up this long
const GLIDE_MS = 1100;

const FX_CLASSES = ["has-activity", "mood-sad", "mood-missing", "mood-bittersweet", "mood-conflict", "mood-makeup"];

// A soft page flip, made on the fly so there's no sound file to load:
// a short burst of filtered noise that sweeps down, like paper turning.
let audioCtx = null;
export function playPageFlip(volume = 0.5) {
  try {
    const Ctx = window.AudioContext || window.webkitAudioContext;
    if (!Ctx) return;
    audioCtx = audioCtx || new Ctx();
    const ctx = audioCtx;
    if (ctx.state === "suspended") ctx.resume();
    const length = Math.floor(ctx.sampleRate * 0.42);
    const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < length; i += 1) {
      const t = i / length;
      // Two swells: the page lifting, then landing.
      const env = Math.sin(Math.PI * Math.min(1, t * 1.6)) * (1 - t) + (t > 0.72 ? (1 - t) * 1.8 : 0);
      data[i] = (Math.random() * 2 - 1) * env;
    }
    const src = ctx.createBufferSource();
    src.buffer = buffer;
    const filter = ctx.createBiquadFilter();
    filter.type = "bandpass";
    filter.Q.value = 0.8;
    filter.frequency.setValueAtTime(3800, ctx.currentTime);
    filter.frequency.exponentialRampToValueAtTime(900, ctx.currentTime + 0.4);
    const gain = ctx.createGain();
    gain.gain.value = volume;
    src.connect(filter).connect(gain).connect(ctx.destination);
    src.start();
  } catch {
    // Sound is a nice extra; never let it break the page.
  }
}

const easeInOut = (t) => (t < 0.5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2);

// Scrolls the window with our own easing and length, so the glide between
// moments always feels the same. Returns a cancel function.
function glideTo(top, duration, onDone) {
  const start = window.scrollY;
  const max = document.documentElement.scrollHeight - window.innerHeight;
  const target = Math.max(0, Math.min(max, top));
  const dist = target - start;
  if (Math.abs(dist) < 2 || duration <= 0) {
    window.scrollTo(0, target);
    onDone?.();
    return () => {};
  }
  let raf = 0;
  const t0 = performance.now();
  const step = (now) => {
    const p = Math.min(1, (now - t0) / duration);
    window.scrollTo(0, start + dist * easeInOut(p));
    if (p < 1) raf = requestAnimationFrame(step);
    else onDone?.();
  };
  raf = requestAnimationFrame(step);
  return () => cancelAnimationFrame(raf);
}

function absTop(node) {
  return node.getBoundingClientRect().top + window.scrollY;
}

// Reads the timeline as it is on the page, so story mode stays in step with
// whatever the timeline renders (months, breaks, or later chapters).
function collectSteps() {
  const nodes = document.querySelectorAll(
    ".timeline-list .timeline-month, .timeline-list .timeline-card, .timeline-list .break-chapter",
  );
  const steps = [];
  nodes.forEach((node) => {
    if (node.classList.contains("timeline-month")) {
      steps.push({ kind: "chapter", node, label: node.textContent.trim() });
    } else if (node.classList.contains("break-chapter")) {
      steps.push({ kind: "break", node, label: "Khoảng lặng" });
    } else {
      const fx = FX_CLASSES.some((c) => node.classList.contains(c));
      const name = node.querySelector(".event-name")?.textContent?.trim() || "";
      steps.push({ kind: "moment", node, fx, label: name });
    }
  });
  return steps;
}

// ---------------------------------------------------------------- cover --

export function StoryCover({ names, days, onPlay, onExplore }) {
  const [opening, setOpening] = useState(false);

  const open = () => {
    if (opening) return;
    playPageFlip(0.6);
    setOpening(true);
    window.setTimeout(onPlay, 950);
  };

  return (
    <motion.div
      className={`story-cover-stage ${opening ? "is-opening" : ""}`}
      role="dialog"
      aria-modal="true"
      aria-label="Our story"
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={{ duration: 0.35 }}
    >
      <div className="story-book">
        <div className="story-book-inside" aria-hidden="true">
          <p>Ngày đầu tiên…</p>
        </div>
        <motion.div
          className="story-cover"
          initial={{ rotateY: 0, y: 24, opacity: 0 }}
          animate={opening ? { rotateY: -112, y: 0, opacity: 1 } : { rotateY: 0, y: 0, opacity: 1 }}
          transition={
            opening
              ? { duration: 0.95, ease: [0.55, 0.05, 0.3, 1] }
              : { duration: 0.7, ease: [0.2, 0.9, 0.3, 1.05] }
          }
        >
          <span className="story-cover-spine" aria-hidden="true" />
          <span className="story-cover-tape tape-a" aria-hidden="true" />
          <span className="story-cover-tape tape-b" aria-hidden="true" />
          <span className="story-cover-stamp" aria-hidden="true">
            since
            <br />
            2025
          </span>
          <div className="story-cover-plate">
            <p className="story-cover-kicker">sổ tay của</p>
            <h1 className="story-cover-names">{names}</h1>
            <p className="story-cover-title">Chuyện của chúng mình</p>
          </div>
          <p className="story-cover-count">
            <strong>{days}</strong> ngày bên nhau
          </p>
          <button type="button" className="story-open-button" onClick={open} autoFocus>
            <span className="story-open-vi">Mở sách</span>
            <span className="story-open-en">Play our story</span>
          </button>
          <button type="button" className="story-explore-link" onClick={onExplore}>
            Tự xem · Explore on my own
          </button>
        </motion.div>
      </div>
    </motion.div>
  );
}

// --------------------------------------------------------------- player --

function Cassette({ playing }) {
  return (
    <span className={`cassette ${playing ? "is-rolling" : ""}`} aria-hidden="true">
      <span className="cassette-label" />
      <span className="cassette-window">
        <span className="cassette-reel" />
        <span className="cassette-reel" />
      </span>
    </span>
  );
}

export function StoryPlayer({ onFinish, onExit, days }) {
  const [steps, setSteps] = useState([]);
  const [index, setIndex] = useState(-1);
  const [playing, setPlaying] = useState(true);
  const [speedIdx, setSpeedIdx] = useState(1);
  const [chapter, setChapter] = useState(null);
  const [ended, setEnded] = useState(false);
  const [hint, setHint] = useState(true);
  const [nonce, setNonce] = useState(0);
  const timerRef = useRef({ id: 0, due: 0, left: 0, fn: null });
  const cancelGlideRef = useRef(() => {});
  const playingRef = useRef(true);
  const speed = SPEEDS[speedIdx].factor;

  // Lock free scrolling while the story plays; we drive the page ourselves.
  useEffect(() => {
    const root = document.documentElement;
    root.classList.add("is-story-playing");
    setSteps(collectSteps());
    const hintTimer = window.setTimeout(() => setHint(false), 3200);
    return () => {
      root.classList.remove("is-story-playing");
      cancelGlideRef.current();
      window.clearTimeout(timerRef.current.id);
      window.clearTimeout(hintTimer);
    };
  }, []);

  // A pausable timer: pausing keeps what's left of the hold.
  const schedule = useCallback((fn, ms) => {
    const t = timerRef.current;
    window.clearTimeout(t.id);
    const run = () => {
      t.fn = null;
      fn();
    };
    t.fn = run;
    t.left = ms;
    t.due = performance.now() + ms;
    if (playingRef.current) t.id = window.setTimeout(run, ms);
  }, []);

  const firstPlayRef = useRef(true);
  useEffect(() => {
    if (firstPlayRef.current) {
      firstPlayRef.current = false;
      return;
    }
    playingRef.current = playing;
    const t = timerRef.current;
    if (!playing) cancelGlideRef.current();
    if (!t.fn) {
      // Paused mid-glide: start this step again when play resumes.
      if (playing) setNonce((n) => n + 1);
      return;
    }
    if (playing) {
      t.due = performance.now() + t.left;
      t.id = window.setTimeout(t.fn, t.left);
    } else {
      window.clearTimeout(t.id);
      t.left = Math.max(0, t.due - performance.now());
    }
  }, [playing]);

  const goTo = useCallback((next) => {
    setChapter(null);
    setEnded(false);
    setIndex(next);
  }, []);

  // Each step: glide there, play, hold, move on.
  useEffect(() => {
    if (!steps.length) return undefined;
    const t = timerRef.current;
    const cleanup = () => {
      cancelGlideRef.current();
      window.clearTimeout(t.id);
      t.fn = null;
    };
    if (index < 0) {
      // Open on the timeline heading for a breath, then begin.
      const heading = document.querySelector(".timeline h2");
      cancelGlideRef.current = glideTo(heading ? absTop(heading) - 90 : 0, 900, () => {
        schedule(() => setIndex(0), 900);
      });
      return cleanup;
    }
    if (index >= steps.length) {
      setEnded(true);
      return cleanup;
    }
    const step = steps[index];
    const vh = window.innerHeight;
    const rect = step.node.getBoundingClientRect();
    const top = absTop(step.node);
    const advance = () => setIndex((i) => i + 1);

    if (step.kind === "chapter") {
      // The chapter page turns in over the page, we slide under it to the
      // stamped month label, and it turns away.
      playPageFlip(0.35);
      setChapter(step.label);
      cancelGlideRef.current = glideTo(top - vh * 0.22, 700);
      schedule(() => {
        setChapter(null);
        schedule(advance, 650 * speed);
      }, CHAPTER_MS * speed);
      return cleanup;
    }

    const tall = rect.height > vh * 0.82;
    const centerTop = top - (vh - rect.height) / 2;
    if (step.kind === "break" || tall) {
      // Too tall to fit: land on its top, then drift slowly down through it.
      const hold = (step.kind === "break" ? HOLD_BREAK_MS : HOLD_FX_MS) * speed;
      cancelGlideRef.current = glideTo(top - vh * 0.12, GLIDE_MS, () => {
        const endTop = top + rect.height - vh * 0.82;
        const drift = Math.max(600, hold - 1400);
        cancelGlideRef.current = glideTo(endTop, drift, () => schedule(advance, 1400 * speed));
      });
      return cleanup;
    }

    cancelGlideRef.current = glideTo(centerTop, GLIDE_MS, () => {
      schedule(advance, (step.fx ? HOLD_FX_MS : HOLD_MS) * speed);
    });
    return cleanup;
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [index, steps, schedule, nonce]);

  const next = useCallback(() => {
    if (index >= steps.length) return;
    cancelGlideRef.current();
    goTo(Math.min(steps.length, index + 1));
  }, [goTo, index, steps.length]);
  const back = useCallback(() => {
    cancelGlideRef.current();
    // Skip back over chapter pages so "back" always lands on a moment.
    let i = Math.max(0, index - 1);
    while (i > 0 && steps[i]?.kind === "chapter") i -= 1;
    goTo(i);
  }, [goTo, index, steps]);
  const togglePlay = useCallback(() => setPlaying((p) => !p), []);

  // Tap pauses, swipe or wheel moves one moment, keys too.
  useEffect(() => {
    let startY = 0;
    let startT = 0;
    let wheelLock = 0;
    const onKey = (e) => {
      if (e.key === "Escape") onExit();
      else if (e.key === " ") {
        e.preventDefault();
        togglePlay();
      } else if (e.key === "ArrowDown" || e.key === "ArrowRight") next();
      else if (e.key === "ArrowUp" || e.key === "ArrowLeft") back();
    };
    const onWheel = (e) => {
      e.preventDefault();
      const now = performance.now();
      if (now < wheelLock || Math.abs(e.deltaY) < 12) return;
      wheelLock = now + 900;
      if (e.deltaY > 0) next();
      else back();
    };
    const onTouchStart = (e) => {
      if (e.target.closest(".story-deck, .story-end")) return;
      startY = e.touches[0].clientY;
      startT = performance.now();
    };
    const onTouchMove = (e) => {
      if (!e.target.closest(".story-deck, .story-end")) e.preventDefault();
    };
    const onTouchEnd = (e) => {
      if (e.target.closest(".story-deck, .story-end")) return;
      const dy = e.changedTouches[0].clientY - startY;
      if (Math.abs(dy) > 40) {
        if (dy < 0) next();
        else back();
      } else if (performance.now() - startT < 400) togglePlay();
    };
    const onClick = (e) => {
      if (e.pointerType === "touch") return;
      if (e.target.closest(".story-deck, .story-end, button, a")) return;
      togglePlay();
    };
    window.addEventListener("keydown", onKey);
    window.addEventListener("wheel", onWheel, { passive: false });
    window.addEventListener("touchstart", onTouchStart, { passive: true });
    window.addEventListener("touchmove", onTouchMove, { passive: false });
    window.addEventListener("touchend", onTouchEnd);
    window.addEventListener("click", onClick, true);
    return () => {
      window.removeEventListener("keydown", onKey);
      window.removeEventListener("wheel", onWheel);
      window.removeEventListener("touchstart", onTouchStart);
      window.removeEventListener("touchmove", onTouchMove);
      window.removeEventListener("touchend", onTouchEnd);
      window.removeEventListener("click", onClick, true);
    };
  }, [back, next, togglePlay, onExit]);

  const moments = steps.filter((s) => s.kind !== "chapter");
  const current = steps[Math.min(index, steps.length - 1)];
  const momentNo = steps.slice(0, index + 1).filter((s) => s.kind !== "chapter").length;
  // The chapter the current step sits in, for the tape label.
  let chapterLabel = "";
  for (let i = Math.min(index, steps.length - 1); i >= 0; i -= 1) {
    if (steps[i]?.kind === "chapter") {
      chapterLabel = steps[i].label;
      break;
    }
  }
  const progress = moments.length ? momentNo / moments.length : 0;

  return (
    <>
      <AnimatePresence>
        {chapter ? (
          <motion.div
            key={chapter}
            className="story-chapter-page"
            aria-live="polite"
            initial={{ rotateY: 88, opacity: 0.4 }}
            animate={{ rotateY: 0, opacity: 1 }}
            exit={{ rotateY: -88, opacity: 0.3 }}
            transition={{ duration: 0.62, ease: [0.45, 0.05, 0.25, 1] }}
          >
            <span className="story-chapter-tape" aria-hidden="true" />
            <p className="story-chapter-kicker">chương mới</p>
            <h2 className="story-chapter-title">{chapter}</h2>
            <span className="story-chapter-rule" aria-hidden="true" />
          </motion.div>
        ) : null}
      </AnimatePresence>

      {!playing && !ended ? (
        <div className="story-paused-badge" aria-hidden="true">
          tạm dừng · chạm để tiếp
        </div>
      ) : null}
      {hint && !ended ? (
        <div className="story-hint" aria-hidden="true">
          chạm để dừng · vuốt để chuyển
        </div>
      ) : null}

      <AnimatePresence>
        {ended ? (
          <motion.div
            className="story-end"
            role="dialog"
            aria-label="The end"
            initial={{ rotateY: 80, opacity: 0 }}
            animate={{ rotateY: 0, opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.7, ease: [0.45, 0.05, 0.25, 1] }}
          >
            <span className="story-chapter-tape" aria-hidden="true" />
            <p className="story-end-dots">…và vẫn đang đếm</p>
            <p className="story-end-en">…and still counting</p>
            <p className="story-end-count">
              <strong>{days}</strong> ngày và tiếp tục
            </p>
            <div className="story-end-actions">
              <button type="button" className="story-open-button small" onClick={onFinish}>
                <span className="story-open-vi">Tự do khám phá</span>
                <span className="story-open-en">Explore freely</span>
              </button>
              <button type="button" className="story-explore-link" onClick={() => goTo(0)}>
                Xem lại từ đầu · Replay
              </button>
            </div>
          </motion.div>
        ) : null}
      </AnimatePresence>

      {!ended ? (
        <motion.div
          className="story-deck"
          initial={{ y: 90, opacity: 0 }}
          animate={{ y: 0, opacity: 1 }}
          transition={{ delay: 0.3, type: "spring", damping: 18 }}
        >
          <Cassette playing={playing && !chapter} />
          <div className="story-deck-tape">
            <p className="story-deck-label">
              <span>{chapterLabel || "Chuyện của chúng mình"}</span>
              <span className="story-deck-count">
                {Math.max(1, momentNo)}/{moments.length || "…"}
              </span>
            </p>
            <span className="story-deck-progress" aria-hidden="true">
              <span style={{ transform: `scaleX(${progress})` }} />
            </span>
            <span className="visually-hidden" aria-live="polite">
              {current?.label}
            </span>
          </div>
          <div className="story-deck-buttons">
            <button type="button" onClick={back} aria-label="Previous moment">
              <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 5v14M19 5 9 12l10 7z" /></svg>
            </button>
            <button type="button" className="is-main" onClick={togglePlay} aria-label={playing ? "Pause" : "Play"}>
              {playing ? (
                <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M8 5v14M16 5v14" /></svg>
              ) : (
                <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7 4.5v15l12.5-7.5z" /></svg>
              )}
            </button>
            <button type="button" onClick={next} aria-label="Next moment">
              <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M18 5v14M5 5l10 7-10 7z" /></svg>
            </button>
            <button
              type="button"
              className="story-speed"
              onClick={() => setSpeedIdx((i) => (i + 1) % SPEEDS.length)}
              aria-label="Speed"
            >
              {SPEEDS[speedIdx].label}
            </button>
          </div>
          <button type="button" className="story-skip" onClick={onExit}>
            Bỏ qua <span className="story-skip-en">· Skip to explore</span>
          </button>
        </motion.div>
      ) : null}
    </>
  );
}

// ------------------------------------------------------------- snapping --

// While Our story fills the screen, scrolling snaps so each swipe lands on
// one card and its paste-in and effect play in full. Above and below the
// timeline, scrolling stays free.
export function useStorySnap(enabled, deps) {
  useEffect(() => {
    const root = document.documentElement;
    const timeline = document.querySelector(".timeline");
    if (!enabled || !timeline || typeof IntersectionObserver === "undefined") {
      root.classList.remove("snap-story");
      return undefined;
    }
    const observer = new IntersectionObserver(
      ([entry]) => root.classList.toggle("snap-story", entry.isIntersecting),
      // On when the timeline covers the middle band of the screen.
      { rootMargin: "-45% 0px -45% 0px" },
    );
    observer.observe(timeline);
    return () => {
      observer.disconnect();
      root.classList.remove("snap-story");
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [enabled, ...deps]);
}

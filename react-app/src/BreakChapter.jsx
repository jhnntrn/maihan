import { memo, useEffect, useRef, useState } from "react";
import { useInView, useReducedMotion } from "motion/react";
import { formatPeriodLength, periodDays, periodRange } from "./eventModel";
import { playHolidayFx } from "./fx/holidayFx";
import { PaperFlowers, TearDrops } from "./fx/PaperFx";

const DAY_FORMAT = { year: "numeric", month: "long", day: "numeric" };

// The jagged line the page tears along, as [x%, y%] points left to right.
const SEAM = [
  [-5, 44], [6, 47], [12, 43.5], [19, 48], [26, 45], [33, 50], [40, 46.5],
  [47, 52], [54, 48.5], [61, 53], [68, 49], [75, 54.5], [82, 50.5],
  [89, 55], [96, 51.5], [105, 55],
];
const seamPoints = (points) => points.map(([x, y]) => `${x}% ${y}%`).join(", ");
const TOP_PIECE = `polygon(-5% -10%, 105% -10%, ${seamPoints([...SEAM].reverse())})`;
const BOTTOM_PIECE = `polygon(${seamPoints(SEAM)}, 105% 110%, -5% 110%)`;
const seamY = (x) => {
  const i = SEAM.findIndex(([px]) => px >= x);
  const [x0, y0] = SEAM[Math.max(0, i - 1)];
  const [x1, y1] = SEAM[i];
  return y0 + ((y1 - y0) * (x - x0)) / (x1 - x0 || 1);
};
const MEND_TAPES = [18, 50, 80].map((x, i) => ({ x, y: seamY(x), r: [-8, 4, -5][i] }));
const FLOWER_SPOTS = [
  { x: "-3%", y: "6%", s: 1.1 },
  { x: "97%", y: "12%", s: 0.9 },
  { x: "94%", y: "86%", s: 1.2 },
  { x: "-1%", y: "90%", s: 0.85 },
  { x: "46%", y: "99%", s: 0.75 },
];

// A break sits outside the month groups: the timeline line breaks into a gap
// sized to how long it lasted, with a diary page pinned in the middle.
// Scrolling onto the page brings rain and tears and the page rips; scrolling
// on to "Together again" tapes it back up and flowers bloom. Both replay
// every time they come back into view.
function BreakChapter({ event, locale = "en-US", onOpenPhoto }) {
  const reduceMotion = useReducedMotion();
  const pageRef = useRef(null);
  const endRef = useRef(null);
  // Rips only once the page is in the middle of the screen (where it locks).
  const pageInView = useInView(pageRef, { margin: "-35% 0px -35% 0px" });
  const pageVisible = useInView(pageRef, { amount: 0.2 });
  const pageVisibleRef = useRef(false);
  pageVisibleRef.current = pageVisible;
  const endInView = useInView(endRef, { amount: 1, margin: "0px 0px -18% 0px" });
  const [phase, setPhase] = useState("whole"); // whole | crying | torn | mended
  const pageInViewRef = useRef(false);
  const endInViewRef = useRef(false);
  const phaseRef = useRef("whole");
  const timers = useRef([]);
  const go = (next) => {
    phaseRef.current = next;
    setPhase(next);
  };
  const later = (ms, fn) => timers.current.push(window.setTimeout(fn, ms));
  const mend = (delay) =>
    later(delay, () => {
      go("mended");
      playHolidayFx("bloom", "calm", () => endInViewRef.current);
    });

  // Onto the page: rain and tears, then it rips. If "Together again" is
  // already on screen by then, it gets mended right after.
  useEffect(() => {
    pageInViewRef.current = pageInView;
    if (reduceMotion || !pageInView || phaseRef.current !== "whole") return;
    go("crying");
    later(200, () => playHolidayFx("rain", "low", () => pageInViewRef.current));
    later(2900, () => {
      go("torn");
      if (endInViewRef.current) mend(1300);
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pageInView, reduceMotion]);

  // "Together again" on screen: tape the page back up and let flowers bloom.
  useEffect(() => {
    endInViewRef.current = endInView;
    if (reduceMotion || !endInView) return;
    if (phaseRef.current === "torn") mend(450);
    else if (phaseRef.current === "whole" && !pageVisibleRef.current) {
      // scrolled straight here: a quick rip, then the mend
      go("torn");
      mend(900);
    }
    // "whole" with the page still on screen: wait until the page reaches the
    // middle; it rips there and mends itself after.
    // "crying": the rip is coming and will mend itself.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [endInView, reduceMotion]);

  useEffect(() => () => timers.current.forEach(window.clearTimeout), []);

  // Scrolled well away (neither part on screen): reset so it can replay.
  useEffect(() => {
    if (pageVisible || endInView) return;
    timers.current.forEach(window.clearTimeout);
    timers.current = [];
    go("whole");
  }, [pageVisible, endInView]);

  const { start, end } = periodRange(event);
  const lastDay = new Date(start);
  lastDay.setDate(lastDay.getDate() - 1);
  const format = (date) => date.toLocaleDateString(locale, DAY_FORMAT);
  const lastInclusive = new Date(end);
  lastInclusive.setDate(lastInclusive.getDate() - 1);
  const days = periodDays(event);
  const gap = Math.min(220, Math.max(48, Math.round(days * 1.4)));
  const pictures = (event.pictures || []).slice(0, 3);

  const crying = phase !== "whole";
  const pageBody = (interactive) => (
    <article className="break-page">
      <span className="break-tape break-tape-left" aria-hidden="true" />
      <span className="break-tape break-tape-right" aria-hidden="true" />
      <div className="break-page-words">
        <p className="break-page-date">
          {format(start)} – {format(lastInclusive)} ·{" "}
          {formatPeriodLength(event)} apart
        </p>
        <h3 className="break-page-title">{event.name}</h3>
        {event.description ? (
          <p className="break-page-text">{event.description}</p>
        ) : null}
        <TearDrops active={crying} count={5} />
      </div>
      {pictures.length ? (
        <div className="break-page-photos">
          {pictures.map((src, index) => (
            <button
              key={`${index}-${src.slice(-24)}`}
              type="button"
              tabIndex={interactive ? undefined : -1}
              onClick={interactive ? () => onOpenPhoto?.(src, event) : undefined}
              aria-label={`${event.name} photo ${index + 1}`}
            >
              <img src={src} alt="" loading="lazy" />
            </button>
          ))}
        </div>
      ) : null}
    </article>
  );

  return (
    <section
      className="break-chapter"
      data-event-id={event.time}
      data-progress-key={event.progressKey}
      aria-label={`A break: ${format(start)} to ${format(lastInclusive)}`}
      style={{ "--break-gap": `${gap}px` }}
    >
      <span className="break-marker">
        {format(lastDay)}
      </span>
      <div className="break-gap" aria-hidden="true" />
      <div
        className={`break-page-wrap phase-${phase}`}
        ref={pageRef}
        style={{ "--top-piece": TOP_PIECE, "--bottom-piece": BOTTOM_PIECE }}
      >
        {/* The page is drawn twice and each copy clipped to one side of the
            seam, so it can rip apart and be taped back together. */}
        <div className="break-piece break-piece-top">
          <div className="break-piece-clip">{pageBody(true)}</div>
        </div>
        <div className="break-piece break-piece-bottom" aria-hidden="true" inert>
          <div className="break-piece-clip">{pageBody(false)}</div>
        </div>
        {MEND_TAPES.map((tape, i) => (
          <span
            key={i}
            className="mend-tape"
            aria-hidden="true"
            style={{ left: `${tape.x}%`, top: `${tape.y}%`, "--mr": `${tape.r}deg`, "--md": `${0.15 + i * 0.22}s` }}
          />
        ))}
        <PaperFlowers active={phase === "mended"} spots={FLOWER_SPOTS} />
      </div>
      <div className="break-gap" aria-hidden="true" />
      <span className="break-dot" aria-hidden="true" />
      <span className="break-marker break-marker-end" ref={endRef}>
        <strong>Together again</strong>
        <span>{format(end)}</span>
      </span>
    </section>
  );
}

export default memo(BreakChapter);

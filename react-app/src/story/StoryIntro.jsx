import { useEffect, useMemo, useRef, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import { playPageFlip } from "./StoryMode";

// A narrated intro after the photo pile: short lines appear one at a time
// ("Hi, / we are Tri Tran and Han Tran / and here's our story…"), with the
// live together counter, then it leads into Play our story.
//
// Three looks share the same script:
//   letter: handwritten on one taped notebook page, line by line
//   titles: big film-title lines over the photos, one at a time
//   notes:  each line on its own scrap of paper, pasted down one by one

function buildScript({ names, sentenceIntro, together, days }) {
  return [
    { id: "hi", text: "Hi," },
    { id: "we", text: "we are", names },
    { id: "story", text: "and this is our story." },
    { id: "since", text: sentenceIntro.trim().replace(/^We/, "we") },
    { id: "clock", clock: true, text: together },
    { id: "days", text: `that's ${days} days of us, and still counting.` },
    { id: "pages", text: "Every page here is a moment we didn't want to forget." },
  ];
}

// How long each line takes before the next one starts.
function lineMs(line) {
  if (line.clock) return 2200;
  if (line.names) return 2600;
  return 700 + (line.text?.length || 0) * 42;
}

function useLineByLine(script, paused) {
  const [shown, setShown] = useState(0);
  useEffect(() => {
    if (paused || shown >= script.length) return undefined;
    const delay = shown === 0 ? 500 : lineMs(script[shown - 1]);
    const id = window.setTimeout(() => setShown((n) => n + 1), delay);
    return () => window.clearTimeout(id);
  }, [shown, script, paused]);
  return [shown, setShown];
}

function Names({ names }) {
  const [a, b] = names;
  return (
    <span className="intro-names">
      <span>{a}</span> <span className="intro-amp">and</span> <span>{b}</span>
    </span>
  );
}

function Actions({ onPlay, onExplore, show }) {
  return (
    <AnimatePresence>
      {show ? (
        <motion.div
          className="intro-actions"
          initial={{ opacity: 0, y: 14 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.5, delay: 0.5 }}
        >
          <button
            type="button"
            className="story-open-button"
            onClick={() => {
              playPageFlip(0.55);
              onPlay();
            }}
          >
            <span className="story-open-vi">Bắt đầu nào</span>
            <span className="story-open-en">Play our story</span>
          </button>
          <button type="button" className="story-explore-link" onClick={onExplore}>
            Tự xem · Explore on my own
          </button>
        </motion.div>
      ) : null}
    </AnimatePresence>
  );
}

// ---------------------------------------------------------------- letter --

function LetterIntro({ script, shown, done, onPlay, onExplore }) {
  return (
    <div className="intro-letter">
      <span className="intro-letter-tape" aria-hidden="true" />
      <div className="intro-letter-lines">
        {script.slice(0, shown).map((line) => (
          <p
            key={line.id}
            className={`intro-line ink-in ${line.clock ? "is-clock" : ""} ${line.names ? "has-names" : ""}`}
            style={{ "--ink-ms": `${Math.min(2200, lineMs(line) - 150)}ms` }}
          >
            {line.text}
            {line.names ? (
              <>
                {" "}
                <Names names={line.names} />
              </>
            ) : null}
          </p>
        ))}
      </div>
      {done ? (
        <motion.p
          className="intro-letter-sign"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ delay: 0.2 }}
        >
          — Tri &amp; Han ♡
        </motion.p>
      ) : null}
      <Actions show={done} onPlay={onPlay} onExplore={onExplore} />
    </div>
  );
}

// ---------------------------------------------------------------- titles --

function Words({ text }) {
  return text.split(" ").map((word, i) => (
    <motion.span
      key={`${word}-${i}`}
      className="intro-word"
      initial={{ opacity: 0, filter: "blur(8px)", y: 10 }}
      animate={{ opacity: 1, filter: "blur(0px)", y: 0 }}
      transition={{ duration: 0.55, delay: 0.12 * i, ease: "easeOut" }}
    >
      {word}{" "}
    </motion.span>
  ));
}

function TitlesIntro({ script, shown, done, photos, onPlay, onExplore }) {
  // Lines come up as film titles. "Hi," and the names share a screen, the
  // counter gets its own, and the final screen keeps the last two lines.
  const screens = [["hi", "we"], ["story"], ["since", "clock"], ["days"], ["pages"]];
  const lastId = script[Math.max(0, shown - 1)]?.id;
  const screenIdx = Math.max(0, screens.findIndex((ids) => ids.includes(lastId)));
  const ids = screens[screenIdx];
  const visible = script.slice(0, shown).filter((l) => ids.includes(l.id));

  return (
    <div className="intro-titles">
      <div className="intro-titles-photos" aria-hidden="true">
        {photos.slice(0, 6).map((p, i) => (
          <img key={p.src} src={p.src} alt="" style={{ "--i": i }} />
        ))}
      </div>
      <AnimatePresence mode="wait">
        <motion.div
          key={done ? "end" : screenIdx}
          className="intro-titles-screen"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0, y: -18, filter: "blur(6px)" }}
          transition={{ duration: 0.5 }}
        >
          {done ? (
            <>
              <p className="intro-title-line small">{script.find((l) => l.id === "since").text}</p>
              <p className="intro-title-line is-clock">{script.find((l) => l.clock).text}</p>
              <p className="intro-title-line small">and still counting.</p>
            </>
          ) : (
            visible.map((line) => (
              <p key={line.id} className={`intro-title-line ${line.clock ? "is-clock" : ""}`}>
                {line.names ? (
                  <>
                    <Words text={line.text} />
                    <motion.span
                      initial={{ opacity: 0 }}
                      animate={{ opacity: 1 }}
                      transition={{ delay: 0.4, duration: 0.8 }}
                    >
                      <Names names={line.names} />
                    </motion.span>
                  </>
                ) : line.clock ? (
                  line.text
                ) : (
                  <Words text={line.text} />
                )}
              </p>
            ))
          )}
        </motion.div>
      </AnimatePresence>
      <Actions show={done} onPlay={onPlay} onExplore={onExplore} />
    </div>
  );
}

// ----------------------------------------------------------------- notes --

const SCRAPS = [
  { style: "sticky", r: -4, x: -14 },
  { style: "label", r: 2, x: 10 },
  { style: "torn", r: -1.5, x: -4 },
  { style: "lined", r: 3, x: 12 },
  { style: "ticket", r: -2, x: -8 },
  { style: "sticky pink", r: 2.5, x: 6 },
  { style: "torn", r: -3, x: -10 },
];

function NotesIntro({ script, shown, done, onPlay, onExplore }) {
  return (
    <div className="intro-notes">
      {script.slice(0, shown).map((line, i) => {
        const scrap = SCRAPS[i % SCRAPS.length];
        return (
          <motion.p
            key={line.id}
            className={`intro-scrap scrap-${scrap.style} ${line.clock ? "is-clock" : ""}`}
            style={{ "--sx": `${scrap.x}px` }}
            initial={{ opacity: 0, y: -26, rotate: scrap.r * 3, scale: 1.12 }}
            animate={{ opacity: 1, y: 0, rotate: scrap.r, scale: 1 }}
            transition={{ type: "spring", damping: 12, stiffness: 240, opacity: { duration: 0.15 } }}
          >
            {line.text}
            {line.names ? (
              <>
                {" "}
                <Names names={line.names} />
              </>
            ) : null}
          </motion.p>
        );
      })}
      <Actions show={done} onPlay={onPlay} onExplore={onExplore} />
    </div>
  );
}

// ------------------------------------------------------------------ main --

export default function StoryIntro({
  variant = "letter",
  names = ["Tri Tran", "Han Tran"],
  sentenceIntro,
  together,
  days,
  photos = [],
  onPlay,
  onExplore,
}) {
  // The script is fixed when the intro starts; only the clock line ticks.
  const baseRef = useRef(null);
  if (!baseRef.current) baseRef.current = buildScript({ names, sentenceIntro, together, days });
  const script = useMemo(
    () => baseRef.current.map((l) => (l.clock ? { ...l, text: together } : l)),
    [together],
  );
  const [shown, setShown] = useLineByLine(baseRef.current, false);
  const done = shown >= script.length;

  // Tap anywhere to show everything at once.
  const skipAhead = (e) => {
    if (e.target.closest("button")) return;
    setShown(script.length);
  };

  const Look = variant === "titles" ? TitlesIntro : variant === "notes" ? NotesIntro : LetterIntro;

  return (
    <motion.div
      className={`story-intro-stage intro-${variant}-stage`}
      role="dialog"
      aria-modal="true"
      aria-label="Hi, we are Tri Tran and Han Tran"
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0, transition: { duration: 0.5 } }}
      transition={{ duration: 0.6 }}
      onClick={skipAhead}
    >
      <Look
        script={script}
        shown={shown}
        done={done}
        photos={photos}
        onPlay={onPlay}
        onExplore={onExplore}
      />
      {!done ? <p className="intro-tap-hint">chạm để xem nhanh · tap to skip</p> : null}
    </motion.div>
  );
}

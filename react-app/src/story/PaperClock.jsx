import { memo, useEffect, useState } from "react";
import { motion } from "motion/react";

// The together clock as a paper-scrap collage: short lines on scraps of
// paper ("Hi, / we are… / and this is our story."), the clock on a ticket
// stub, and the totals on torn tags. The scraps paste in once; after that
// only the digits that change move, so the hero stays calm.

const pad = (n) => String(n).padStart(2, "0");

// One digit that rolls down when it changes. The key makes a changed digit
// mount fresh, which plays the CSS roll; unchanged digits stay still.
function Digits({ value, keyPrefix }) {
  return String(value)
    .split("")
    .map((ch, i, all) => (
      <span
        key={`${keyPrefix}-${all.length - i}-${ch}`}
        className={/\d/.test(ch) ? "pc-digit" : "pc-sep"}
      >
        {ch}
      </span>
    ));
}

const paste = (i, ready, reduce) =>
  reduce
    ? {}
    : {
        initial: { opacity: 0, y: -24, scale: 1.1 },
        animate: ready ? { opacity: 1, y: 0, scale: 1 } : { opacity: 0, y: -24, scale: 1.1 },
        transition: {
          type: "spring",
          damping: 13,
          stiffness: 230,
          delay: 0.12 + i * 0.32,
          opacity: { duration: 0.15, delay: 0.12 + i * 0.32 },
        },
      };

// A small paper tag at the bottom of the first screen that says there's
// more below. Tapping it slides down to Our story; it fades once you scroll.
function ScrollCue({ ready }) {
  const [scrolled, setScrolled] = useState(false);
  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 60);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);
  return (
    <button
      type="button"
      className={`pc-scroll-cue ${ready && !scrolled ? "is-shown" : ""}`}
      onClick={() =>
        document.querySelector(".timeline")?.scrollIntoView({ behavior: "smooth", block: "start" })
      }
      tabIndex={scrolled ? -1 : 0}
    >
      <span className="pc-scroll-cue-tag">
        <span className="pc-scroll-cue-vi">kéo xuống xem tiếp</span>
        <span className="pc-scroll-cue-en">scroll down for our story</span>
      </span>
      <svg className="pc-scroll-cue-arrow" viewBox="0 0 40 52" aria-hidden="true">
        <path d="M20 3c-2 9 3 18-1 30" />
        <path d="M9 30c4 5 8 11 10 17 3-7 7-12 12-16" />
      </svg>
    </button>
  );
}

function PaperClock({
  diff,
  totals,
  sentenceIntro,
  totalsHeading,
  ready,
  reduceMotion,
  names = ["Tri Tran", "Han Tran"],
}) {
  const big = [
    { key: "years", value: diff.years, label: diff.years === 1 ? "year" : "years" },
    { key: "months", value: diff.months, label: diff.months === 1 ? "month" : "months" },
    { key: "days", value: diff.days, label: diff.days === 1 ? "day" : "days" },
  ].filter((u, i, all) => u.value > 0 || i === all.length - 1);

  const tags = [
    { key: "days", value: totals.days, label: "days" },
    { key: "hours", value: totals.hours, label: "hours" },
    { key: "minutes", value: totals.minutes, label: "minutes" },
    { key: "seconds", value: totals.seconds, label: "seconds" },
  ];

  const intro = sentenceIntro.trim().replace(/^We/, "we");
  // Read out once, not every second.
  const summary = `${intro} ${big.map((u) => `${u.value} ${u.label}`).join(", ")}. ${totalsHeading} ${totals.days} days.`;

  let i = 0;
  return (
    <section className="paper-clock" aria-label={summary}>
      <div className="pc-board" aria-hidden="true">
        <motion.p className="pc-scrap pc-sticky pc-r1" {...paste(i++, ready, reduceMotion)}>
          Hi,
        </motion.p>
        <motion.p className="pc-scrap pc-label pc-r2" {...paste(i++, ready, reduceMotion)}>
          we are <span className="pc-name">{names[0]}</span> and{" "}
          <span className="pc-name">{names[1]}</span>
        </motion.p>
        <motion.p className="pc-scrap pc-torn pc-r3" {...paste(i++, ready, reduceMotion)}>
          and this is our story.
        </motion.p>
        <motion.p className="pc-scrap pc-lined pc-r4" {...paste(i++, ready, reduceMotion)}>
          {intro}
        </motion.p>

        <motion.div className="pc-ticket" {...paste(i++, ready, reduceMotion)}>
          <span className="pc-ticket-stub">ADMIT TWO</span>
          <div className="pc-ticket-big">
            {big.map((u) => (
              <span key={u.key} className="pc-unit">
                <strong>
                  <Digits value={u.value} keyPrefix={u.key} />
                </strong>
                <em>{u.label}</em>
              </span>
            ))}
          </div>
          <div className="pc-ticket-time">
            {[
              ["h", diff.hours, "hrs"],
              ["m", diff.minutes, "min"],
              ["s", diff.seconds, "sec"],
            ].map(([k, v, label], idx) => (
              <span key={k} className="pc-time-cell">
                {idx > 0 ? <span className="pc-colon">:</span> : null}
                <span className="pc-time-block">
                  <span className="pc-time-num">
                    <Digits value={pad(v)} keyPrefix={k} />
                  </span>
                  <span className="pc-time-label">{label}</span>
                </span>
              </span>
            ))}
          </div>
        </motion.div>

        <motion.p className="pc-scrap pc-sticky pink pc-r5" {...paste(i++, ready, reduceMotion)}>
          {totalsHeading}
        </motion.p>
        <div className="pc-tags">
          {tags.map((tag) => (
            <motion.span
              key={tag.key}
              className={`pc-tag pc-tag-${tag.key}`}
              {...paste(i++, ready, reduceMotion)}
            >
              <strong>
                <Digits value={tag.value} keyPrefix={tag.key} />
              </strong>
              <em>{tag.label}</em>
            </motion.span>
          ))}
        </div>
        <motion.p className="pc-scrap pc-torn pc-r6" {...paste(i++, ready, reduceMotion)}>
          and still counting.
        </motion.p>
      </div>
      <ScrollCue ready={ready || reduceMotion} />
    </section>
  );
}

export default memo(PaperClock);

import { memo, useEffect, useRef, useState } from "react";
import { useInView } from "motion/react";

// One love note on a typewriter strip, tucked between moments in Our story.
// It types itself out the first time it scrolls into view.
function LoveScrap({ text, tilt = 0, side = "center", reduceMotion = false }) {
  const ref = useRef(null);
  const inView = useInView(ref, { amount: 0.8, once: true });
  const [count, setCount] = useState(reduceMotion ? text.length : 0);

  useEffect(() => {
    if (!inView || reduceMotion) return undefined;
    let i = 0;
    const id = window.setInterval(() => {
      i += 1;
      setCount(i);
      if (i >= text.length) window.clearInterval(id);
    }, 55);
    return () => window.clearInterval(id);
  }, [inView, text, reduceMotion]);

  const typing = count < text.length;
  return (
    <figure
      ref={ref}
      className={`love-scrap love-scrap-${side} ${inView ? "is-in" : ""}`}
      style={{ "--tilt": `${tilt}deg` }}
    >
      <span className="visually-hidden">{text}</span>
      <p aria-hidden="true">
        {/* The full line reserves the space so nothing jumps while typing. */}
        <span className="love-scrap-ghost">{text}</span>
        <span className="love-scrap-typed">
          {text.slice(0, count)}
          <span className={`love-scrap-caret ${typing ? "" : "is-done"}`} />
        </span>
      </p>
    </figure>
  );
}

export default memo(LoveScrap);

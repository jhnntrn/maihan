import { useEffect } from "react";

// While Our story fills the screen, scrolling snaps so each swipe lands on
// one card and its paste-in and effect play in full. Above and below the
// timeline, scrolling stays free.
export default function useStorySnap(deps) {
  useEffect(() => {
    const root = document.documentElement;
    const timeline = document.querySelector(".timeline");
    if (!timeline || typeof IntersectionObserver === "undefined") return undefined;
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
  }, deps);
}

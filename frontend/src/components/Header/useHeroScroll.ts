import { useLayoutEffect, useRef, useState } from "react";
import { useRefStore } from "../../stores/refStore";

export const sections = ["projects", "about", "updates", "contact"] as const;
const clamp = (t: number) => Math.min(1, Math.max(0, t));
function smooth(value: number) {
  const t = clamp(value);
  return t * t * (3 - 2 * t);
}

export function useHeroScroll() {
  const header = useRef<HTMLElement>(null);
  const refs = useRefStore((state) => state.refs);
  const [active, setActive] = useState<string>("projects");

  useLayoutEffect(() => {
    const hero = header.current!;
    const page = hero.parentElement!;
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)");
    let frame = 0;
    let lastProgress = -1;
    function update() {
      frame = 0;
      const height = hero.offsetHeight;
      const y = Math.max(0, window.scrollY);
      const travel = height * 0.35;
      const p = reduced.matches ? 1 : clamp(y / travel);
      const end =
        window.innerHeight + y >= document.documentElement.scrollHeight - 2;
      const current = sections
        .filter(
          (key) =>
            (refs[key]?.current?.getBoundingClientRect().top ?? Infinity) <
            window.innerHeight * 0.23,
        )
        .pop();
      const contact =
        refs.contact?.current?.getBoundingClientRect().top ?? Infinity;
      setActive(end ? "contact" : (current ?? "projects"));
      hero.classList.toggle(
        "at-contact",
        end || contact < window.innerHeight * 0.57,
      );
      // The language bar scrolls out naturally once the two columns are in place.
      hero.style.setProperty(
        "--bar-y",
        Math.max(-120, Math.min(0, (reduced.matches ? 0 : travel) - y)) + "px",
      );
      if (p === lastProgress) return;
      lastProgress = p;
      hero.toggleAttribute("data-nav", p > 0.52);
      hero.toggleAttribute("data-cue", p < 0.15);
      page.style.setProperty("--light", String(1 - smooth(p / 0.76)));
      page.style.setProperty("--split", String(smooth((p - 0.6) / 0.4)));
      hero.style.setProperty(
        "--shrink",
        String(1 - (1 - clamp(p / 0.7)) ** 1.1),
      );
      hero.style.setProperty("--intro", String(smooth((p - 0.15) / 0.6)));
      hero.style.setProperty("--nav", String(smooth((p - 0.5) / 0.35)));
      hero.style.setProperty("--cue", String(clamp(1 - p / 0.15)));
    }
    function schedule() {
      if (!frame) frame = requestAnimationFrame(update);
    }
    const observer = new ResizeObserver(schedule);
    observer.observe(page);
    window.addEventListener("scroll", schedule, { passive: true });
    window.addEventListener("resize", schedule);
    reduced.addEventListener("change", schedule);
    update();
    return () => {
      cancelAnimationFrame(frame);
      observer.disconnect();
      window.removeEventListener("scroll", schedule);
      window.removeEventListener("resize", schedule);
      reduced.removeEventListener("change", schedule);
    };
  }, [refs]);
  return { header, active };
}

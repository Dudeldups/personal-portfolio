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
    let previousY = window.scrollY;
    let fromContent = false;
    let snapTimer: number | undefined;
    const splitY = () => Math.round(hero.offsetHeight * 0.35);
    function update() {
      frame = 0;
      const y = Math.max(0, window.scrollY);
      const travel = splitY();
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
      // On tall screens both final anchors can share the same scroll position.
      const updatesAtEnd =
        end &&
        window.location.hash === "#updates" &&
        (refs.updates?.current?.getBoundingClientRect().top ?? -1) >= 0;
      setActive(
        updatesAtEnd ? "updates" : end ? "contact" : (current ?? "projects"),
      );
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
    // Let wheel, touch and keyboard scroll normally. Only finish a gesture
    // that would otherwise leave the desktop hero partially collapsed.
    function onScroll() {
      schedule();
      const y = window.scrollY;
      const down = y > previousY;
      previousY = y;
      window.clearTimeout(snapTimer);
      const split = splitY();
      if (reduced.matches || y <= 0 || y >= split - 0.5) {
        // Coming back from the project list should first land on the split.
        fromContent = y > split + 1;
        return;
      }

      snapTimer = window.setTimeout(() => {
        if (
          reduced.matches ||
          getComputedStyle(hero).position !== "sticky" ||
          window.scrollY !== y ||
          splitY() !== split
        )
          return;
        window.scrollTo({
          top: down || fromContent ? split : 0,
          behavior: "smooth",
        });
      }, 65);
    }
    const observer = new ResizeObserver(schedule);
    observer.observe(page);
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("hashchange", schedule);
    window.addEventListener("resize", schedule);
    reduced.addEventListener("change", schedule);
    update();
    return () => {
      cancelAnimationFrame(frame);
      window.clearTimeout(snapTimer);
      observer.disconnect();
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("hashchange", schedule);
      window.removeEventListener("resize", schedule);
      reduced.removeEventListener("change", schedule);
    };
  }, [refs]);
  return { header, active };
}

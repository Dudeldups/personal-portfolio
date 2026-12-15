import { useLayoutEffect, useRef, useState } from "react";
import { useRefStore } from "../../stores/refStore";

export const sections = ["projects", "about", "updates", "contact"] as const;
const transitionMs = 540;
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
    const veil = page.querySelector(".hero-veil");
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)");
    const mobile = window.matchMedia("(width < 64rem)");
    let frame = 0;
    let lastProgress = -1;
    let previousY = window.scrollY;
    let settleTimer: number | undefined;
    let fromContent = false;
    let slide: {
      start: number;
      from: number;
      to: number;
      anchor?: string;
    } | null = null;
    // On mobile the entire intro scrolls away instead of docking to the left.
    const splitY = () =>
      Math.round(hero.offsetHeight * (mobile.matches ? 1 : 0.35));
    const enabled = () =>
      !reduced.matches && getComputedStyle(hero).position === "sticky";
    let desktopSplit = enabled() ? splitY() : 0;

    function update(now: number) {
      frame = 0;
      // Move the document and render the hero in the same frame.
      if (slide) {
        const { start, from, to, anchor } = slide;
        const progress = clamp((now - start) / transitionMs);
        window.scrollTo({
          top: from + (to - from) * smooth(progress),
          behavior: "instant",
        });
        previousY = window.scrollY;
        if (progress < 1) schedule();
        else {
          slide = null;
          if (anchor) window.location.hash = anchor;
        }
      }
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
      // On tall screens both final anchors can share the same scroll position.
      const updatesAtEnd =
        end &&
        window.location.hash === "#updates" &&
        (refs.updates?.current?.getBoundingClientRect().top ?? -1) >= 0;
      setActive(
        updatesAtEnd ? "updates" : end ? "contact" : (current ?? "projects"),
      );
      // Only the site link and divider scroll away after the split.
      hero.style.setProperty(
        "--bar-y",
        Math.max(-120, Math.min(0, (reduced.matches ? 0 : travel) - y)) + "px",
      );
      hero.toggleAttribute("data-cue", mobile.matches ? y < 100 : p < 0.15);
      if (p === lastProgress) return;
      lastProgress = p;
      // Changing CSS durations would jump to another point in the gradient cycle.
      const speed = enabled() ? 1 - smooth(p) * 0.75 : 1;
      for (const animation of veil?.getAnimations({ subtree: true }) ?? []) {
        if (animation.playbackRate !== speed)
          animation.updatePlaybackRate(speed);
      }
      hero.toggleAttribute("data-nav", p > 0.52);
      page.style.setProperty("--light", String(1 - smooth(p / 0.76)));
      page.style.setProperty(
        "--intro-motion",
        p >= 0.76 ? "paused" : "running",
      );
      page.style.setProperty("--split", String(smooth(p)));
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
    function moveTo(to: number, anchor?: string) {
      if (slide?.to === to) return;
      window.clearTimeout(settleTimer);
      slide = { start: performance.now(), from: window.scrollY, to, anchor };
      schedule();
    }

    function modified(event: MouseEvent | KeyboardEvent) {
      return (
        event.defaultPrevented ||
        !event.cancelable ||
        event.ctrlKey ||
        event.metaKey ||
        event.altKey ||
        event.shiftKey
      );
    }

    // Take over the first input before the browser applies its native step.
    // Once the split is reached, downward scrolling is entirely native.
    function step(event: WheelEvent | KeyboardEvent, delta: number) {
      if (modified(event) || reduced.matches) return;
      const y = window.scrollY;
      const split = splitY();
      if (y > split + 1 && y + delta >= split) return;
      if (!enabled() || document.querySelector("dialog[open]")) return;
      // Stop an upward wheel step at the project index before it overshoots.
      if (y > split + 1) {
        event.preventDefault();
        window.scrollTo({ top: split, behavior: "instant" });
        return;
      }
      const target = delta > 0 ? split : 0;
      if (!slide && Math.abs(y - target) <= 1) return;
      event.preventDefault();
      moveTo(target);
    }

    function onWheel(event: WheelEvent) {
      if (Math.abs(event.deltaY) <= Math.abs(event.deltaX)) return;
      step(event, event.deltaY);
    }

    function onKey(event: KeyboardEvent) {
      if (event.key === "ArrowDown" || event.key === "ArrowUp") {
        step(event, event.key === "ArrowDown" ? 1 : -1);
      }
    }

    function onClick(event: MouseEvent) {
      if (
        !(event.target instanceof Element) ||
        !enabled() ||
        event.button !== 0 ||
        modified(event)
      )
        return;
      const link = event.target.closest<HTMLAnchorElement>("a");
      if (link?.matches(".scroll-cue")) {
        event.preventDefault();
        moveTo(splitY(), link.hash);
      }
    }

    function onScroll() {
      const y = window.scrollY;
      if (y === previousY) return;
      // A native scroll (e.g. following a link) supersedes an in-flight slide.
      slide = null;
      window.clearTimeout(settleTimer);
      const split = splitY();
      const down = y > previousY;
      if (previousY >= split - 1 || previousY <= 1)
        fromContent = previousY > split + 1;
      previousY = y;
      schedule();
      // Only native gestures (e.g. scrollbar drags) need a settling delay.
      if (y > 1 && y < split - 1 && enabled()) {
        settleTimer = window.setTimeout(() => {
          if (window.scrollY === y) moveTo(down || fromContent ? split : 0);
        }, 90);
      }
    }
    function onResize() {
      window.clearTimeout(settleTimer);
      const oldSplit = desktopSplit;
      desktopSplit = enabled() ? splitY() : 0;
      const y = window.scrollY;
      if (!desktopSplit) {
        slide = null;
      } else if (slide && oldSplit) {
        // Keep the slide's timing, direction and optional anchor across resizes.
        slide.from *= desktopSplit / oldSplit;
        slide.to = slide.to ? desktopSplit : 0;
      } else if (y > 0) {
        // Keep the index docked without pulling readers back from later sections.
        const atIndex = oldSplit > 0 && Math.abs(y - oldSplit) <= 1;
        if (atIndex || y < desktopSplit) {
          const top = atIndex || y >= desktopSplit / 2 ? desktopSplit : 0;
          window.scrollTo({ top, behavior: "instant" });
          previousY = window.scrollY;
        }
      }
      lastProgress = -1;
      schedule();
    }
    const observer = new ResizeObserver(schedule);
    observer.observe(page);
    // Both social links share the row below the email address. Their horizontal
    // entrance leaves the measured distance from the bottom edge unchanged.
    const socialLink = page.querySelector(".contact-links a:last-child");
    const socialObserver = new IntersectionObserver(
      (entries) => {
        const latest = entries[entries.length - 1];
        page.toggleAttribute(
          "data-socials-in-view",
          latest.intersectionRatio >= 1,
        );
      },
      { rootMargin: "0px 0px -12px", threshold: 1 },
    );
    if (socialLink) socialObserver.observe(socialLink);
    window.addEventListener("wheel", onWheel, { passive: false });
    window.addEventListener("keydown", onKey);
    hero.addEventListener("click", onClick);
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("hashchange", schedule);
    window.addEventListener("resize", onResize);
    reduced.addEventListener("change", onResize);
    update(performance.now());
    return () => {
      cancelAnimationFrame(frame);
      window.clearTimeout(settleTimer);
      observer.disconnect();
      socialObserver.disconnect();
      window.removeEventListener("wheel", onWheel);
      window.removeEventListener("keydown", onKey);
      hero.removeEventListener("click", onClick);
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("hashchange", schedule);
      window.removeEventListener("resize", onResize);
      reduced.removeEventListener("change", onResize);
    };
  }, [refs]);
  return { header, active };
}

import { useEffect, useRef } from "react";
import { useTranslation } from "react-i18next";
import skills from "../../data/skills.json";
import TechIcon from "./TechIcon";

export default function Skills() {
  const { t } = useTranslation();
  const list = useRef<HTMLUListElement>(null);

  useEffect(() => {
    // Queue only visible items, including rows that enter during a stagger.
    let nextStart = 0;
    const observer = new IntersectionObserver(
      (entries) => {
        const now = performance.now();
        for (const { target, intersectionRatio } of entries) {
          if (intersectionRatio < 1 || !(target instanceof HTMLElement))
            continue;
          observer.unobserve(target);
          nextStart = Math.max(now, nextStart);
          target.style.setProperty("--delay", nextStart - now + "ms");
          target.toggleAttribute("data-revealed", true);
          nextStart += 150;
        }
      },
      { rootMargin: "-48px 0px", threshold: 1 },
    );
    list.current
      ?.querySelectorAll("li")
      .forEach((item) => observer.observe(item));
    return () => observer.disconnect();
  }, []);

  return (
    <section id="skills">
      <h2>{t("skills.title")}</h2>
      <p>{t("skills.desc")}</p>
      <ul ref={list}>
        {skills
          .filter((skill) => !skill.isHidden)
          .map(({ name }) => (
            <li key={name}>
              <TechIcon tech={name} />
              {name}
            </li>
          ))}
      </ul>
    </section>
  );
}

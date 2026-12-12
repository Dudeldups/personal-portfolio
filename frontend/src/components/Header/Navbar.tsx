import { useTranslation } from "react-i18next";
import { sections } from "./useHeroScroll";

export default function Navbar({ active }: { active: string }) {
  const { t } = useTranslation();
  return (
    <nav className="sections">
      {sections.map((key, i) => (
        <a
          key={key}
          href={"#" + key}
          aria-current={active === key ? "location" : undefined}
        >
          <small aria-hidden="true">0{i + 1}</small>
          {t(`nav.${key}`)}
        </a>
      ))}
    </nav>
  );
}

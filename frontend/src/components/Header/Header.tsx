import { Trans, useTranslation } from "react-i18next";
import ButtonContainer from "../ButtonContainer/ButtonContainer";
import Navbar from "./Navbar";
import LanguageSwitcher from "./LanguageSwitcher";
import Wordmark from "./Wordmark";
import { useHeroScroll } from "./useHeroScroll";

export default function Header() {
  const { t } = useTranslation();
  const { header, active } = useHeroScroll();
  return (
    <header className="hero" ref={header}>
      <div className="topline">
        <a href="#top">dudeldups.dev</a>
        <LanguageSwitcher />
      </div>
      <h1 aria-label="Arne Jacob">
        <Wordmark />
      </h1>
      <p className="role" lang="en">
        {t("intro.job")}
      </p>
      <p className="summary">
        <Trans i18nKey="intro.desc">
          0<br />2
        </Trans>
      </p>
      <ButtonContainer compact />
      <a className="scroll-cue" href="#projects" aria-label={t("nav.projects")}>
        <svg
          aria-hidden="true"
          viewBox="0 0 44 44"
          fill="none"
          stroke="currentColor"
        >
          <circle
            cx="22"
            cy="22"
            r="21"
            strokeOpacity=".72"
            strokeWidth="1.2"
          />
          <path
            d="M22 13.5v17m-7-7 7 7 7-7"
            strokeWidth="1.7"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
      </a>
      <Navbar active={active} />
    </header>
  );
}

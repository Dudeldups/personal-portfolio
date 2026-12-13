import { useLayoutEffect, useRef } from "react";
import { useTranslation } from "react-i18next";
import { FiGlobe } from "react-icons/fi";
import { availableLanguages } from "../../i18n/i18n";

export default function LanguageSwitcher() {
  const { t, i18n } = useTranslation();
  const keepFooter = useRef(false);

  function selectLanguage(key: string) {
    if (key === i18n.resolvedLanguage) return;
    keepFooter.current =
      window.scrollY > 0 &&
      window.scrollY + window.innerHeight >=
        document.documentElement.scrollHeight - 2;
    void i18n.changeLanguage(key);
  }

  // Translated paragraphs can change the total height while reading the footer.
  useLayoutEffect(() => {
    if (!keepFooter.current) return;
    keepFooter.current = false;
    window.scrollTo({
      top: document.documentElement.scrollHeight,
      behavior: "instant",
    });
  }, [i18n.resolvedLanguage]);

  return (
    <div
      className="languages"
      role="group"
      aria-label={t("general.switcherLabel")}
    >
      <FiGlobe aria-hidden="true" />
      {Object.entries(availableLanguages).map(([key, label]) => (
        <button
          key={key}
          lang={key}
          aria-label={label}
          aria-pressed={i18n.resolvedLanguage === key}
          onClick={() => selectLanguage(key)}
        >
          {key.toUpperCase()}
        </button>
      ))}
    </div>
  );
}

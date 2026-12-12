import { useTranslation } from "react-i18next";
import { availableLanguages } from "../../i18n/i18n";

export default function LanguageSwitcher() {
  const { t, i18n } = useTranslation();
  return (
    <div
      className="languages"
      role="group"
      aria-label={t("general.switcherLabel")}
    >
      {Object.entries(availableLanguages).map(([key, label]) => (
        <button
          key={key}
          lang={key}
          aria-label={label}
          aria-pressed={i18n.resolvedLanguage === key}
          onClick={() => i18n.changeLanguage(key)}
        >
          {key.toUpperCase()}
        </button>
      ))}
    </div>
  );
}

import { useTranslation } from "react-i18next";

const email = "hi@dudeldups.dev";

export default function ButtonContainer({
  compact = false,
}: {
  compact?: boolean;
}) {
  const { t } = useTranslation();
  return (
    <div className={compact ? "quick-links" : "contact-links"}>
      <a href={"mailto:" + email}>
        {compact ? t("contact.button") : email}{" "}
        <span aria-hidden="true">↗</span>
      </a>
      <a
        href="https://linkedin.com/in/arne-jacob/"
        target="_blank"
        rel="noopener noreferrer"
      >
        LinkedIn <span aria-hidden="true">↗</span>
      </a>
      <a
        href="https://github.com/Dudeldups"
        target="_blank"
        rel="noopener noreferrer"
      >
        GitHub <span aria-hidden="true">↗</span>
      </a>
    </div>
  );
}

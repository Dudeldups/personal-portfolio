import { Trans, useTranslation } from "react-i18next";
import { useStoreRef } from "../../hooks/useStoreRef";

export default function Intro() {
  const { t } = useTranslation();
  const ref = useStoreRef("about");
  return (
    <section ref={ref} id="about" className="chapter">
      <svg className="motif gamepad" aria-hidden="true" viewBox="0 0 280 180">
        <path d="M96 26C75 17 58 16 45 34C31 54 18 105 13 136C9 162 25 174 46 159L91 121Q95 117 103 117H177Q185 117 189 121L234 159C255 174 271 162 267 136C262 105 249 54 235 34C222 16 205 17 184 26Q173 30 162 30H118Q107 30 96 26Z" />
        <path d="M64 52H77V66H91V79H77V93H64V79H50V66H64Z" />
        <circle cx="208" cy="54" r="6" />
        <circle cx="208" cy="90" r="6" />
        <circle cx="190" cy="72" r="6" />
        <circle cx="226" cy="72" r="6" />
        <path d="M122 88h10m16 0h10" />
      </svg>
      <h2>{t("about.title")}</h2>
      <p className="lead">
        <Trans i18nKey="about.lead" components={{ em: <em /> }} />
      </p>
      <p>{t("about.desc")}</p>
      <p>{t("about.desc2")}</p>
      <p>{t("about.desc3")}</p>
    </section>
  );
}

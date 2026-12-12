import { useTranslation } from "react-i18next";
import ButtonContainer from "../ButtonContainer/ButtonContainer";
import { useStoreRef } from "../../hooks/useStoreRef";

export default function Contact() {
  const { t } = useTranslation();
  const ref = useStoreRef("contact");
  return (
    <section ref={ref} id="contact" className="chapter">
      <svg className="motif letter" aria-hidden="true" viewBox="0 0 400 284">
        <rect x="10" y="12" width="380" height="260" rx="19" />
        <path d="M17 18L183 151Q200 165 217 151L383 18M17 266L165 137M235 137L383 266" />
      </svg>
      <h2>{t("contact.title")}</h2>
      <p>{t("contact.desc")}</p>
      <ButtonContainer />
    </section>
  );
}

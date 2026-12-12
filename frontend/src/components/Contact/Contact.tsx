import { useTranslation } from "react-i18next";
import ButtonContainer from "../ButtonContainer/ButtonContainer";
import { useStoreRef } from "../../hooks/useStoreRef";
import { useInView } from "motion/react";

const Contact = () => {
  const { t } = useTranslation();
  const contactRef = useStoreRef("contact");

  const isContactInView = useInView(contactRef, {
    amount: 0.25,
    once: true,
  });

  return (
    <section ref={contactRef} id="contact" className="section w-full px-page">
      <div className="mx-auto flex w-full max-w-page flex-col gap-12 pb-10">
        <hgroup className="mx-auto text-center max-lg:max-w-100 lg:text-left">
          <h2>{t("contact.title")}</h2>
          <p>{t("contact.desc")}</p>
        </hgroup>

        <ButtonContainer
          className={`mx-auto flex min-w-40 flex-col focus-within:translate-y-0 focus-within:opacity-100 focus-within:transition-none gap-6 transition-all duration-300 ${isContactInView ? "delay-300" : "translate-y-34 opacity-0"}`}
        />
      </div>
    </section>
  );
};

export default Contact;

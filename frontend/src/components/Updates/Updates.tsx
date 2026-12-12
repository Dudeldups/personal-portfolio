import { useTranslation } from "react-i18next";
import { useStoreRef } from "../../hooks/useStoreRef";
import GithubUpdateCard from "./GithubUpdateCard";
import SpotifyUpdateCard from "./SpotifyUpdateCard";

const Updates = () => {
  const { t } = useTranslation();
  const updatesRef = useStoreRef("updates");

  return (
    <section ref={updatesRef} id="updates" className="chapter">
      <h2>{t("updates.title")}</h2>
      <p>{t("updates.desc")}</p>
      <GithubUpdateCard />
      <SpotifyUpdateCard />
    </section>
  );
};
export default Updates;

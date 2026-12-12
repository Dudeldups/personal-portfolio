import { useTranslation } from "react-i18next";
import skills from "../../data/skills.json";
import TechIcon from "./TechIcon";

export default function Skills() {
  const { t } = useTranslation();
  return (
    <section id="skills">
      <h2>{t("skills.title")}</h2>
      <p>{t("skills.desc")}</p>
      <ul>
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

import { useTranslation } from "react-i18next";
import { useInView } from "motion/react";
import { useRefStore } from "../../stores/refStore";

const Navbar = () => {
  const { t } = useTranslation();
  const aboutRef = useRefStore((state) => state.refs["about"]);
  const projectsRef = useRefStore((state) => state.refs["projects"]);
  const updatesRef = useRefStore((state) => state.refs["updates"]);
  const contactRef = useRefStore((state) => state.refs["contact"]);

  const isAboutInView = useInView(aboutRef ?? { current: null });
  const isProjectsInView = useInView(projectsRef ?? { current: null }, {
    margin: "0px 0px -100px 0px",
  });
  const isUpdatesInView = useInView(updatesRef ?? { current: null }, {
    margin: "0px 0px -100px 0px",
  });
  const isContactInView = useInView(contactRef ?? { current: null }, {
    amount: 0.5,
  });

  const currentView = isAboutInView
    ? "about"
    : isContactInView
      ? "contact"
      : isUpdatesInView
        ? "updates"
        : isProjectsInView
          ? "projects"
          : "";

  return (
    <nav className="max-lg:hidden">
      <ul className="flex flex-col gap-3">
        {(["about", "projects", "updates", "contact"] as const).map(
          (section) => (
            <li key={section} className="flex items-center gap-5">
              <span
                aria-hidden="true"
                className={`h-0.5 transition-all duration-300 ${currentView === section ? "w-16 bg-accent" : "w-12 bg-light"}`}
              />
              <a
                href={`#${section}`}
                aria-current={currentView === section ? "location" : undefined}
              >
                {t(`nav.${section}`)}
              </a>
            </li>
          ),
        )}
      </ul>
    </nav>
  );
};

export default Navbar;

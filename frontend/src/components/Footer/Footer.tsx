import { useTranslation } from "react-i18next";
import { Link, useLocation } from "react-router-dom";

export default function Footer() {
  const { t } = useTranslation();
  const { pathname } = useLocation();
  const year = new Date().getFullYear();
  return (
    <footer className="site-footer">
      <nav>
        {pathname !== "/" && <Link to="/">{t("legal.backHome")}</Link>}
        <Link to="/impressum">{t("legal.imprint.title")}</Link>
        <Link to="/datenschutz">{t("legal.privacy.title")}</Link>
        <a href="#top" className="up">
          {t("general.scrollToTop")} <span aria-hidden="true">↑</span>
        </a>
      </nav>
      <p>
        © 2025{year > 2025 ? " – " + year : ""} Arne Jacob ·{" "}
        {t("footer.disclaimer")}
      </p>
    </footer>
  );
}

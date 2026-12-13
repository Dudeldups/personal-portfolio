import type { ReactNode } from "react";
import { Link, NavLink } from "react-router-dom";
import { useTranslation } from "react-i18next";
import LanguageSwitcher from "../Header/LanguageSwitcher";
import PortfolioBackground from "../Header/PortfolioBackground";
import Wordmark from "../Header/Wordmark";
import Footer from "../Footer/Footer";
import "./legal.css";

type LegalLayoutProps = {
  title: string;
  children: ReactNode;
};

export default function LegalLayout({ title, children }: LegalLayoutProps) {
  const { t } = useTranslation();
  return (
    <div id="top" className="shell legal">
      <PortfolioBackground />
      <header>
        <div className="topline">
          <Link to="/">dudeldups.dev</Link>
          <LanguageSwitcher />
        </div>
        <Link to="/" aria-label="Arne Jacob" className="legal-name">
          <Wordmark />
        </Link>
        <nav>
          <Link to="/" className="home-link">
            <span aria-hidden="true">←</span> {t("legal.backHome")}
          </Link>
          <NavLink to="/impressum">{t("legal.imprint.title")}</NavLink>
          <NavLink to="/datenschutz">{t("legal.privacy.title")}</NavLink>
        </nav>
      </header>
      <main className="stream">
        <article>
          <h1>{title}</h1>
          {children}
        </article>
        <Footer />
      </main>
    </div>
  );
}

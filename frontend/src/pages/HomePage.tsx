import { useTranslation } from "react-i18next";
import Contact from "../components/Contact/Contact";
import Footer from "../components/Footer/Footer";
import Header from "../components/Header/Header";
import PortfolioBackground from "../components/Header/PortfolioBackground";
import Intro from "../components/Intro/Intro";
import PageMetadata from "../components/Metadata/PageMetadata";
import Projects from "../components/Projects/Projects";
import Skills from "../components/Skills/Skills";
import Updates from "../components/Updates/Updates";

const HomePage = () => {
  const { t } = useTranslation();

  return (
    <>
      <PageMetadata
        title={t("metadata.home.title")}
        description={t("metadata.home.description")}
        path="/"
      />
      <div className="portfolio shell" id="top">
        <PortfolioBackground />
        <Header />
        <main className="stream">
          <Projects />
          <Intro />
          <Skills />
          <Updates />
          <Contact />
          <Footer />
        </main>
      </div>
    </>
  );
};

export default HomePage;

import { useEffect, useRef } from "react";
import { useTranslation } from "react-i18next";
import { Outlet, useLocation } from "react-router-dom";
import "./i18n/i18n";

function App() {
  const { pathname, hash } = useLocation();
  const previous = useRef(pathname);
  const { i18n } = useTranslation();

  useEffect(() => {
    const target = hash ? document.getElementById(hash.slice(1)) : null;
    if (target) target.scrollIntoView();
    else window.scrollTo({ top: 0, left: 0, behavior: "instant" });
    if (previous.current !== pathname || target) {
      const focus = target ?? document.querySelector("h1");
      if (focus) {
        focus.tabIndex = -1;
        focus.focus({ preventScroll: true });
      }
    }
    previous.current = pathname;
  }, [pathname, hash]);

  useEffect(() => {
    document.documentElement.lang = i18n.resolvedLanguage ?? i18n.language;
  }, [i18n.language, i18n.resolvedLanguage]);

  return <Outlet />;
}

export default App;

import { readFileSync } from "node:fs";
import { defineConfig, type Plugin } from "vite";
import { en } from "./src/i18n/locales/en.ts";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";

// Social crawlers need route-specific metadata before React starts.
function staticMetadata(): Plugin {
  return {
    name: "portfolio-metadata",
    apply: "build",
    enforce: "post",
    generateBundle(_, bundle) {
      const index = bundle["index.html"];
      if (index?.type !== "asset" || typeof index.source !== "string") {
        throw new Error("Missing HTML entry");
      }
      const template = index.source;
      const { home, imprint, privacy } = en.translation.metadata;
      const pages = {
        "/": home,
        "/impressum": imprint,
        "/datenschutz": privacy,
      };
      const escape = (text: string) =>
        text
          .replaceAll("&", "&amp;")
          .replaceAll('"', "&quot;")
          .replaceAll("<", "&lt;");
      for (const [path, page] of Object.entries(pages)) {
        const url = "https://dudeldups.dev" + path;
        const title = escape(page.title);
        const description = escape(page.description);
        const head = `<title data-initial>${title}</title>
    <meta data-initial name="description" content="${description}">
    <link data-initial rel="canonical" href="${url}">
    <meta data-initial property="og:url" content="${url}">
    <meta data-initial property="og:title" content="${title}">
    <meta data-initial property="og:description" content="${description}">
    <meta data-initial property="og:type" content="website">`;
        const source = template.replace("</head>", head + "\n  </head>");
        if (path === "/") index.source = source;
        else
          this.emitFile({
            type: "asset",
            fileName: path.slice(1) + ".html",
            source,
          });
      }
      this.emitFile({
        type: "asset",
        fileName: "assets/images/portfolio.png",
        source: readFileSync("../preview.png"),
      });
    },
  };
}

export default defineConfig({
  plugins: [react(), tailwindcss(), staticMetadata()],
  server: {
    proxy: {
      "/api": "http://localhost:4000",
    },
  },
  build: {
    rollupOptions: {
      output: {
        manualChunks(id) {
          if (!id.includes("node_modules")) {
            return;
          }

          if (
            id.includes("react-router-dom") ||
            id.includes("react-dom") ||
            id.includes("\\react\\") ||
            id.includes("/react/")
          ) {
            return "react-vendor";
          }

          if (
            id.includes("i18next") ||
            id.includes("react-i18next")
          ) {
            return "i18n-vendor";
          }

          if (id.includes("react-icons")) {
            return "icons-vendor";
          }

          if (id.includes("motion")) {
            return "motion-vendor";
          }
        },
      },
    },
  },
});

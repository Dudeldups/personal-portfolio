import path from "node:path";
import { createHash } from "node:crypto";
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { readFile } from "node:fs/promises";
import express, { type ErrorRequestHandler } from "express";
import githubRouter from "./routes/github";
import healthRouter from "./routes/health";
import spotifyRouter from "./routes/spotify";

const app = express();
const frontendDistPath = path.resolve(
  process.env.FRONTEND_DIST_PATH ?? path.join(__dirname, "../../frontend/dist"),
);

app.disable("x-powered-by");

app.use((req, res, next) => {
  res.set({
    "Cache-Control": "no-store",
    "Content-Security-Policy": [
      "default-src 'self'",
      "script-src 'self' https://analytics.dudeldups.dev",
      "connect-src 'self' https://analytics.dudeldups.dev",
      "style-src 'self' 'unsafe-inline'",
      "img-src 'self' data:",
      "object-src 'none'",
      "frame-ancestors 'none'",
      "base-uri 'none'",
      "form-action 'none'",
    ].join("; "),
    "X-Content-Type-Options": "nosniff",
    "X-Frame-Options": "DENY",
    "Referrer-Policy": "strict-origin-when-cross-origin",
    "Permissions-Policy": "camera=(), microphone=(), geolocation=()",
  });
  if (req.secure) res.set("Strict-Transport-Security", "max-age=31536000");
  next();
});

const api = express();
api.disable("x-powered-by");
api.disable("etag");
api.use("/health", healthRouter);
api.use("/api/github", githubRouter);
api.use("/api/spotify", spotifyRouter);
api.use(["/api", "/health"], (_req, res) => {
  res.status(404).json({ message: "Not found" });
});

app.use(api);

app.get("/index.html", (_req, res) => {
  res.redirect(301, "/");
});
for (const [route, file] of Object.entries({
  "/": "index.html",
  "/impressum": "impressum.html",
  "/datenschutz": "datenschutz.html",
})) {
  app.get(route, async (_req, res) => {
    // res.send computes the validator from the bytes, even for equal-size releases.
    const html = await readFile(path.join(frontendDistPath, file));
    res.set("Cache-Control", "no-cache").type("html").send(html);
  });
}

// The image contains one immutable build. Hash stable asset URLs once per
// process, independent of copied mtimes. Never populate this map from requests.
const assetTags = new Map<string, string>();
const fingerprint = /^assets\/[\w.-]+-[\w-]{8}\.(js|css)$/;
if (existsSync(frontendDistPath)) {
  for (const file of readdirSync(frontendDistPath, {
    recursive: true,
    withFileTypes: true,
  })) {
    if (!file.isFile()) continue;
    const absolute = path.join(file.parentPath, file.name);
    const relative = path
      .relative(frontendDistPath, absolute)
      .split(path.sep)
      .join("/");
    if (fingerprint.test(relative) || relative.endsWith(".html")) continue;
    const hash = createHash("sha256")
      .update(readFileSync(absolute))
      .digest("base64url");
    assetTags.set(absolute, 'W/"' + hash + '"');
  }
}

const serveAsset = express.static(frontendDistPath, {
  index: false,
  redirect: false,
  lastModified: false,
  setHeaders(res, file) {
    const tag = assetTags.get(file);
    if (tag) res.setHeader("ETag", tag);
    const fingerprinted = fingerprint.test(
      path.relative(frontendDistPath, file).split(path.sep).join("/"),
    );
    res.setHeader(
      "Cache-Control",
      fingerprinted
        ? "public, max-age=31536000, immutable"
        : "public, no-cache",
    );
  },
});
app.get(["/assets/{*file}", "/robots.txt", "/sitemap.xml"], serveAsset);

app.use((_req, res) => {
  res
    .status(404)
    .set("X-Robots-Tag", "noindex")
    .type("html")
    .send(
      '<!doctype html><html lang="en"><title>404 | Arne Jacob</title><main><h1>404</h1><a href="/">Arne Jacob – Portfolio</a></main></html>',
    );
});

const handleError: ErrorRequestHandler = (error, _req, res, next) => {
  if (res.headersSent) return next(error);
  const status =
    Number.isInteger(error?.status) && error.status >= 400 && error.status < 500
      ? error.status
      : 500;
  if (status === 500) console.error("Internal server error");
  res
    .status(status)
    .set("Cache-Control", "no-store")
    .json({ message: "Request failed" });
};
app.use(handleError);
export default app;

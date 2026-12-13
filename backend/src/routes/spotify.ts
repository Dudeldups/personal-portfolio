import { randomBytes } from "node:crypto";
import { Router } from "express";
import { SPOTIFY_REDIRECT_URI, SPOTIFY_SETUP } from "../utils/assertEnv";
import {
  exchangeSpotifyCodeForTokens,
  getSpotifyAuthorizeUrl,
} from "../features/spotify/api";
import { getSpotifyRecentTrack } from "../features/spotify/service";
import { saveLocalAuthorization } from "../features/spotify/refreshToken";

const spotifyRouter = Router();
let awaitingLocalSave = SPOTIFY_SETUP === "save";

// One short-lived local setup session. Never expose a token helper on the public server.
if (SPOTIFY_SETUP) {
  const callback = new URL(SPOTIFY_REDIRECT_URI);
  const local = ["127.0.0.1", "::ffff:127.0.0.1", "::1"];
  let session: { state: string; expires: number } | undefined;
  const path = "/api/spotify/callback";

  spotifyRouter.use(["/login", "/callback"], (req, res, next) => {
    if (
      (SPOTIFY_SETUP === "save" && !awaitingLocalSave) ||
      !local.includes(req.socket.remoteAddress ?? "") ||
      !["127.0.0.1", "[::1]"].includes(callback.hostname) ||
      callback.pathname !== path ||
      req.get("host") !== callback.host
    ) {
      res.sendStatus(404);
      return;
    }
    res.set("Referrer-Policy", "no-referrer");
    next();
  });

  spotifyRouter.get("/login", (req, res) => {
    if (req.get("sec-fetch-site") === "cross-site") {
      res.sendStatus(403);
      return;
    }
    const state = randomBytes(32).toString("hex");
    session = { state, expires: Date.now() + 600_000 };
    res.cookie("spotify_state", state, {
      httpOnly: true,
      sameSite: "lax",
      path,
      maxAge: 600_000,
    });
    res.redirect(getSpotifyAuthorizeUrl(state));
  });

  spotifyRouter.get("/callback", async (req, res) => {
    const { code, state } = req.query;
    if (
      typeof code !== "string" ||
      !code ||
      !session ||
      Date.now() >= session.expires ||
      state !== session.state ||
      !req.headers.cookie?.split(/;\s*/).includes("spotify_state=" + state)
    ) {
      res
        .status(400)
        .json({ message: "Invalid or expired Spotify authorization" });
      return;
    }
    session = undefined;
    res.clearCookie("spotify_state", { path });
    try {
      const tokens = await exchangeSpotifyCodeForTokens(code);
      if (typeof tokens.refresh_token !== "string" || !tokens.refresh_token) {
        throw new Error("Missing token");
      }
      if (SPOTIFY_SETUP === "save") {
        saveLocalAuthorization(tokens.refresh_token);
        awaitingLocalSave = false;
        res
          .type("text")
          .send("Spotify ist verbunden. Du kannst diesen Tab schließen.");
        return;
      }
      res
        .type("text")
        .send(
          "Copy into backend/.env:\nSPOTIFY_REFRESH_TOKEN=" +
            tokens.refresh_token,
        );
    } catch {
      res
        .status(502)
        .json({ message: "Failed to complete Spotify authorization" });
    }
  });
}

spotifyRouter.get("/recent-track", async (_req, res) => {
  // Avoid starting the authorization backoff with the revoked grant during setup.
  if (awaitingLocalSave) {
    res.status(503).json({ message: "Spotify setup pending" });
    return;
  }
  try {
    const result = await getSpotifyRecentTrack();
    if (result.status === "unavailable") {
      res
        .status(503)
        .json({ message: "Spotify status temporarily unavailable" });
    } else if (result.status === "empty") {
      res.json({ status: "empty" });
    } else {
      res.json(result.track);
    }
  } catch {
    res.status(502).json({ message: "Failed to load recent Spotify track" });
  }
});

export default spotifyRouter;

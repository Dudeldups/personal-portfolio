import { Router } from "express";
import { getLatestCommit } from "../features/github/service";

const githubRouter = Router();

githubRouter.get("/latest-commit", async (_req, res) => {
  try {
    res.json(await getLatestCommit());
  } catch {
    res.status(502).json({ message: "Failed to load latest GitHub commit" });
  }
});

export default githubRouter;

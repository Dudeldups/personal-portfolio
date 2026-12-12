import {
  mkdirSync,
  readFileSync,
  renameSync,
  statSync,
  unlinkSync,
  writeFileSync,
} from "node:fs";
import { randomUUID } from "node:crypto";
import { join } from "node:path";

// Optional, private storage for a single instance. Never use the frontend directory.
type StateFile = "github.retry" | "spotify.retry" | "spotify.auth";

export function readState(name: StateFile): Buffer | undefined {
  const dir = process.env.ACTIVITY_STATE_DIR?.trim();
  if (!dir) return;
  const file = join(dir, name);
  try {
    if (statSync(file).size > 16384) throw new Error();
    return readFileSync(file);
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code !== "ENOENT")
      console.warn("Cannot read activity state", name);
  }
}

export function writeState(name: StateFile, value: Buffer | string) {
  const dir = process.env.ACTIVITY_STATE_DIR?.trim();
  if (!dir) return;
  const file = join(dir, name);
  const temp = file + "." + randomUUID() + ".tmp";
  try {
    mkdirSync(dir, { recursive: true, mode: 0o700 });
    writeFileSync(temp, value, { flag: "wx", mode: 0o600 });
    renameSync(temp, file);
  } catch {
    console.warn("Cannot save activity state", name);
    try {
      unlinkSync(temp);
    } catch {
      /* not created */
    }
  }
}

export function rateLimitState(name: "github.retry" | "spotify.retry") {
  const until = Number(readState(name)?.toString());
  return {
    until: Number.isSafeInteger(until) && until > Date.now() ? until : 0,
    save: (retryAt: number) => writeState(name, String(retryAt)),
  };
}

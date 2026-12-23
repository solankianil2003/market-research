import { promises as fs } from "fs";
import path from "path";
import { INITIAL_STATE } from "./seedData";
import { TrackerState } from "./types";

const REDIS_KEY = "meesho_baggy_tracker_state_v1";

function getLocalFilePath(): string {
  const isVercel = Boolean(process.env.VERCEL);
  if (isVercel) {
    return path.join("/tmp", "tracker-state.json");
  }
  return path.join(process.cwd(), "data", "tracker-state.json");
}

async function readFromUpstash(): Promise<TrackerState | null> {
  const url = process.env.UPSTASH_REDIS_REST_URL;
  const token = process.env.UPSTASH_REDIS_REST_TOKEN;
  if (!url || !token) return null;

  try {
    const res = await fetch(`${url}/get/${REDIS_KEY}`, {
      headers: { Authorization: `Bearer ${token}` },
      cache: "no-store",
    });
    if (!res.ok) return null;
    const data = (await res.json()) as { result?: string | null };
    if (!data.result) return null;
    return JSON.parse(data.result) as TrackerState;
  } catch {
    return null;
  }
}

async function writeToUpstash(state: TrackerState): Promise<boolean> {
  const url = process.env.UPSTASH_REDIS_REST_URL;
  const token = process.env.UPSTASH_REDIS_REST_TOKEN;
  if (!url || !token) return false;

  try {
    const res = await fetch(`${url}/set/${REDIS_KEY}`, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${token}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify(JSON.stringify(state)),
    });
    return res.ok;
  } catch {
    return false;
  }
}

export async function loadState(): Promise<TrackerState> {
  const fromRedis = await readFromUpstash();
  if (fromRedis) return fromRedis;

  const filePath = getLocalFilePath();
  try {
    const raw = await fs.readFile(filePath, "utf-8");
    return JSON.parse(raw) as TrackerState;
  } catch {
    await saveState(INITIAL_STATE);
    return structuredClone(INITIAL_STATE);
  }
}

export async function saveState(state: TrackerState): Promise<void> {
  await writeToUpstash(state);
  const filePath = getLocalFilePath();
  try {
    await fs.mkdir(path.dirname(filePath), { recursive: true });
    await fs.writeFile(filePath, JSON.stringify(state, null, 2), "utf-8");
  } catch {
    // Ignore read-only filesystem errors if running in restricted env
  }
}

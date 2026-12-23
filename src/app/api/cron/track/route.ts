import { NextRequest, NextResponse } from "next/server";
import { loadState, saveState } from "@/lib/storage";
import { runFullTrackerScan } from "@/lib/tracker";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

async function handleTrack(req: NextRequest, trigger: "cron" | "manual") {
  const cronSecret = process.env.CRON_SECRET;
  if (trigger === "cron" && cronSecret) {
    const authHeader = req.headers.get("authorization");
    if (authHeader !== `Bearer ${cronSecret}`) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
  }

  const currentState = await loadState();
  const updatedState = await runFullTrackerScan(currentState, trigger);
  await saveState(updatedState);
  return NextResponse.json(updatedState);
}

export async function GET(req: NextRequest) {
  return handleTrack(req, "cron");
}

export async function POST(req: NextRequest) {
  return handleTrack(req, "manual");
}

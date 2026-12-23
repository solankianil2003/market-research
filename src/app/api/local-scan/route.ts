import { exec } from "child_process";
import { NextResponse } from "next/server";
import { promisify } from "util";
import { loadState } from "@/lib/storage";

const execAsync = promisify(exec);

export const dynamic = "force-dynamic";
export const maxDuration = 300;

export async function POST() {
  if (process.env.VERCEL) {
    return NextResponse.json(
      {
        error:
          "Browser scan only runs on your local PC. Run Start_Local_Tracker.bat on Windows.",
      },
      { status: 400 }
    );
  }

  try {
    const port = process.env.PORT || "3000";
    const { stdout } = await execAsync("node scripts/meesho-browser.mjs --scan", {
      cwd: process.cwd(),
      timeout: 240000,
      env: {
        ...process.env,
        TRACKER_URL: `http://localhost:${port}`,
        MAX_PRODUCTS: process.env.MAX_PRODUCTS || "60",
      },
    });

    const state = await loadState();
    return NextResponse.json({
      ok: true,
      message: "Meesho Chrome scan completed!",
      output: stdout.slice(-500),
      state,
    });
  } catch (err) {
    return NextResponse.json(
      {
        error:
          err instanceof Error
            ? err.message
            : "Failed to run local Chrome scan.",
      },
      { status: 500 }
    );
  }
}

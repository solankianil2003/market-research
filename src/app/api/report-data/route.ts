import { promises as fs } from "fs";
import path from "path";
import { NextResponse } from "next/server";
import { loadState } from "@/lib/storage";

export const dynamic = "force-dynamic";

async function readJsonSafe(filePath: string) {
  try {
    const raw = await fs.readFile(filePath, "utf-8");
    return JSON.parse(raw);
  } catch {
    return null;
  }
}

export async function GET() {
  const state = await loadState();
  const storeReviews = await readJsonSafe(
    path.join(process.cwd(), "data", "store-reviews.json")
  );
  const competitorReviews = await readJsonSafe(
    path.join(process.cwd(), "data", "competitor-reviews.json")
  );

  return NextResponse.json({
    generatedAt: new Date().toISOString(),
    state,
    storeReviewsCount: storeReviews?.reviews?.length || 0,
    competitorReviewsCount: competitorReviews?.reviews?.length || 0,
    competitorStoresCount: competitorReviews?.competitors?.length || 0,
    lowReviewsSample: [
      ...(competitorReviews?.reviews || []),
      ...(storeReviews?.reviews || []),
    ]
      .filter((r: { stars: number; comment: string }) => r.stars <= 3 && r.comment && !r.comment.startsWith("(Star rating only"))
      .slice(0, 12),
  });
}

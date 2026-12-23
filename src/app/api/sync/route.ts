import { NextRequest, NextResponse } from "next/server";
import { loadState, saveState } from "@/lib/storage";
import {
  calculateUnitEconomics,
  countKeywordMatchesInTitles,
} from "@/lib/tracker";
import { TrackedProduct } from "@/lib/types";

export const dynamic = "force-dynamic";

const CORS_HEADERS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type",
};

export async function OPTIONS() {
  return new NextResponse(null, { status: 204, headers: CORS_HEADERS });
}

export async function POST(req: NextRequest) {
  try {
    const body = (await req.json()) as {
      url?: string;
      id?: string;
      title?: string;
      seller?: string;
      price?: number;
      rating?: number;
      ratingCount?: number;
      reviewCount?: number;
      netQuantity?: number;
    };

    const state = await loadState();
    const now = new Date().toISOString();
    const url = String(body.url || "").trim();
    const idMatch = url.match(/\/p\/([a-z0-9]+)/i);
    const id = String(body.id || (idMatch ? idMatch[1] : "")).trim();

    if (!id) {
      return NextResponse.json(
        { error: "Product ID or Meesho /p/ URL required." },
        { status: 400, headers: CORS_HEADERS }
      );
    }

    const existingIdx = state.products.findIndex((p) => p.id === id);
    let targetProduct: TrackedProduct;

    if (existingIdx >= 0) {
      const prev = state.products[existingIdx];
      const nextPrice =
        body.price && body.price > 0 ? Number(body.price) : prev.price;
      const nextRating =
        body.rating && body.rating > 0 ? Number(body.rating) : prev.rating;
      const nextRatingCount =
        body.ratingCount && body.ratingCount >= 0
          ? Number(body.ratingCount)
          : prev.ratingCount;
      const nextReviewCount =
        body.reviewCount && body.reviewCount >= 0
          ? Number(body.reviewCount)
          : prev.reviewCount;

      targetProduct = {
        ...prev,
        title: body.title?.trim() || prev.title,
        seller: body.seller?.trim() || prev.seller,
        price: nextPrice,
        rating: nextRating,
        ratingCount: nextRatingCount,
        reviewCount: nextReviewCount,
        priceDelta: nextPrice - prev.price,
        ratingDelta: nextRatingCount - prev.baselineRatingCount,
        lastChecked: now,
        fetchStatus: "live",
      };
      state.products[existingIdx] = targetProduct;
    } else {
      const nextPrice = Number(body.price) || 389;
      const nextRating = Number(body.rating) || 0;
      const nextRatingCount = Number(body.ratingCount) || 0;
      targetProduct = {
        id,
        url: url || `https://www.meesho.com/p/${id}`,
        title: body.title?.trim() || `Meesho Product ${id}`,
        seller: body.seller?.trim() || "Meesho Seller",
        price: nextPrice,
        netQuantity: Math.max(1, Number(body.netQuantity) || 1),
        rating: nextRating,
        ratingCount: nextRatingCount,
        reviewCount: Number(body.reviewCount) || 0,
        baselineRatingCount: nextRatingCount,
        ratingDelta: 0,
        priceDelta: 0,
        lastChecked: now,
        fetchStatus: "live",
      };
      state.products.unshift(targetProduct);
    }

    // Update keyword title matches
    state.keywords = state.keywords.map((kw) => ({
      ...kw,
      competitorTitleMatches: countKeywordMatchesInTitles(
        kw.keyword,
        state.products
      ),
    }));

    const d = new Date(now);
    const dateStr = d.toLocaleDateString("en-IN", {
      day: "2-digit",
      month: "short",
      year: "numeric",
      timeZone: "Asia/Kolkata",
    });
    const timeStr = d.toLocaleTimeString("en-IN", {
      hour: "2-digit",
      minute: "2-digit",
      hour12: true,
      timeZone: "Asia/Kolkata",
    });
    const econ = calculateUnitEconomics(
      targetProduct.price,
      targetProduct.netQuantity,
      state.marginConfig
    );

    state.historyRecords = [
      {
        id: `sync-${now}-${targetProduct.id}`,
        timestamp: now,
        dateStr,
        timeStr,
        productId: targetProduct.id,
        seller: targetProduct.seller,
        price: targetProduct.price,
        rating: targetProduct.rating,
        ratingCount: targetProduct.ratingCount,
        ratingDelta: targetProduct.ratingDelta,
        estNetProfit: econ.estimatedNetProfit,
        verdict: econ.verdict,
        fetchStatus: "live" as const,
      },
      ...(state.historyRecords || []),
    ].slice(0, 200);

    state.lastRunAt = now;
    await saveState(state);

    return NextResponse.json(
      { ok: true, product: targetProduct },
      { status: 200, headers: CORS_HEADERS }
    );
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Sync failed" },
      { status: 500, headers: CORS_HEADERS }
    );
  }
}

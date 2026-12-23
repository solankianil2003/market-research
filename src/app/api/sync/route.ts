import { NextRequest, NextResponse } from "next/server";
import { loadState, saveState } from "@/lib/storage";
import {
  calculateUnitEconomics,
  countKeywordMatchesInTitles,
} from "@/lib/tracker";
import { SnapshotRecord, TrackedProduct } from "@/lib/types";

export const dynamic = "force-dynamic";

const CORS_HEADERS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type",
};

interface SyncItem {
  url?: string;
  id?: string;
  title?: string;
  seller?: string;
  price?: number;
  rating?: number;
  ratingCount?: number;
  reviewCount?: number;
  netQuantity?: number;
}

export async function OPTIONS() {
  return new NextResponse(null, { status: 204, headers: CORS_HEADERS });
}

export async function POST(req: NextRequest) {
  try {
    const body = (await req.json()) as SyncItem & { products?: SyncItem[] };
    const items: SyncItem[] = Array.isArray(body.products)
      ? body.products
      : [body];

    const state = await loadState();
    const now = new Date().toISOString();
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

    const syncedProducts: TrackedProduct[] = [];
    const newSnapshots: SnapshotRecord[] = [];

    for (const item of items) {
      const url = String(item.url || "").trim();
      const idMatch = url.match(/\/p\/([a-z0-9]+)/i);
      const id = String(item.id || (idMatch ? idMatch[1] : "")).trim();
      if (!id) continue;

      const existingIdx = state.products.findIndex((p) => p.id === id);
      let targetProduct: TrackedProduct;

      if (existingIdx >= 0) {
        const prev = state.products[existingIdx];
        const nextPrice =
          item.price && item.price > 0 ? Number(item.price) : prev.price;
        const nextRating =
          item.rating && item.rating > 0 ? Number(item.rating) : prev.rating;
        const nextRatingCount =
          item.ratingCount && item.ratingCount >= 0
            ? Number(item.ratingCount)
            : prev.ratingCount;
        const nextReviewCount =
          item.reviewCount && item.reviewCount >= 0
            ? Number(item.reviewCount)
            : prev.reviewCount;

        targetProduct = {
          ...prev,
          title: item.title?.trim() || prev.title,
          seller: item.seller?.trim() || prev.seller,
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
        const nextPrice = Number(item.price) || 0;
        if (nextPrice <= 0) continue;
        const nextRating = Number(item.rating) || 0;
        const nextRatingCount = Number(item.ratingCount) || 0;
        targetProduct = {
          id,
          url: url || `https://www.meesho.com/p/${id}`,
          title: item.title?.trim() || `Meesho Product ${id}`,
          seller: item.seller?.trim() || "Meesho Seller",
          price: nextPrice,
          netQuantity: Math.max(1, Number(item.netQuantity) || 1),
          rating: nextRating,
          ratingCount: nextRatingCount,
          reviewCount: Number(item.reviewCount) || 0,
          baselineRatingCount: nextRatingCount,
          ratingDelta: 0,
          priceDelta: 0,
          lastChecked: now,
          fetchStatus: "live",
        };
        state.products.unshift(targetProduct);
      }

      syncedProducts.push(targetProduct);
      const econ = calculateUnitEconomics(
        targetProduct.price,
        targetProduct.netQuantity,
        state.marginConfig
      );

      newSnapshots.push({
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
        fetchStatus: "live",
      });
    }

    if (syncedProducts.length === 0) {
      return NextResponse.json(
        { error: "No valid products with ID and price found." },
        { status: 400, headers: CORS_HEADERS }
      );
    }

    state.products = state.products.slice(0, 250);
    state.keywords = state.keywords.map((kw) => ({
      ...kw,
      competitorTitleMatches: countKeywordMatchesInTitles(
        kw.keyword,
        state.products
      ),
    }));
    state.historyRecords = [
      ...newSnapshots,
      ...(state.historyRecords || []),
    ].slice(0, 2000);
    state.logs = [
      {
        timestamp: now,
        trigger: "manual" as const,
        productsChecked: syncedProducts.length,
        liveSuccessCount: syncedProducts.length,
        blockedCount: 0,
        keywordsChecked: state.keywords.length,
        summary: `Browser worker synced ${syncedProducts.length} live Meesho listings across market search.`,
      },
      ...state.logs,
    ].slice(0, 200);
    state.lastRunAt = now;

    await saveState(state);

    return NextResponse.json(
      {
        ok: true,
        syncedCount: syncedProducts.length,
        product: syncedProducts[0],
      },
      { status: 200, headers: CORS_HEADERS }
    );
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Sync failed" },
      { status: 500, headers: CORS_HEADERS }
    );
  }
}

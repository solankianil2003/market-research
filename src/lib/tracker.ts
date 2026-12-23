import {
  KeywordInsight,
  MarginConfig,
  TrackedProduct,
  TrackerState,
  UnitEconomicsResult,
} from "./types";

export function calculateUnitEconomics(
  price: number,
  netQuantity: number,
  config: MarginConfig
): UnitEconomicsResult {
  const qty = Math.max(1, netQuantity || 1);
  const baseShipping =
    qty > 1 ? config.shippingForwardCombo : config.shippingForwardSingle;
  const shippingWithGst =
    baseShipping * (1 + config.shippingGstRate / 100);
  const packaging = config.packagingCost;
  const localHandling = config.localHandlingCost ?? 5;
  const rtoBuffer =
    (shippingWithGst + packaging + localHandling) *
    (config.rtoRatePercent / 100);
  const cogsTotal = config.cogsPerPiece * qty;
  const breakEvenPrice =
    cogsTotal + shippingWithGst + packaging + localHandling + rtoBuffer;
  const netPayoutBeforeCogs =
    price - shippingWithGst - packaging - localHandling - rtoBuffer;
  const estimatedNetProfit = netPayoutBeforeCogs - cogsTotal;
  const profitPerPiece = estimatedNetProfit / qty;

  let verdict: UnitEconomicsResult["verdict"] = "PROFITABLE";
  if (profitPerPiece < 30) {
    verdict = "PRICE-WAR TRAP";
  } else if (profitPerPiece < 65) {
    verdict = "LOW MARGIN";
  }

  return {
    sellingPrice: price,
    netQuantity: qty,
    shippingWithGst: Number(shippingWithGst.toFixed(2)),
    packaging,
    localHandling,
    rtoBuffer: Number(rtoBuffer.toFixed(2)),
    cogsTotal,
    breakEvenPrice: Number(breakEvenPrice.toFixed(2)),
    netPayoutBeforeCogs: Number(netPayoutBeforeCogs.toFixed(2)),
    estimatedNetProfit: Number(estimatedNetProfit.toFixed(2)),
    profitPerPiece: Number(profitPerPiece.toFixed(2)),
    verdict,
  };
}

export async function fetchGoogleSuggestIndia(
  query: string
): Promise<string[]> {
  try {
    const endpoint = `https://suggestqueries.google.com/complete/search?client=firefox&gl=in&hl=en&q=${encodeURIComponent(
      query
    )}`;
    const res = await fetch(endpoint, {
      headers: {
        "User-Agent":
          "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36",
      },
      signal: AbortSignal.timeout(6000),
      cache: "no-store",
    });
    if (!res.ok) return [];
    const data = (await res.json()) as [string, string[]];
    if (Array.isArray(data) && Array.isArray(data[1])) {
      return data[1].slice(0, 8);
    }
    return [];
  } catch {
    return [];
  }
}

export function countKeywordMatchesInTitles(
  keyword: string,
  products: TrackedProduct[]
): number {
  const tokens = keyword
    .toLowerCase()
    .split(/\s+/)
    .filter((t) => t.length > 2 && !["for", "and", "with", "men"].includes(t));
  if (tokens.length === 0) return 0;

  let matches = 0;
  for (const product of products) {
    const titleLower = product.title.toLowerCase();
    const matchedTokens = tokens.filter((t) => titleLower.includes(t));
    if (matchedTokens.length >= Math.min(2, tokens.length)) {
      matches += 1;
    }
  }
  return matches;
}

export async function fetchMeeshoProductLive(product: TrackedProduct): Promise<{
  updated: TrackedProduct;
  status: "live" | "blocked";
}> {
  const now = new Date().toISOString();
  try {
    const res = await fetch(product.url, {
      headers: {
        "User-Agent":
          "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36",
        Accept:
          "text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8",
        "Accept-Language": "en-IN,en;q=0.9",
      },
      signal: AbortSignal.timeout(8000),
      cache: "no-store",
    });

    if (!res.ok) {
      return {
        status: "blocked",
        updated: { ...product, lastChecked: now },
      };
    }

    const html = await res.text();
    const nextDataMatch = html.match(
      /<script id="__NEXT_DATA__"[^>]*>([\s\S]*?)<\/script>/
    );

    if (!nextDataMatch) {
      return {
        status: "blocked",
        updated: { ...product, lastChecked: now },
      };
    }

    const parsed = JSON.parse(nextDataMatch[1]) as Record<string, unknown>;
    const rawStr = JSON.stringify(parsed);

    // Extract price, rating, ratingCount, title safely if present in __NEXT_DATA__
    const priceMatch = rawStr.match(/"price":\s*(\d+)/);
    const ratingMatch = rawStr.match(/"average_rating":\s*([\d.]+)/);
    const ratingCountMatch = rawStr.match(/"rating_count":\s*(\d+)/);
    const reviewCountMatch = rawStr.match(/"review_count":\s*(\d+)/);

    const newPrice = priceMatch ? Number(priceMatch[1]) : product.price;
    const newRating = ratingMatch ? Number(ratingMatch[1]) : product.rating;
    const newRatingCount = ratingCountMatch
      ? Number(ratingCountMatch[1])
      : product.ratingCount;
    const newReviewCount = reviewCountMatch
      ? Number(reviewCountMatch[1])
      : product.reviewCount;

    return {
      status: "live",
      updated: {
        ...product,
        price: newPrice > 0 ? newPrice : product.price,
        rating: newRating > 0 ? newRating : product.rating,
        ratingCount:
          newRatingCount > 0 ? newRatingCount : product.ratingCount,
        reviewCount:
          newReviewCount > 0 ? newReviewCount : product.reviewCount,
        priceDelta:
          newPrice > 0 ? newPrice - product.price : product.priceDelta,
        ratingDelta:
          newRatingCount > 0
            ? newRatingCount - product.baselineRatingCount
            : product.ratingDelta,
        lastChecked: now,
        fetchStatus: "live",
      },
    };
  } catch {
    return {
      status: "blocked",
      updated: { ...product, lastChecked: now },
    };
  }
}

export async function runFullTrackerScan(
  state: TrackerState,
  trigger: "cron" | "manual"
): Promise<TrackerState> {
  const now = new Date().toISOString();

  // 1. Check all tracked products
  const productResults = await Promise.all(
    state.products.map((p) => fetchMeeshoProductLive(p))
  );
  const updatedProducts = productResults.map((r) => r.updated);
  const liveSuccessCount = productResults.filter(
    (r) => r.status === "live"
  ).length;
  const blockedCount = productResults.filter(
    (r) => r.status === "blocked"
  ).length;

  // 2. Check all customer-mindset keywords via Google Suggest India + competitor title usage
  const updatedKeywords: KeywordInsight[] = await Promise.all(
    state.keywords.map(async (kw) => {
      const suggestions = await fetchGoogleSuggestIndia(kw.keyword);
      return {
        ...kw,
        googleSuggestions:
          suggestions.length > 0 ? suggestions : kw.googleSuggestions,
        suggestionCount:
          suggestions.length > 0 ? suggestions.length : kw.suggestionCount,
        competitorTitleMatches: countKeywordMatchesInTitles(
          kw.keyword,
          updatedProducts
        ),
        lastChecked: now,
      };
    })
  );

  const summary =
    liveSuccessCount > 0
      ? `Updated ${liveSuccessCount} live Meesho products and ${updatedKeywords.length} Google India keywords.`
      : `Updated ${updatedKeywords.length} Google India keywords live. (Meesho server fetch returned 403 — use 1-Click Chrome Sync for live product updates.)`;

  const newLogs = [
    {
      timestamp: now,
      trigger,
      productsChecked: updatedProducts.length,
      liveSuccessCount,
      blockedCount,
      keywordsChecked: updatedKeywords.length,
      summary,
    },
    ...state.logs,
  ].slice(0, 50);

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

  const newSnapshots = productResults
    .filter((r) => r.status === "live")
    .map((r) => {
      const p = r.updated;
      const econ = calculateUnitEconomics(
        p.price,
        p.netQuantity,
        state.marginConfig
      );
      return {
        id: `${now}-${p.id}`,
        timestamp: now,
        dateStr,
        timeStr,
        productId: p.id,
        seller: p.seller,
        price: p.price,
        rating: p.rating,
        ratingCount: p.ratingCount,
        ratingDelta: p.ratingDelta,
        estNetProfit: econ.estimatedNetProfit,
        verdict: econ.verdict,
        fetchStatus: p.fetchStatus,
      };
    });

  const existingHistory = Array.isArray(state.historyRecords)
    ? state.historyRecords
    : [];

  return {
    ...state,
    products: updatedProducts,
    keywords: updatedKeywords,
    logs: newLogs,
    historyRecords: [...newSnapshots, ...existingHistory].slice(0, 200),
    lastRunAt: now,
  };
}

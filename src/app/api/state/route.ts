import { NextRequest, NextResponse } from "next/server";
import { loadState, saveState } from "@/lib/storage";
import { countKeywordMatchesInTitles, fetchGoogleSuggestIndia } from "@/lib/tracker";
import { MarginConfig, TrackedProduct } from "@/lib/types";

export const dynamic = "force-dynamic";

export async function GET() {
  const state = await loadState();
  return NextResponse.json(state);
}

export async function POST(req: NextRequest) {
  try {
    const body = (await req.json()) as Record<string, unknown>;
    const action = body.action as string;
    const state = await loadState();
    const now = new Date().toISOString();

    if (action === "update_margin_config") {
      const config = body.marginConfig as MarginConfig;
      state.marginConfig = {
        cogsPerPiece: Number(config.cogsPerPiece) || 170,
        shippingForwardSingle: Number(config.shippingForwardSingle) || 75,
        shippingForwardCombo: Number(config.shippingForwardCombo) || 85,
        shippingGstRate: Number(config.shippingGstRate) || 18,
        packagingCost: Number(config.packagingCost) || 10,
        localHandlingCost: Number(config.localHandlingCost) || 5,
        rtoRatePercent: Number(config.rtoRatePercent) || 25,
      };
      await saveState(state);
      return NextResponse.json(state);
    }

    if (action === "add_product") {
      const url = String(body.url || "").trim();
      const title = String(body.title || "Custom Meesho Track Pant").trim();
      const seller = String(body.seller || "Custom Seller").trim();
      const price = Number(body.price) || 349;
      const netQuantity = Math.max(1, Number(body.netQuantity) || 1);
      const idMatch = url.match(/\/p\/([a-z0-9]+)/i);
      const id = idMatch ? idMatch[1] : `custom-${Date.now()}`;

      if (!url.includes("meesho.com")) {
        return NextResponse.json(
          { error: "Please enter a valid meesho.com product URL." },
          { status: 400 }
        );
      }

      if (!state.products.some((p) => p.id === id)) {
        const newProduct: TrackedProduct = {
          id,
          url,
          title,
          seller,
          price,
          netQuantity,
          rating: 0,
          ratingCount: 0,
          reviewCount: 0,
          baselineRatingCount: 0,
          ratingDelta: 0,
          priceDelta: 0,
          lastChecked: now,
          fetchStatus: "seeded",
        };
        state.products.unshift(newProduct);
        await saveState(state);
      }
      return NextResponse.json(state);
    }

    if (action === "remove_product") {
      const id = String(body.id || "");
      state.products = state.products.filter((p) => p.id !== id);
      await saveState(state);
      return NextResponse.json(state);
    }

    if (action === "add_keyword") {
      const keyword = String(body.keyword || "").trim().toLowerCase();
      const intentGroup =
        (body.intentGroup as
          | "core"
          | "baggy_style"
          | "customer_hinglish"
          | "combo") || "customer_hinglish";

      if (!keyword) {
        return NextResponse.json(
          { error: "Keyword cannot be empty." },
          { status: 400 }
        );
      }

      if (!state.keywords.some((k) => k.keyword === keyword)) {
        const suggestions = await fetchGoogleSuggestIndia(keyword);
        state.keywords.unshift({
          keyword,
          intentGroup,
          googleSuggestions: suggestions,
          suggestionCount: suggestions.length,
          competitorTitleMatches: countKeywordMatchesInTitles(
            keyword,
            state.products
          ),
          lastChecked: now,
        });
        await saveState(state);
      }
      return NextResponse.json(state);
    }

    if (action === "remove_keyword") {
      const keyword = String(body.keyword || "");
      state.keywords = state.keywords.filter((k) => k.keyword !== keyword);
      await saveState(state);
      return NextResponse.json(state);
    }

    return NextResponse.json({ error: "Unknown action" }, { status: 400 });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Invalid request" },
      { status: 500 }
    );
  }
}

"use client";

import Link from "next/link";
import React, { useEffect, useMemo, useState } from "react";
import {
  ArrowLeft,
  ExternalLink,
  Lightbulb,
  RefreshCw,
  ShieldAlert,
  Store,
} from "lucide-react";

interface IndividualReview {
  reviewId?: number;
  store: string;
  productTitle: string;
  productUrl: string;
  price: number;
  stars: number;
  reviewer: string;
  comment: string;
}

interface StoreStat {
  store: string;
  url: string;
  supplierId?: string | null;
  ratingCount?: number;
  reviewCount?: number;
  ratingCountMap?: Record<string, number>;
  reviewsCollected: number;
}

interface StoreReviewsPayload {
  updatedAt: string;
  storeStats: StoreStat[];
  reviews: IndividualReview[];
}

function isTrackPantProduct(title: string): boolean {
  return /\b(track\s*pant|trackpant|baggy|trouser|jogger|lower|wide\s*leg|relaxed|straight\s*fit|sweatpant)\b/i.test(
    title
  ) && !/\b(women|womens|girl|serum|underwear|innerwear)\b/i.test(title);
}

export default function StoreReviewsPage() {
  const [data, setData] = useState<StoreReviewsPayload | null>(null);
  const [storeFilter, setStoreFilter] = useState("ALL");
  const [starFilter, setStarFilter] = useState("ALL");
  const [trackPantsOnly, setTrackPantsOnly] = useState(true);
  const [scraping, setScraping] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);

  async function loadReviews() {
    const res = await fetch("/api/store-reviews", { cache: "no-store" });
    if (res.ok) {
      setData((await res.json()) as StoreReviewsPayload);
    }
  }

  useEffect(() => {
    loadReviews();
  }, []);

  async function handleFetchAllReviews() {
    setScraping(true);
    setMsg(
      "Calling Meesho review_summary API via Chrome for vyaam.in, YuvaIN & yuva.in... Please wait ~30 seconds."
    );
    try {
      const res = await fetch("/api/store-reviews", { method: "POST" });
      const payload = await res.json();
      if (!res.ok) {
        setMsg(payload.error || "Failed to fetch store reviews.");
        return;
      }
      setData(payload as StoreReviewsPayload);
      setMsg(
        `Done! Fetched ${payload.reviews?.length || 0} reviews via Meesho review_summary API.`
      );
    } catch {
      setMsg("Error running review API scraper.");
    } finally {
      setScraping(false);
    }
  }

  const filteredReviews = useMemo(() => {
    if (!data) return [];
    return data.reviews.filter((r) => {
      if (trackPantsOnly && !isTrackPantProduct(r.productTitle)) return false;
      if (storeFilter !== "ALL" && r.store !== storeFilter) return false;
      if (starFilter === "LE3") {
        if (r.stars > 3) return false;
      } else if (
        starFilter !== "ALL" &&
        Math.floor(r.stars) !== Number(starFilter)
      ) {
        return false;
      }
      return true;
    });
  }, [data, storeFilter, starFilter, trackPantsOnly]);

  // E-Commerce Improvement Analyzer on <= 3★ Track Pant Reviews
  const improvementInsights = useMemo(() => {
    if (!data) return null;
    const lowReviews = data.reviews.filter(
      (r) =>
        r.stars <= 3 &&
        (!trackPantsOnly || isTrackPantProduct(r.productTitle))
    );

    const buckets = [
      {
        key: "sizing",
        title: "1. Size, Fit & Length Mismatch",
        regex:
          /(size|fit|boro|chhota|tight|loose|length|lamba|short|small|large|XL|XXL)/i,
        action:
          "Add exact Waist, Length (37–40 in), and Hip measurements in inches + clearly write 'Relaxed Baggy Fit' so regular-fit buyers don't get surprised.",
        samples: [] as string[],
        count: 0,
      },
      {
        key: "fabric",
        title: "2. Fabric Thinness & Material Expectation",
        regex:
          /(thin|patla|fabric|kapda|cloth|material|quality|poor|bekar|kharab|খারাপ|বাজে|dense|winter)/i,
        action:
          "Never claim cotton — clearly write 'Lightweight Breathable Polyester Sportswear Knit (200g)'. Check white fabric daylight opacity before bulk dispatch.",
        samples: [] as string[],
        count: 0,
      },
      {
        key: "stitching",
        title: "3. Stitching, Hole, Zip & Pocket Weakness",
        regex: /(hole|stitch|torn|phata|damage|zip|jeb|pocket|silai)/i,
        action:
          "Mandate a 10-second QC check on pocket corners, crotch stitching, and equal left/right leg length before sealing each polybag.",
        samples: [] as string[],
        count: 0,
      },
      {
        key: "wrong",
        title: "4. Wrong / Different / Incomplete Item Sent",
        regex: /(wrong|different|dusra|incomplete|रॉंग|alag|missing)/i,
        action:
          "Match SKU/color/size sticker with Meesho shipping label before packing to eliminate avoidable 1★ wrong-product returns.",
        samples: [] as string[],
        count: 0,
      },
    ];

    for (const rev of lowReviews) {
      for (const b of buckets) {
        if (b.regex.test(rev.comment)) {
          b.count += 1;
          if (b.samples.length < 2) {
            b.samples.push(`${rev.stars}★ (${rev.store}): "${rev.comment}"`);
          }
        }
      }
    }

    return {
      totalLowReviews: lowReviews.length,
      buckets: buckets.sort((a, b) => b.count - a.count),
    };
  }, [data, trackPantsOnly]);

  return (
    <div className="max-w-7xl mx-auto px-4 py-6 space-y-6">
      <header className="bg-slate-900 text-white rounded-2xl p-6 flex flex-col md:flex-row md:items-center md:justify-between gap-4">
        <div>
          <span className="inline-block text-xs font-bold uppercase tracking-wider bg-emerald-400 text-slate-950 px-2.5 py-0.5 rounded mb-2">
            Meesho review_summary API + 1★–3★ Improvement Analyzer
          </span>
          <h1 className="text-2xl font-bold flex items-center gap-2">
            <Store className="w-6 h-6 text-emerald-400" />
            vyaam.in &bull; YuvaIN &bull; yuva.in &mdash; Store Reviews
          </h1>
          <p className="text-sm text-slate-300 mt-1">
            Direct <code>/api/v1/meri-shop/review_summary</code> se fetched
            reviews + 1★–3★ complaints se actionable quality plan.
          </p>
        </div>
        <div className="flex flex-wrap gap-2.5">
          <button
            onClick={handleFetchAllReviews}
            disabled={scraping}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg bg-blue-600 hover:bg-blue-500 disabled:opacity-60 text-sm font-semibold"
          >
            <RefreshCw
              className={`w-4 h-4 ${scraping ? "animate-spin" : ""}`}
            />
            {scraping
              ? "Fetching API..."
              : "Sync All Reviews (review_summary API)"}
          </button>
          <Link
            href="/"
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-sm font-semibold border border-slate-700"
          >
            <ArrowLeft className="w-4 h-4" />
            Back
          </Link>
        </div>
      </header>

      {msg && (
        <div className="bg-emerald-50 border border-emerald-200 text-emerald-900 text-sm rounded-xl p-3 font-medium">
          {msg}
        </div>
      )}

      {/* Store Stats + Star Breakdown */}
      {data && (
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          {data.storeStats.map((s) => (
            <div
              key={s.store}
              className="bg-white rounded-xl border border-slate-200 p-4 space-y-2"
            >
              <div className="flex items-center justify-between">
                <div className="font-bold text-slate-900">{s.store}</div>
                <a
                  href={s.url}
                  target="_blank"
                  rel="noreferrer"
                  className="text-xs text-blue-600 hover:underline inline-flex items-center gap-1"
                >
                  Store <ExternalLink className="w-3.5 h-3.5" />
                </a>
              </div>
              <div className="text-xs text-slate-600">
                Meesho Total:{" "}
                <strong>{s.ratingCount ?? 0} Ratings</strong> &bull;{" "}
                <strong>{s.reviewCount ?? 0} Reviews</strong>
              </div>
              <div className="text-xs font-semibold text-blue-700">
                Fetched in App: {s.reviewsCollected} reviews
                {s.supplierId ? ` (ID: ${s.supplierId})` : ""}
              </div>
              {s.ratingCountMap && Object.keys(s.ratingCountMap).length > 0 && (
                <div className="flex gap-1.5 pt-1 text-[11px]">
                  {["5", "4", "3", "2", "1"].map((star) => (
                    <span
                      key={star}
                      className="bg-slate-100 border border-slate-200 rounded px-1.5 py-0.5 font-medium"
                    >
                      {star}★: {s.ratingCountMap?.[star] || 0}
                    </span>
                  ))}
                </div>
              )}
            </div>
          ))}
        </div>
      )}

      {/* 1★–3★ E-Commerce Improvement Analyzer */}
      {improvementInsights && (
        <section className="bg-amber-50 border border-amber-200 rounded-xl p-5 space-y-3">
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-2">
            <h2 className="text-base font-bold text-amber-950 flex items-center gap-2">
              <Lightbulb className="w-5 h-5 text-amber-600" />
              1★–3★ Review Action Plan: Aapko Kya Behtar Karna Hai (
              {improvementInsights.totalLowReviews} Low Reviews Analyzed)
            </h2>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {improvementInsights.buckets.map((b) => (
              <div
                key={b.key}
                className="bg-white border border-amber-200 rounded-lg p-3.5 text-xs space-y-2"
              >
                <div className="flex items-center justify-between">
                  <span className="font-bold text-slate-900 text-sm">
                    {b.title}
                  </span>
                  <span className="bg-red-100 text-red-800 font-bold px-2 py-0.5 rounded">
                    {b.count} complaints
                  </span>
                </div>
                {b.samples.length > 0 && (
                  <ul className="list-disc pl-4 text-slate-600 space-y-0.5">
                    {b.samples.map((s, idx) => (
                      <li key={idx}>{s}</li>
                    ))}
                  </ul>
                )}
                <div className="bg-emerald-50 border border-emerald-200 rounded p-2 text-emerald-900">
                  <strong>Fix for NestStylein:</strong> {b.action}
                </div>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* Filters */}
      <div className="bg-white rounded-xl border border-slate-200 p-4 flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-xs font-bold text-slate-600 uppercase">
            Store:
          </span>
          {["ALL", "vyaam.in", "YuvaIN", "yuva.in"].map((st) => (
            <button
              key={st}
              onClick={() => setStoreFilter(st)}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold ${
                storeFilter === st
                  ? "bg-slate-900 text-white"
                  : "bg-slate-100 text-slate-700 hover:bg-slate-200"
              }`}
            >
              {st}
            </button>
          ))}
        </div>

        <label className="inline-flex items-center gap-2 text-xs font-semibold text-slate-700 cursor-pointer bg-blue-50 border border-blue-200 px-3 py-1.5 rounded-lg">
          <input
            type="checkbox"
            checked={trackPantsOnly}
            onChange={(e) => setTrackPantsOnly(e.target.checked)}
            className="rounded text-blue-600"
          />
          Men&apos;s Track Pants / Baggy Only
        </label>

        <div className="flex flex-wrap items-center gap-2">
          <span className="text-xs font-bold text-slate-600 uppercase">
            Stars:
          </span>
          {[
            { val: "ALL", label: "All" },
            { val: "LE3", label: "1★–3★ (Issues)" },
            { val: "5", label: "5★" },
            { val: "4", label: "4★" },
            { val: "3", label: "3★" },
            { val: "2", label: "2★" },
            { val: "1", label: "1★" },
          ].map((star) => (
            <button
              key={star.val}
              onClick={() => setStarFilter(star.val)}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold ${
                starFilter === star.val
                  ? "bg-blue-600 text-white"
                  : "bg-slate-100 text-slate-700 hover:bg-slate-200"
              }`}
            >
              {star.label}
            </button>
          ))}
        </div>
      </div>

      {/* 1-by-1 Review List */}
      <div className="space-y-3">
        <div className="text-xs font-bold text-slate-500 uppercase flex items-center gap-2">
          <ShieldAlert className="w-3.5 h-3.5" />
          Showing {filteredReviews.length} Individual Reviews
        </div>
        {filteredReviews.map((rev, idx) => (
          <div
            key={`${rev.reviewId || rev.store}-${idx}`}
            className={`rounded-xl border p-4 bg-white space-y-2 ${
              rev.stars <= 2
                ? "border-red-200 bg-red-50/30"
                : rev.stars === 3
                ? "border-amber-200"
                : "border-slate-200"
            }`}
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <span
                  className={`text-xs font-bold px-2 py-0.5 rounded ${
                    rev.stars >= 4
                      ? "bg-emerald-100 text-emerald-800"
                      : rev.stars === 3
                      ? "bg-amber-100 text-amber-800"
                      : "bg-red-100 text-red-800"
                  }`}
                >
                  {rev.stars}★
                </span>
                <span className="text-xs font-bold bg-slate-100 text-slate-800 px-2 py-0.5 rounded">
                  {rev.store}
                </span>
                <span className="text-xs text-slate-500">{rev.reviewer}</span>
              </div>
              <a
                href={rev.productUrl}
                target="_blank"
                rel="noreferrer"
                className="text-xs text-blue-600 hover:underline inline-flex items-center gap-1"
              >
                {rev.productTitle.slice(0, 55)}
                <ExternalLink className="w-3 h-3" />
              </a>
            </div>
            <p className="text-sm text-slate-900 font-medium">{rev.comment}</p>
          </div>
        ))}
      </div>
    </div>
  );
}

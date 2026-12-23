"use client";

import Link from "next/link";
import React, { useEffect, useMemo, useState } from "react";
import {
  ArrowLeft,
  ExternalLink,
  RefreshCw,
  ShieldAlert,
  Store,
} from "lucide-react";

interface IndividualReview {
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
  productsScanned: number;
  totalProductsFound: number;
  reviewsCollected: number;
}

interface StoreReviewsPayload {
  updatedAt: string;
  storeStats: StoreStat[];
  reviews: IndividualReview[];
}

export default function StoreReviewsPage() {
  const [data, setData] = useState<StoreReviewsPayload | null>(null);
  const [storeFilter, setStoreFilter] = useState("ALL");
  const [starFilter, setStarFilter] = useState("ALL");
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
      "Opening Chrome to collect individual reviews from vyaam.in, YuvaIN & yuva.in... Please wait 1-3 minutes."
    );
    try {
      const res = await fetch("/api/store-reviews", { method: "POST" });
      const payload = await res.json();
      if (!res.ok) {
        setMsg(payload.error || "Failed to scrape store reviews.");
        return;
      }
      setData(payload as StoreReviewsPayload);
      setMsg(
        `Done! Collected ${payload.reviews?.length || 0} individual written reviews across the 3 stores.`
      );
    } catch {
      setMsg("Error running review scraper.");
    } finally {
      setScraping(false);
    }
  }

  const filteredReviews = useMemo(() => {
    if (!data) return [];
    return data.reviews.filter((r) => {
      if (storeFilter !== "ALL" && r.store !== storeFilter) return false;
      if (starFilter !== "ALL" && Math.floor(r.stars) !== Number(starFilter))
        return false;
      return true;
    });
  }, [data, storeFilter, starFilter]);

  return (
    <div className="max-w-7xl mx-auto px-4 py-6 space-y-6">
      <header className="bg-slate-900 text-white rounded-2xl p-6 flex flex-col md:flex-row md:items-center md:justify-between gap-4">
        <div>
          <span className="inline-block text-xs font-bold uppercase tracking-wider bg-emerald-400 text-slate-950 px-2.5 py-0.5 rounded mb-2">
            1-by-1 Store Review Explorer
          </span>
          <h1 className="text-2xl font-bold flex items-center gap-2">
            <Store className="w-6 h-6 text-emerald-400" />
            vyaam.in &bull; YuvaIN &bull; yuva.in &mdash; All Reviews
          </h1>
          <p className="text-sm text-slate-300 mt-1">
            Har store ke products ke ek-ek written customer reviews (5★ se 1★
            tak filter ke saath).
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
              ? "Collecting All Reviews..."
              : "Fetch All Store Reviews (Chrome)"}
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

      {/* Store Stats */}
      {data && (
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          {data.storeStats.map((s) => (
            <div
              key={s.store}
              className="bg-white rounded-xl border border-slate-200 p-4 flex items-center justify-between"
            >
              <div>
                <div className="font-bold text-slate-900">{s.store}</div>
                <div className="text-xs text-slate-500 mt-0.5">
                  {s.productsScanned} / {s.totalProductsFound} products scanned
                </div>
                <div className="text-xs font-semibold text-blue-700 mt-1">
                  {s.reviewsCollected} written reviews loaded
                </div>
              </div>
              <a
                href={s.url}
                target="_blank"
                rel="noreferrer"
                className="text-xs text-blue-600 hover:underline inline-flex items-center gap-1"
              >
                Store <ExternalLink className="w-3.5 h-3.5" />
              </a>
            </div>
          ))}
        </div>
      )}

      {/* Note about Meesho Ratings vs Written Reviews */}
      <div className="bg-blue-50 border border-blue-200 rounded-xl p-4 text-xs text-blue-950 flex items-start gap-2.5">
        <ShieldAlert className="w-4 h-4 text-blue-700 shrink-0 mt-0.5" />
        <div>
          <strong>Note:</strong> Meesho par &ldquo;981 Ratings&rdquo; me se
          zyadatar sirf star-clicks hote hain (bina likhe huye); jo customers
          text likhte hain (written reviews), wahi har product ke page par
          dikhayi dete hain. <strong>Fetch All Store Reviews (Chrome)</strong>{" "}
          dabane par ye har store ke 25 products tak jaakar saare written
          reviews ek-ek karke yahan load kar dega.
        </div>
      </div>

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

        <div className="flex flex-wrap items-center gap-2">
          <span className="text-xs font-bold text-slate-600 uppercase">
            Stars:
          </span>
          {["ALL", "5", "4", "3", "2", "1"].map((star) => (
            <button
              key={star}
              onClick={() => setStarFilter(star)}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold ${
                starFilter === star
                  ? "bg-blue-600 text-white"
                  : "bg-slate-100 text-slate-700 hover:bg-slate-200"
              }`}
            >
              {star === "ALL" ? "All Stars" : `${star}★`}
            </button>
          ))}
        </div>
      </div>

      {/* 1-by-1 Review List */}
      <div className="space-y-3">
        <div className="text-xs font-bold text-slate-500 uppercase">
          Showing {filteredReviews.length} Individual Reviews
        </div>
        {filteredReviews.map((rev, idx) => (
          <div
            key={`${rev.store}-${idx}`}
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
                ₹{rev.price} &bull; {rev.productTitle.slice(0, 48)}...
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

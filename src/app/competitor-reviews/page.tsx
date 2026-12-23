"use client";

import Link from "next/link";
import React, { useEffect, useMemo, useState } from "react";
import {
  ArrowLeft,
  ExternalLink,
  Lightbulb,
  RefreshCw,
  ThumbsDown,
  ThumbsUp,
  Users,
} from "lucide-react";

interface CompetitorInfo {
  seller: string;
  supplierId: string;
  productTitle: string;
  productUrl: string;
  price: number;
  averageRating: number;
  ratingCount: number;
  reviewCount: number;
  ratingCountMap?: Record<string, number>;
}

interface CompetitorReview {
  reviewId?: number;
  seller: string;
  productTitle: string;
  productUrl: string;
  price: number;
  stars: number;
  reviewer: string;
  comment: string;
}

interface CompetitorReviewsPayload {
  updatedAt: string;
  competitors: CompetitorInfo[];
  reviews: CompetitorReview[];
}

function analyzeReviewBuckets(reviews: CompetitorReview[]) {
  const positives = reviews.filter((r) => r.stars >= 4);
  const negatives = reviews.filter((r) => r.stars <= 3);

  const loveBuckets = [
    {
      label: "Comfort & Soft Fabric",
      regex: /(soft|comfort|comfortable|smooth|breathable|silky|lightweight)/i,
      count: 0,
    },
    {
      label: "Fit & Baggy Look",
      regex: /(fit|fitting|baggy|look|style|aesthetic|stylish|wide)/i,
      count: 0,
    },
    {
      label: "Value for Money",
      regex: /(worth|price|value|affordable|budget|paisa)/i,
      count: 0,
    },
    {
      label: "Color & Quality Match",
      regex: /(color|colour|quality|best|super|awesome|nice|acha|achcha)/i,
      count: 0,
    },
  ];

  for (const r of positives) {
    for (const lb of loveBuckets) {
      if (lb.regex.test(r.comment)) lb.count += 1;
    }
  }

  const issueBuckets = [
    {
      label: "Size / Fit / Length Mismatch",
      regex: /(size|fit|boro|chhota|tight|loose|length|lamba|short)/i,
      fix: "Upload exact Waist, Length & Hip inch chart + state 'Relaxed Baggy Fit' clearly.",
      count: 0,
      sample: "",
    },
    {
      label: "Thin Fabric / Material Expectation",
      regex: /(thin|patla|fabric|kapda|cloth|material|quality|poor|bekar|winter)/i,
      fix: "State 'Lightweight Breathable Polyester' honestly & test white fabric daylight opacity.",
      count: 0,
      sample: "",
    },
    {
      label: "Stitching / Hole / Zip / Damage",
      regex: /(hole|stitch|torn|phata|damage|zip|jeb|pocket|silai)/i,
      fix: "Do 10-second QC check on pocket corners, crotch seam & equal leg length before packing.",
      count: 0,
      sample: "",
    },
    {
      label: "Wrong / Incomplete Product",
      regex: /(wrong|different|dusra|incomplete|alag|missing)/i,
      fix: "Match SKU/color/size sticker with shipping label before sealing polybag.",
      count: 0,
      sample: "",
    },
  ];

  for (const r of negatives) {
    for (const ib of issueBuckets) {
      if (ib.regex.test(r.comment)) {
        ib.count += 1;
        if (!ib.sample) ib.sample = `${r.stars}★ (${r.seller}): "${r.comment}"`;
      }
    }
  }

  return {
    totalPositives: positives.length,
    totalNegatives: negatives.length,
    loveBuckets: loveBuckets.sort((a, b) => b.count - a.count),
    issueBuckets: issueBuckets.sort((a, b) => b.count - a.count),
  };
}

export default function CompetitorReviewsPage() {
  const [data, setData] = useState<CompetitorReviewsPayload | null>(null);
  const [sellerFilter, setSellerFilter] = useState("ALL");
  const [starFilter, setStarFilter] = useState("ALL");
  const [scanning, setScanning] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);

  async function loadData() {
    const res = await fetch("/api/competitor-reviews", { cache: "no-store" });
    if (res.ok) setData((await res.json()) as CompetitorReviewsPayload);
  }

  useEffect(() => {
    loadData();
  }, []);

  async function handleScanRandomCompetitors() {
    setScanning(true);
    setMsg(
      "Opening Chrome to pick 6 random Men's Track/Baggy Pant competitors & fetch their reviews... Please wait 1-2 minutes."
    );
    try {
      const res = await fetch("/api/competitor-reviews", { method: "POST" });
      const payload = await res.json();
      if (!res.ok) {
        setMsg(payload.error || "Competitor scan failed.");
        return;
      }
      setData(payload as CompetitorReviewsPayload);
      setMsg(
        `Scanned ${payload.competitors?.length || 0} random Men's Track/Baggy Pant stores & collected ${payload.reviews?.length || 0} reviews!`
      );
    } catch {
      setMsg("Error running random competitor scan.");
    } finally {
      setScanning(false);
    }
  }

  const marketSummary = useMemo(() => {
    if (!data) return null;
    return analyzeReviewBuckets(data.reviews);
  }, [data]);

  const storeSummaries = useMemo(() => {
    if (!data) return [];
    return data.competitors.map((comp) => {
      const compReviews = data.reviews.filter((r) => r.seller === comp.seller);
      const analysis = analyzeReviewBuckets(compReviews);
      const topIssue =
        analysis.issueBuckets.find((b) => b.count > 0) || null;
      const topLove = analysis.loveBuckets.find((b) => b.count > 0) || null;
      return {
        ...comp,
        reviewsLoaded: compReviews.length,
        topLove,
        topIssue,
      };
    });
  }, [data]);

  const filteredReviews = useMemo(() => {
    if (!data) return [];
    return data.reviews.filter((r) => {
      if (sellerFilter !== "ALL" && r.seller !== sellerFilter) return false;
      if (starFilter === "LE3") return r.stars <= 3;
      if (starFilter !== "ALL" && Math.floor(r.stars) !== Number(starFilter))
        return false;
      return true;
    });
  }, [data, sellerFilter, starFilter]);

  return (
    <div className="max-w-7xl mx-auto px-4 py-6 space-y-6">
      <header className="bg-slate-900 text-white rounded-2xl p-6 flex flex-col md:flex-row md:items-center md:justify-between gap-4">
        <div>
          <span className="inline-block text-xs font-bold uppercase tracking-wider bg-amber-400 text-slate-950 px-2.5 py-0.5 rounded mb-2">
            Random Track &amp; Baggy Pant Competitors
          </span>
          <h1 className="text-2xl font-bold flex items-center gap-2">
            <Users className="w-6 h-6 text-amber-400" />
            Market Competitor Reviews &amp; Issue Solver
          </h1>
          <p className="text-sm text-slate-300 mt-1">
            Meesho ke random Men&apos;s Track Pant / Baggy Pant sellers ke
            customer reviews &mdash; market me kya pasand aa raha hai aur kya
            issues aa rahe hain.
          </p>
        </div>
        <div className="flex flex-wrap gap-2.5">
          <button
            onClick={handleScanRandomCompetitors}
            disabled={scanning}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg bg-blue-600 hover:bg-blue-500 disabled:opacity-60 text-sm font-semibold"
          >
            <RefreshCw
              className={`w-4 h-4 ${scanning ? "animate-spin" : ""}`}
            />
            {scanning
              ? "Scanning Random Competitors..."
              : "Scan Random Competitors (Chrome)"}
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

      {/* Market-Wide Summary: What Buyers Love vs What Issues They Face */}
      {marketSummary && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <section className="bg-emerald-50 border border-emerald-200 rounded-xl p-5 space-y-3">
            <h2 className="text-base font-bold text-emerald-950 flex items-center gap-2">
              <ThumbsUp className="w-5 h-5 text-emerald-700" />
              Market Me Customers Ko Kya Pasand Aa Raha Hai (
              {marketSummary.totalPositives} Positive Reviews)
            </h2>
            <div className="space-y-2">
              {marketSummary.loveBuckets.map((lb) => (
                <div
                  key={lb.label}
                  className="bg-white border border-emerald-200 rounded-lg px-3 py-2 flex items-center justify-between text-xs"
                >
                  <span className="font-semibold text-slate-900">
                    {lb.label}
                  </span>
                  <span className="font-bold bg-emerald-100 text-emerald-800 px-2 py-0.5 rounded">
                    {lb.count} mentions
                  </span>
                </div>
              ))}
            </div>
          </section>

          <section className="bg-red-50 border border-red-200 rounded-xl p-5 space-y-3">
            <h2 className="text-base font-bold text-red-950 flex items-center gap-2">
              <ThumbsDown className="w-5 h-5 text-red-700" />
              Market Ke Main Issues &amp; Unka Solution (
              {marketSummary.totalNegatives} 1★–3★ Reviews)
            </h2>
            <div className="space-y-2">
              {marketSummary.issueBuckets.map((ib) => (
                <div
                  key={ib.label}
                  className="bg-white border border-red-200 rounded-lg p-2.5 text-xs space-y-1"
                >
                  <div className="flex items-center justify-between">
                    <span className="font-bold text-slate-900">{ib.label}</span>
                    <span className="font-bold bg-red-100 text-red-800 px-2 py-0.5 rounded">
                      {ib.count} complaints
                    </span>
                  </div>
                  <div className="text-emerald-800">
                    <strong>Solve for NestStylein:</strong> {ib.fix}
                  </div>
                </div>
              ))}
            </div>
          </section>
        </div>
      )}

      {/* Store-Wise Competitor Breakdown */}
      <section className="bg-white rounded-xl border border-slate-200 p-5 space-y-4">
        <h2 className="text-base font-bold flex items-center gap-2 text-slate-900">
          <Lightbulb className="w-4 h-4 text-amber-600" />
          Store-Wise Competitor Summary (Kis Store Me Kya Issue Hai)
        </h2>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          {storeSummaries.map((st) => (
            <div
              key={st.supplierId}
              className="border border-slate-200 rounded-xl p-4 bg-slate-50 space-y-2.5 text-xs"
            >
              <div className="flex items-center justify-between">
                <span className="font-bold text-sm text-slate-900">
                  {st.seller}
                </span>
                <span className="font-bold bg-slate-200 text-slate-800 px-2 py-0.5 rounded">
                  ₹{st.price} &bull; {st.averageRating}★ ({st.ratingCount})
                </span>
              </div>
              <div className="text-slate-600 line-clamp-2">
                {st.productTitle}
              </div>
              <div className="bg-emerald-50 border border-emerald-200 rounded p-2 text-emerald-900">
                <strong>Strength:</strong>{" "}
                {st.topLove
                  ? `${st.topLove.label} (${st.topLove.count} mentions)`
                  : "Good overall buyer response"}
              </div>
              <div className="bg-red-50 border border-red-200 rounded p-2 text-red-900">
                <strong>Main Issue:</strong>{" "}
                {st.topIssue
                  ? `${st.topIssue.label} (${st.topIssue.count} complaints)`
                  : "No major recurring issue in sample"}
              </div>
              <div className="flex items-center justify-between pt-1">
                <span className="text-slate-500">
                  {st.reviewsLoaded} reviews loaded
                </span>
                <a
                  href={st.productUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="text-blue-600 hover:underline inline-flex items-center gap-1"
                >
                  Open Listing <ExternalLink className="w-3 h-3" />
                </a>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* Filter & Individual Reviews */}
      {data && (
        <div className="space-y-4">
          <div className="bg-white rounded-xl border border-slate-200 p-4 flex flex-wrap items-center justify-between gap-3">
            <select
              value={sellerFilter}
              onChange={(e) => setSellerFilter(e.target.value)}
              className="rounded-lg border border-slate-300 px-3 py-1.5 text-xs font-semibold text-slate-700"
            >
              <option value="ALL">All Competitor Stores</option>
              {data.competitors.map((c) => (
                <option key={c.supplierId} value={c.seller}>
                  {c.seller} (₹{c.price})
                </option>
              ))}
            </select>

            <div className="flex flex-wrap items-center gap-2">
              {[
                { val: "ALL", label: "All Stars" },
                { val: "LE3", label: "1★–3★ (Issues)" },
                { val: "5", label: "5★" },
                { val: "4", label: "4★" },
                { val: "3", label: "3★" },
                { val: "2", label: "2★" },
                { val: "1", label: "1★" },
              ].map((s) => (
                <button
                  key={s.val}
                  onClick={() => setStarFilter(s.val)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-semibold ${
                    starFilter === s.val
                      ? "bg-blue-600 text-white"
                      : "bg-slate-100 text-slate-700 hover:bg-slate-200"
                  }`}
                >
                  {s.label}
                </button>
              ))}
            </div>
          </div>

          <div className="space-y-3">
            <div className="text-xs font-bold text-slate-500 uppercase">
              Showing {filteredReviews.length} Competitor Reviews
            </div>
            {filteredReviews.map((rev, idx) => (
              <div
                key={`${rev.reviewId || rev.seller}-${idx}`}
                className={`rounded-xl border p-4 bg-white space-y-1.5 ${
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
                      {rev.seller}
                    </span>
                    <span className="text-xs text-slate-500">
                      {rev.reviewer}
                    </span>
                  </div>
                  <a
                    href={rev.productUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="text-xs text-blue-600 hover:underline inline-flex items-center gap-1"
                  >
                    ₹{rev.price} &bull; {rev.productTitle.slice(0, 48)}
                    <ExternalLink className="w-3 h-3" />
                  </a>
                </div>
                <p className="text-sm text-slate-900 font-medium">
                  {rev.comment}
                </p>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

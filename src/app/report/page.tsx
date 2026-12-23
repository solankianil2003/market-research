"use client";

import Link from "next/link";
import React, { useEffect, useState } from "react";
import { ArrowLeft, Printer } from "lucide-react";
import { calculateUnitEconomics } from "@/lib/tracker";
import { TrackerState } from "@/lib/types";

interface ReportPayload {
  generatedAt: string;
  state: TrackerState;
  storeReviewsCount: number;
  competitorReviewsCount: number;
  competitorStoresCount: number;
  lowReviewsSample: Array<{
    seller?: string;
    store?: string;
    stars: number;
    comment: string;
    productTitle: string;
  }>;
}

export default function DailyReportPage() {
  const [data, setData] = useState<ReportPayload | null>(null);

  useEffect(() => {
    fetch("/api/report-data", { cache: "no-store" })
      .then((r) => r.json())
      .then((d) => setData(d as ReportPayload));
  }, []);

  if (!data) {
    return (
      <div className="min-h-screen flex items-center justify-center text-slate-600 text-sm">
        Preparing Daily Market Research Documentation...
      </div>
    );
  }

  const { state } = data;
  const dateLabel = new Date(data.generatedAt).toLocaleDateString("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    timeZone: "Asia/Kolkata",
  });

  const productsWithEcon = state.products.map((p) => ({
    ...p,
    econ: calculateUnitEconomics(p.price, p.netQuantity, state.marginConfig),
  }));
  const profitableOnly = productsWithEcon
    .filter((p) => p.econ.verdict === "PROFITABLE")
    .slice(0, 25);

  const uniqueKeywords = Array.from(
    new Set([
      ...state.keywords.map((k) => k.keyword),
      ...state.keywords.flatMap((k) => k.googleSuggestions),
    ])
  ).slice(0, 30);

  return (
    <div className="max-w-5xl mx-auto px-6 py-6 bg-white text-slate-900">
      {/* Toolbar hidden when printing to PDF */}
      <div className="print:hidden flex items-center justify-between bg-slate-900 text-white rounded-xl p-4 mb-6">
        <div>
          <div className="font-bold text-sm">
            Daily Meesho Research Documentation ({dateLabel})
          </div>
          <div className="text-xs text-slate-300">
            Click &ldquo;Save as PDF&rdquo; and choose &ldquo;Save as PDF&rdquo;
            in the print dialog.
          </div>
        </div>
        <div className="flex gap-2">
          <Link
            href="/"
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-slate-800 text-xs font-semibold border border-slate-700"
          >
            <ArrowLeft className="w-4 h-4" /> Back
          </Link>
          <button
            onClick={() => window.print()}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-blue-600 hover:bg-blue-500 text-xs font-semibold"
          >
            <Printer className="w-4 h-4" /> Save / Print PDF
          </button>
        </div>
      </div>

      {/* Printable A4 Document */}
      <div className="space-y-6 text-xs leading-relaxed">
        <header className="border-b-2 border-slate-900 pb-4">
          <div className="text-[10px] font-bold uppercase tracking-widest text-blue-700">
            NestStylein &bull; Daily Market Research Documentation
          </div>
          <h1 className="text-2xl font-bold text-slate-900 mt-1">
            Meesho Men&apos;s Baggy &amp; Track Pant Research Report
          </h1>
          <p className="text-slate-600 mt-1">
            Generated: {dateLabel} (IST) &bull; Ready Product Cost: ₹
            {state.marginConfig.cogsPerPiece} &bull; Break-Even: ₹
            {
              calculateUnitEconomics(389, 1, state.marginConfig)
                .breakEvenPrice
            }
          </p>
        </header>

        {/* Summary KPIs */}
        <section className="grid grid-cols-4 gap-3">
          <div className="border border-slate-300 rounded-lg p-3 text-center">
            <div className="text-lg font-bold">{state.products.length}</div>
            <div className="text-[10px] uppercase text-slate-500">
              Tracked Listings
            </div>
          </div>
          <div className="border border-slate-300 rounded-lg p-3 text-center">
            <div className="text-lg font-bold text-emerald-700">
              {profitableOnly.length}
            </div>
            <div className="text-[10px] uppercase text-slate-500">
              Profitable Listings
            </div>
          </div>
          <div className="border border-slate-300 rounded-lg p-3 text-center">
            <div className="text-lg font-bold text-blue-700">
              {uniqueKeywords.length}
            </div>
            <div className="text-[10px] uppercase text-slate-500">
              Active Keywords
            </div>
          </div>
          <div className="border border-slate-300 rounded-lg p-3 text-center">
            <div className="text-lg font-bold text-amber-700">
              {data.storeReviewsCount + data.competitorReviewsCount}
            </div>
            <div className="text-[10px] uppercase text-slate-500">
              Total Reviews Audited
            </div>
          </div>
        </section>

        {/* Keyword Bank */}
        <section className="space-y-2">
          <h2 className="text-sm font-bold border-l-4 border-blue-600 pl-2">
            1. Verified Trending Keywords (Meesho + Google India)
          </h2>
          <div className="flex flex-wrap gap-1.5">
            {uniqueKeywords.map((kw) => (
              <span
                key={kw}
                className="border border-slate-300 rounded px-2 py-0.5 text-[11px]"
              >
                {kw}
              </span>
            ))}
          </div>
        </section>

        {/* Profitable Competitors Table */}
        <section className="space-y-2">
          <h2 className="text-sm font-bold border-l-4 border-emerald-600 pl-2">
            2. Top Profitable Competitors (Price-War Sellers Excluded)
          </h2>
          <table className="w-full border-collapse border border-slate-300 text-[11px]">
            <thead>
              <tr className="bg-slate-100">
                <th className="border border-slate-300 px-2 py-1.5 text-left">
                  Product Title
                </th>
                <th className="border border-slate-300 px-2 py-1.5">Price</th>
                <th className="border border-slate-300 px-2 py-1.5">Rating</th>
                <th className="border border-slate-300 px-2 py-1.5">
                  Est. Net Profit
                </th>
              </tr>
            </thead>
            <tbody>
              {profitableOnly.map((p) => (
                <tr key={p.id}>
                  <td className="border border-slate-300 px-2 py-1">
                    {p.title}
                  </td>
                  <td className="border border-slate-300 px-2 py-1 text-center font-bold">
                    ₹{p.price}
                  </td>
                  <td className="border border-slate-300 px-2 py-1 text-center">
                    {p.rating}★ ({p.ratingCount})
                  </td>
                  <td className="border border-slate-300 px-2 py-1 text-center font-bold text-emerald-700">
                    ₹{p.econ.estimatedNetProfit}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </section>

        {/* 1-3 Star Review Complaints */}
        <section className="space-y-2">
          <h2 className="text-sm font-bold border-l-4 border-red-600 pl-2">
            3. Real 1★–3★ Customer Complaints &amp; Quality Rules
          </h2>
          <ul className="list-disc pl-5 space-y-1 text-[11px]">
            {data.lowReviewsSample.map((r, i) => (
              <li key={i}>
                <strong>
                  {r.stars}★ ({r.seller || r.store}):
                </strong>{" "}
                &ldquo;{r.comment}&rdquo;
              </li>
            ))}
          </ul>
        </section>

        {/* NestStylein Ready-to-Upload Listing */}
        <section className="border border-slate-300 rounded-lg p-4 bg-slate-50 space-y-2">
          <h2 className="text-sm font-bold text-slate-900">
            4. Ready-to-Upload Listing Summary (NestStylein)
          </h2>
          <p>
            <strong>Title:</strong> Men&apos;s White Korean Baggy Fit Track
            Pants | Side Stripe Loose Fit Wide Leg Sportswear Bottom | Stylish
            Oversized Casual Lower for Men
          </p>
          <p>
            <strong>Recommended Price:</strong> ₹379 &ndash; ₹399 (Net Profit
            ~₹80–₹100 after ₹170 cost + ₹10 packaging + ₹5 petrol/handling +
            ₹88.50 shipping/GST + 25% RTO buffer)
          </p>
          <p>
            <strong>Supplier:</strong> NestStylein c/o Meesho &bull;{" "}
            <strong>Manufacturer &amp; Packer:</strong> YUVAIN, Surat, Gujarat,
            India - 395013 &bull; <strong>Net Weight:</strong> 200g &bull;{" "}
            <strong>Sizes:</strong> S (28/37/38 in) to XXL (36/40/46 in)
          </p>
        </section>
      </div>
    </div>
  );
}

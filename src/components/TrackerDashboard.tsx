"use client";

import Link from "next/link";
import React, { useEffect, useMemo, useState } from "react";
import {
  Activity,
  CheckCircle2,
  ClipboardCopy,
  Clock,
  Download,
  ExternalLink,
  FileText,
  Plus,
  RefreshCw,
  Search,
  Trash2,
  TrendingUp,
} from "lucide-react";
import {
  MarginConfig,
  TrackerState,
  UnitEconomicsResult,
} from "@/lib/types";

function computeEconomics(
  price: number,
  netQuantity: number,
  config: MarginConfig
): UnitEconomicsResult {
  const qty = Math.max(1, netQuantity || 1);
  const baseShipping =
    qty > 1 ? config.shippingForwardCombo : config.shippingForwardSingle;
  const shippingWithGst = baseShipping * (1 + config.shippingGstRate / 100);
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

export default function TrackerDashboard({
  initialState,
}: {
  initialState: TrackerState;
}) {
  const [state, setState] = useState<TrackerState>(initialState);
  const [scanning, setScanning] = useState(false);
  const [meeshoScanning, setMeeshoScanning] = useState(false);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const [newKeyword, setNewKeyword] = useState("");
  const [newProductUrl, setNewProductUrl] = useState("");
  const [newProductTitle, setNewProductTitle] = useState("");
  const [newProductPrice, setNewProductPrice] = useState("389");
  const [newProductQty, setNewProductQty] = useState("1");
  const [listingPrice, setListingPrice] = useState("389");
  const [historyFilterId, setHistoryFilterId] = useState("ALL");
  const [profitableOnly, setProfitableOnly] = useState(false);
  const [copiedListing, setCopiedListing] = useState(false);
  const [copiedBookmarklet, setCopiedBookmarklet] = useState(false);
  const [appOrigin, setAppOrigin] = useState("http://localhost:3000");
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  async function fetchState() {
    try {
      const res = await fetch("/api/state", { cache: "no-store" });
      const data = (await res.json()) as TrackerState;
      setState(data);
    } catch {
      setErrorMsg("Failed to refresh tracker state.");
    }
  }

  useEffect(() => {
    if (typeof window !== "undefined") {
      setAppOrigin(window.location.origin);
    }
    fetchState();
  }, []);

  async function handleRunScan() {
    setScanning(true);
    setErrorMsg(null);
    setStatusMsg(null);
    try {
      const res = await fetch("/api/cron/track", { method: "POST" });
      const data = (await res.json()) as TrackerState;
      setState(data);
      if (data.logs && data.logs[0]) {
        setStatusMsg(data.logs[0].summary);
      }
    } catch {
      setErrorMsg("Keyword scan failed. Check network or server logs.");
    } finally {
      setScanning(false);
    }
  }

  async function handleRunMeeshoChromeScan() {
    setMeeshoScanning(true);
    setErrorMsg(null);
    setStatusMsg(
      "Opening Chrome window to scan live Meesho listings... Please wait 30-60 seconds."
    );
    try {
      const res = await fetch("/api/local-scan", { method: "POST" });
      const data = await res.json();
      if (!res.ok) {
        setErrorMsg(data.error || "Meesho Chrome scan failed.");
        setStatusMsg(null);
        return;
      }
      if (data.state) {
        setState(data.state as TrackerState);
      }
      setStatusMsg(
        data.state?.logs?.[0]?.summary ||
          "Live Meesho Chrome scan completed!"
      );
    } catch {
      setErrorMsg("Meesho Chrome scan failed. Check terminal logs.");
      setStatusMsg(null);
    } finally {
      setMeeshoScanning(false);
    }
  }

  async function handleAddKeyword(e: React.FormEvent) {
    e.preventDefault();
    if (!newKeyword.trim()) return;
    setErrorMsg(null);
    const res = await fetch("/api/state", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "add_keyword", keyword: newKeyword }),
    });
    if (res.ok) {
      setState((await res.json()) as TrackerState);
      setNewKeyword("");
    }
  }

  async function handleRemoveKeyword(keyword: string) {
    const res = await fetch("/api/state", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "remove_keyword", keyword }),
    });
    if (res.ok) setState((await res.json()) as TrackerState);
  }

  async function handleAddProduct(e: React.FormEvent) {
    e.preventDefault();
    setErrorMsg(null);
    const res = await fetch("/api/state", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        action: "add_product",
        url: newProductUrl,
        title: newProductTitle || "Custom Track Pant Listing",
        price: Number(newProductPrice),
        netQuantity: Number(newProductQty),
      }),
    });
    const data = await res.json();
    if (!res.ok) {
      setErrorMsg(data.error || "Could not add product.");
      return;
    }
    setState(data as TrackerState);
    setNewProductUrl("");
    setNewProductTitle("");
  }

  async function handleRemoveProduct(id: string) {
    const res = await fetch("/api/state", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "remove_product", id }),
    });
    if (res.ok) setState((await res.json()) as TrackerState);
  }

  async function handleMarginChange(
    field: keyof MarginConfig,
    value: number
  ) {
    if (!state) return;
    const updatedConfig = { ...state.marginConfig, [field]: value };
    setState({ ...state, marginConfig: updatedConfig });
    await fetch("/api/state", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        action: "update_margin_config",
        marginConfig: updatedConfig,
      }),
    });
  }

  function handleExportCsv() {
    if (!state) return;
    const headers = [
      "Product ID",
      "Seller",
      "Price",
      "Qty",
      "Rating",
      "Rating Count",
      "Rating Delta",
      "Est Net Profit",
      "Verdict",
      "Fetch Status",
      "Title",
    ];
    const rows = state.products.map((p) => {
      const econ = computeEconomics(p.price, p.netQuantity, state.marginConfig);
      return [
        p.id,
        `"${p.seller}"`,
        p.price,
        p.netQuantity,
        p.rating,
        p.ratingCount,
        p.ratingDelta,
        econ.estimatedNetProfit,
        econ.verdict,
        p.fetchStatus,
        `"${p.title.replace(/"/g, '""')}"`,
      ].join(",");
    });
    const csv = [headers.join(","), ...rows].join("\n");
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `meesho-baggy-report-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  }

  const profitableCount = useMemo(() => {
    if (!state) return 0;
    return state.products.filter(
      (p) =>
        computeEconomics(p.price, p.netQuantity, state.marginConfig).verdict ===
        "PROFITABLE"
    ).length;
  }, [state]);

  const listingEcon = useMemo(() => {
    if (!state) return null;
    return computeEconomics(
      Number(listingPrice) || 349,
      1,
      state.marginConfig
    );
  }, [state, listingPrice]);

  const generatedListing = useMemo(() => {
    const topKeywords = (state?.keywords || [])
      .slice()
      .sort((a, b) => b.competitorTitleMatches - a.competitorTitleMatches)
      .slice(0, 5)
      .map((k) => k.keyword);

    const title =
      "Men's White Korean Baggy Fit Track Pants | Side Stripe Loose Fit Wide Leg Sportswear Bottom | Stylish Oversized Casual Lower for Men";

    const description = `This men's white relaxed/baggy fit track pant is designed with a clean and modern athletic appearance featuring a sleek contrast black side stripe, suitable for sports activities, gym training, and stylish casual streetwear. Made from lightweight and breathable textured Polyester knit (200g), it allows smooth airflow and supports easy movement during running, stretching, travel, and daily wear.

• Fabric: Lightweight, quick-dry breathable Polyester
• Fit & Style: Korean Baggy / Relaxed Straight Wide-Leg Fit (Open Hem)
• Pattern: Solid White with Contrast Black Side Stripe
• Waist & Closure: Elasticated Waistband with Adjustable Drawstring
• Pockets: Functional Side-Seam Pockets
• Net Quantity (N): 1
• Net Weight: 200g
• Country of Origin: India

Sizes (Exact Measurements):
• S (Waist Size: 28 in, Length Size: 37 in, Hip Size: 38 in)
• M (Waist Size: 30 in, Length Size: 38 in, Hip Size: 40 in)
• L (Waist Size: 32 in, Length Size: 39 in, Hip Size: 42 in)
• XL (Waist Size: 34 in, Length Size: 40 in, Hip Size: 44 in)
• XXL (Waist Size: 36 in, Length Size: 40 in, Hip Size: 46 in)

Top Researched Keywords Included: ${topKeywords.join(", ")}`;

    const fullPack = `=== MEESHO READY-TO-UPLOAD LISTING (NestStylein) ===
Selling Price: ₹${Number(listingPrice) || 349}
Supplier Information: NestStylein c/o Meesho
Manufacturer Information: YUVAIN, Surat, Gujarat, India - 395013
Packer Information: YUVAIN, Surat, Gujarat, India - 395013
Net Weight (g): 200

Title:
${title}

Attributes:
- Generic Name: Track Pants
- Color: White
- Fabric: Polyester
- Fit / Shape: Straight
- Length: Full Length
- Waist Rise: Mid Rise
- Waist Closure: Drawstring
- Pattern: Striped (Stripes)
- Occasion: Casual / Sporty
- Net Quantity (N): 1
- Country of Origin: India

Description:
${description}`;

    return { title, description, fullPack };
  }, [state, listingPrice]);

  async function handleCopyListing() {
    await navigator.clipboard.writeText(generatedListing.fullPack);
    setCopiedListing(true);
    setTimeout(() => setCopiedListing(false), 2500);
  }

  const bookmarkletCode = useMemo(() => {
    return `javascript:(function(){try{var u=location.href;if(!u.includes('meesho.com/')){alert('Open a Meesho product page first!');return;}var h1=document.querySelector('h1');var title=h1?h1.innerText.trim():document.title;var bodyText=document.body.innerText;var pMatch=bodyText.match(/₹\\s*([0-9,]+)/);var rMatch=bodyText.match(/([0-9]\\.[0-9])\\s*★|([0-9]\\.[0-9])\\s*\\n/);var rcMatch=bodyText.match(/([0-9,]+)\\s*Ratings/i);var rvMatch=bodyText.match(/([0-9,]+)\\s*Reviews/i);var payload={url:u,title:title,price:pMatch?Number(pMatch[1].replace(/,/g,'')):0,rating:rMatch?Number(rMatch[1]||rMatch[2]):0,ratingCount:rcMatch?Number(rcMatch[1].replace(/,/g,'')):0,reviewCount:rvMatch?Number(rvMatch[1].replace(/,/g,'')):0};fetch('${appOrigin}/api/sync',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(payload)}).then(function(r){return r.json()}).then(function(d){alert(d.ok?'Synced live to NestStylein Tracker! Price: ₹'+d.product.price:'Sync error: '+(d.error||'Unknown'));}).catch(function(e){alert('Sync failed: '+e.message);});}catch(e){alert('Error: '+e.message);}})();`;
  }, [appOrigin]);

  async function handleCopyBookmarklet() {
    await navigator.clipboard.writeText(bookmarkletCode);
    setCopiedBookmarklet(true);
    setTimeout(() => setCopiedBookmarklet(false), 2500);
  }

  const filteredHistory = useMemo(() => {
    const records = state?.historyRecords || [];
    if (historyFilterId === "ALL") return records.slice(0, 40);
    return records.filter((r) => r.productId === historyFilterId).slice(0, 40);
  }, [state, historyFilterId]);

  return (
    <div className="max-w-7xl mx-auto px-4 py-6 space-y-6">
      {/* Header */}
      <header className="bg-slate-900 text-white rounded-2xl p-6 flex flex-col md:flex-row md:items-center md:justify-between gap-4 shadow-sm">
        <div>
          <span className="inline-block text-xs font-bold uppercase tracking-wider bg-amber-400 text-slate-950 px-2.5 py-0.5 rounded mb-2">
            NestStylein &bull; Men&apos;s Baggy &amp; Side-Stripe Track Pants Market
          </span>
          <h1 className="text-2xl font-bold">
            Meesho Full Market Research &amp; Profit Tracker
          </h1>
          <p className="text-sm text-slate-300 mt-1">
            Automated hourly cron-ready backend &bull; Last scan:{" "}
            {state.lastRunAt
              ? new Date(state.lastRunAt).toLocaleString("en-IN", {
                  timeZone: "Asia/Kolkata",
                })
              : "Never"}
          </p>
        </div>
        <div className="flex flex-wrap gap-2.5">
          <Link
            href="/store-reviews"
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-sm font-semibold text-white"
          >
            3-Store Reviews &rarr;
          </Link>
          <Link
            href="/competitor-reviews"
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg bg-amber-500 hover:bg-amber-400 text-sm font-semibold text-slate-950"
          >
            Market Reviews &rarr;
          </Link>
          <Link
            href="/report"
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg bg-purple-600 hover:bg-purple-500 text-sm font-semibold text-white"
          >
            <FileText className="w-4 h-4" />
            Daily PDF
          </Link>
          <button
            onClick={handleExportCsv}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-sm font-medium border border-slate-700"
          >
            <Download className="w-4 h-4" />
            Export CSV
          </button>
          <button
            onClick={handleRunScan}
            disabled={scanning || meeshoScanning}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg bg-slate-800 hover:bg-slate-700 disabled:opacity-60 text-sm font-medium border border-slate-700"
          >
            <RefreshCw className={`w-4 h-4 ${scanning ? "animate-spin" : ""}`} />
            {scanning ? "Scanning Keywords..." : "Scan Keywords"}
          </button>
          <button
            onClick={handleRunMeeshoChromeScan}
            disabled={meeshoScanning || scanning}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg bg-blue-600 hover:bg-blue-500 disabled:opacity-60 text-sm font-semibold"
          >
            <RefreshCw
              className={`w-4 h-4 ${meeshoScanning ? "animate-spin" : ""}`}
            />
            {meeshoScanning ? "Scanning Meesho..." : "Scan Meesho (Chrome)"}
          </button>
        </div>
      </header>

      {/* Personal Chrome Live Sync Bar */}
      <div className="bg-blue-50 border border-blue-200 rounded-xl p-4 text-xs text-slate-700">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
          <div>
            <div className="font-bold text-slate-900 text-sm">
              1-Click Personal Chrome Sync (Live Meesho Data)
            </div>
            <div className="text-xs text-slate-600 mt-0.5">
              Google India keywords har scan me automatically live update hote
              hain. Meesho product prices &amp; ratings ko apne Chrome browser
              se live sync karne ke liye{" "}
              <strong>Sync to NestStylein</strong> button ko Bookmarks bar me
              drag karein aur kisi bhi Meesho product page par click karein.
            </div>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <a
              href={bookmarkletCode}
              onClick={(e) => e.preventDefault()}
              draggable
              className="px-3 py-2 rounded-lg bg-slate-900 text-white font-semibold text-xs cursor-grab"
            >
              Sync to NestStylein
            </a>
            <button
              onClick={handleCopyBookmarklet}
              className="px-3 py-2 rounded-lg bg-blue-600 hover:bg-blue-500 text-white font-semibold text-xs"
            >
              {copiedBookmarklet ? "Copied!" : "Copy Bookmarklet"}
            </button>
          </div>
        </div>
      </div>

      {statusMsg && (
        <div className="bg-emerald-50 border border-emerald-200 text-emerald-900 text-sm rounded-xl p-3 font-medium">
          {statusMsg}
        </div>
      )}

      {errorMsg && (
        <div className="bg-red-50 border border-red-200 text-red-800 text-sm rounded-xl p-3">
          {errorMsg}
        </div>
      )}

      {/* KPI Strip */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        <div className="bg-white rounded-xl border border-slate-200 p-4">
          <div className="text-xs text-slate-500 uppercase font-semibold">
            Tracked Niche Listings
          </div>
          <div className="text-2xl font-bold mt-1">{state.products.length}</div>
        </div>
        <div className="bg-white rounded-xl border border-slate-200 p-4">
          <div className="text-xs text-slate-500 uppercase font-semibold">
            Profitable Listings
          </div>
          <div className="text-2xl font-bold text-emerald-600 mt-1">
            {profitableCount} / {state.products.length}
          </div>
        </div>
        <div className="bg-white rounded-xl border border-slate-200 p-4">
          <div className="text-xs text-slate-500 uppercase font-semibold">
            Niche Keywords Monitored
          </div>
          <div className="text-2xl font-bold text-blue-600 mt-1">
            {state.keywords.length}
          </div>
        </div>
        <div className="bg-white rounded-xl border border-slate-200 p-4">
          <div className="text-xs text-slate-500 uppercase font-semibold">
            Automated Runs Logged
          </div>
          <div className="text-2xl font-bold mt-1">{state.logs.length}</div>
        </div>
      </div>

      {/* Margin / COGS Configurator */}
      <section className="bg-white rounded-xl border border-slate-200 p-5">
        <h2 className="text-base font-bold flex items-center gap-2 mb-3">
          <TrendingUp className="w-4 h-4 text-blue-600" />
          Your Unit Economics Settings (Used to Filter Profitable vs Price-War)
        </h2>
        <div className="grid grid-cols-2 md:grid-cols-6 gap-3">
          <label className="text-xs text-slate-600">
            Ready Cost / Pc (₹)
            <input
              type="number"
              value={state.marginConfig.cogsPerPiece}
              onChange={(e) =>
                handleMarginChange("cogsPerPiece", Number(e.target.value))
              }
              className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-1.5 text-sm font-semibold text-slate-900"
            />
          </label>
          <label className="text-xs text-slate-600">
            Packaging + Label (₹)
            <input
              type="number"
              value={state.marginConfig.packagingCost}
              onChange={(e) =>
                handleMarginChange("packagingCost", Number(e.target.value))
              }
              className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-1.5 text-sm font-semibold text-slate-900"
            />
          </label>
          <label className="text-xs text-slate-600">
            Petrol / Handling (₹)
            <input
              type="number"
              value={state.marginConfig.localHandlingCost ?? 5}
              onChange={(e) =>
                handleMarginChange("localHandlingCost", Number(e.target.value))
              }
              className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-1.5 text-sm font-semibold text-slate-900"
            />
          </label>
          <label className="text-xs text-slate-600">
            Single Shipping (₹)
            <input
              type="number"
              value={state.marginConfig.shippingForwardSingle}
              onChange={(e) =>
                handleMarginChange(
                  "shippingForwardSingle",
                  Number(e.target.value)
                )
              }
              className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-1.5 text-sm font-semibold text-slate-900"
            />
          </label>
          <label className="text-xs text-slate-600">
            Combo Shipping (₹)
            <input
              type="number"
              value={state.marginConfig.shippingForwardCombo}
              onChange={(e) =>
                handleMarginChange(
                  "shippingForwardCombo",
                  Number(e.target.value)
                )
              }
              className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-1.5 text-sm font-semibold text-slate-900"
            />
          </label>
          <label className="text-xs text-slate-600">
            RTO + Return Buffer (%)
            <input
              type="number"
              value={state.marginConfig.rtoRatePercent}
              onChange={(e) =>
                handleMarginChange("rtoRatePercent", Number(e.target.value))
              }
              className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-1.5 text-sm font-semibold text-slate-900"
            />
          </label>
        </div>
        <div className="mt-3 text-xs text-slate-600 bg-slate-50 border border-slate-200 rounded-lg px-3 py-2">
          <strong>True Break-Even Selling Price (Single):</strong>{" "}
          <span className="font-bold text-red-700">
            ₹
            {
              computeEconomics(389, 1, state.marginConfig).breakEvenPrice
            }
          </span>{" "}
          (includes ₹{state.marginConfig.cogsPerPiece} product + ₹
          {state.marginConfig.packagingCost} polybag/label + ₹
          {state.marginConfig.localHandlingCost ?? 5} petrol/handling +
          shipping+18% GST + {state.marginConfig.rtoRatePercent}% RTO/return
          buffer). Safe Profitable Target: <strong>₹379 &ndash; ₹416</strong>.
        </div>
      </section>

      {/* Competitor Watchlist & Profitability Table */}
      <section className="bg-white rounded-xl border border-slate-200 p-5 space-y-4">
        <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-2">
          <h2 className="text-base font-bold flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 text-emerald-600" />
            Market Listings &amp; Net Profit Filter ({state.products.length} Total)
          </h2>
          <label className="inline-flex items-center gap-2 text-xs font-semibold text-slate-700 cursor-pointer bg-emerald-50 border border-emerald-200 px-3 py-1.5 rounded-lg">
            <input
              type="checkbox"
              checked={profitableOnly}
              onChange={(e) => setProfitableOnly(e.target.checked)}
              className="rounded text-emerald-600"
            />
            Show Profitable Only (Hide Price-War)
          </label>
        </div>

        <form
          onSubmit={handleAddProduct}
          className="grid grid-cols-1 md:grid-cols-12 gap-2 bg-slate-50 p-3 rounded-lg border border-slate-200"
        >
          <input
            type="url"
            required
            placeholder="Paste Meesho product URL (https://www.meesho.com/.../p/...)"
            value={newProductUrl}
            onChange={(e) => setNewProductUrl(e.target.value)}
            className="md:col-span-5 rounded-lg border border-slate-300 px-3 py-1.5 text-sm"
          />
          <input
            type="text"
            placeholder="Short title"
            value={newProductTitle}
            onChange={(e) => setNewProductTitle(e.target.value)}
            className="md:col-span-3 rounded-lg border border-slate-300 px-3 py-1.5 text-sm"
          />
          <input
            type="number"
            placeholder="Price ₹"
            value={newProductPrice}
            onChange={(e) => setNewProductPrice(e.target.value)}
            className="md:col-span-1 rounded-lg border border-slate-300 px-2 py-1.5 text-sm"
          />
          <input
            type="number"
            min={1}
            placeholder="Qty"
            value={newProductQty}
            onChange={(e) => setNewProductQty(e.target.value)}
            className="md:col-span-1 rounded-lg border border-slate-300 px-2 py-1.5 text-sm"
          />
          <button
            type="submit"
            className="md:col-span-2 inline-flex items-center justify-center gap-1 rounded-lg bg-slate-900 text-white px-3 py-1.5 text-sm font-medium hover:bg-slate-800"
          >
            <Plus className="w-4 h-4" /> Add Listing
          </button>
        </form>

        <div className="overflow-x-auto">
          <table className="w-full text-sm text-left">
            <thead className="bg-slate-100 text-slate-700 text-xs uppercase">
              <tr>
                <th className="px-3 py-2.5">Product &amp; Seller</th>
                <th className="px-3 py-2.5">Price / Qty</th>
                <th className="px-3 py-2.5">Rating &amp; Velocity</th>
                <th className="px-3 py-2.5">Est. Net Profit</th>
                <th className="px-3 py-2.5">Verdict</th>
                <th className="px-3 py-2.5">Status</th>
                <th className="px-3 py-2.5"></th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200">
              {state.products
                .filter((p) => {
                  if (!profitableOnly) return true;
                  return (
                    computeEconomics(p.price, p.netQuantity, state.marginConfig)
                      .verdict === "PROFITABLE"
                  );
                })
                .map((p) => {
                const econ = computeEconomics(
                  p.price,
                  p.netQuantity,
                  state.marginConfig
                );
                return (
                  <tr key={p.id} className="hover:bg-slate-50">
                    <td className="px-3 py-3 max-w-md">
                      <div className="flex items-center gap-1.5">
                        <span className="font-semibold text-slate-900 line-clamp-1">
                          {p.title}
                        </span>
                      </div>
                      <div className="text-xs text-slate-500 mt-0.5 flex items-center gap-2">
                        <span>Seller: {p.seller}</span>
                        <span>&bull; ID: {p.id}</span>
                        <a
                          href={p.url}
                          target="_blank"
                          rel="noreferrer"
                          className="text-blue-600 inline-flex items-center gap-0.5 hover:underline"
                        >
                          Open <ExternalLink className="w-3 h-3" />
                        </a>
                      </div>
                    </td>
                    <td className="px-3 py-3 whitespace-nowrap">
                      <div className="font-bold">₹{p.price}</div>
                      <div className="text-xs text-slate-500">
                        Pack of {p.netQuantity}
                      </div>
                    </td>
                    <td className="px-3 py-3 whitespace-nowrap">
                      <div className="font-medium">
                        {p.rating}★ ({p.ratingCount})
                      </div>
                      <div className="text-xs text-slate-500">
                        Delta: {p.ratingDelta >= 0 ? `+${p.ratingDelta}` : p.ratingDelta}
                      </div>
                    </td>
                    <td className="px-3 py-3 whitespace-nowrap">
                      <div className="font-bold text-slate-900">
                        ₹{econ.estimatedNetProfit}
                      </div>
                      <div className="text-xs text-slate-500">
                        ₹{econ.profitPerPiece}/pc
                      </div>
                    </td>
                    <td className="px-3 py-3 whitespace-nowrap">
                      <span
                        className={`text-xs font-bold px-2 py-0.5 rounded ${
                          econ.verdict === "PROFITABLE"
                            ? "bg-emerald-100 text-emerald-800"
                            : econ.verdict === "LOW MARGIN"
                            ? "bg-amber-100 text-amber-800"
                            : "bg-red-100 text-red-800"
                        }`}
                      >
                        {econ.verdict}
                      </span>
                    </td>
                    <td className="px-3 py-3 whitespace-nowrap text-xs">
                      <span
                        className={`px-2 py-0.5 rounded ${
                          p.fetchStatus === "live"
                            ? "bg-blue-100 text-blue-800"
                            : p.fetchStatus === "blocked"
                            ? "bg-amber-100 text-amber-800"
                            : "bg-slate-100 text-slate-700"
                        }`}
                      >
                        {p.fetchStatus}
                      </span>
                    </td>
                    <td className="px-3 py-3 text-right">
                      <button
                        onClick={() => handleRemoveProduct(p.id)}
                        title="Remove"
                        className="text-slate-400 hover:text-red-600"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>

      {/* Customer-Mindset Keyword Demand Tracker */}
      <section className="bg-white rounded-xl border border-slate-200 p-5 space-y-4">
        <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-2">
          <h2 className="text-base font-bold flex items-center gap-2">
            <Search className="w-4 h-4 text-blue-600" />
            Customer-Mindset Keyword Tracker (Google India Autocomplete + Competitor Usage)
          </h2>
        </div>

        <form onSubmit={handleAddKeyword} className="flex gap-2">
          <input
            type="text"
            placeholder="Add customer search keyword (e.g. white track pant black stripe)"
            value={newKeyword}
            onChange={(e) => setNewKeyword(e.target.value)}
            className="flex-1 rounded-lg border border-slate-300 px-3 py-2 text-sm"
          />
          <button
            type="submit"
            className="inline-flex items-center gap-1 rounded-lg bg-blue-600 text-white px-4 py-2 text-sm font-medium hover:bg-blue-500"
          >
            <Plus className="w-4 h-4" /> Add Keyword
          </button>
        </form>

        {/* Market-wide discovered long-tail keywords */}
        {(() => {
          const uniqueSuggestions = Array.from(
            new Set(state.keywords.flatMap((k) => k.googleSuggestions))
          ).slice(0, 18);
          if (uniqueSuggestions.length === 0) return null;
          return (
            <div className="bg-blue-50 border border-blue-200 rounded-lg p-3">
              <div className="text-xs font-bold text-blue-900 uppercase mb-1.5">
                Live Market-Wide Buyer Search Phrases (Google India)
              </div>
              <div className="flex flex-wrap gap-1.5">
                {uniqueSuggestions.map((s) => (
                  <span
                    key={s}
                    className="text-xs bg-white border border-blue-200 text-blue-900 rounded-md px-2 py-0.5 font-medium"
                  >
                    {s}
                  </span>
                ))}
              </div>
            </div>
          );
        })()}

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
          {state.keywords.map((kw) => (
            <div
              key={kw.keyword}
              className="border border-slate-200 rounded-lg p-3.5 bg-slate-50 flex flex-col justify-between"
            >
              <div>
                <div className="flex items-start justify-between gap-2">
                  <div className="font-semibold text-sm text-slate-900">
                    {kw.keyword}
                  </div>
                  <button
                    onClick={() => handleRemoveKeyword(kw.keyword)}
                    className="text-slate-400 hover:text-red-600"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
                <div className="text-xs text-slate-600 mt-1 flex gap-3">
                  <span>
                    Competitor Titles:{" "}
                    <strong>{kw.competitorTitleMatches}</strong>/
                    {state.products.length}
                  </span>
                  <span>
                    Live Suggestions: <strong>{kw.suggestionCount}</strong>
                  </span>
                </div>
                {kw.googleSuggestions.length > 0 && (
                  <div className="mt-2 flex flex-wrap gap-1">
                    {kw.googleSuggestions.slice(0, 5).map((s) => (
                      <span
                        key={s}
                        className="text-[11px] bg-white border border-slate-200 rounded px-1.5 py-0.5 text-slate-700"
                      >
                        {s}
                      </span>
                    ))}
                  </div>
                )}
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* Ready-to-Upload Listing Generator (NestStylein) */}
      <section className="bg-white rounded-xl border-2 border-blue-200 p-5 space-y-4">
        <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-3">
          <div>
            <span className="inline-block text-[11px] font-bold uppercase tracking-wider bg-emerald-100 text-emerald-800 px-2 py-0.5 rounded mb-1">
              Store Name Verified Clear on Meesho: NestStylein
            </span>
            <h2 className="text-lg font-bold flex items-center gap-2 text-slate-900">
              <FileText className="w-5 h-5 text-blue-600" />
              Ready-to-Upload Listing Generator (Auto-Built from Research)
            </h2>
            <p className="text-xs text-slate-500">
              Sirf apna Selling Price daliye &mdash; Title, Description,
              Sizes (28&ndash;36 in), 200g Weight, aur Manufacturer/Supplier
              details already ready hain.
            </p>
          </div>
          <div className="flex items-center gap-3">
            <label className="text-xs font-semibold text-slate-700">
              Your Price (₹)
              <input
                type="number"
                value={listingPrice}
                onChange={(e) => setListingPrice(e.target.value)}
                className="ml-2 w-24 rounded-lg border border-blue-300 px-3 py-1.5 text-sm font-bold text-slate-900"
              />
            </label>
            <button
              onClick={handleCopyListing}
              className="inline-flex items-center gap-1.5 rounded-lg bg-blue-600 hover:bg-blue-500 text-white px-4 py-2 text-sm font-semibold"
            >
              <ClipboardCopy className="w-4 h-4" />
              {copiedListing ? "Copied!" : "Copy Complete Listing"}
            </button>
          </div>
        </div>

        {listingEcon && (
          <div className="grid grid-cols-2 md:grid-cols-4 gap-3 bg-slate-50 p-3 rounded-lg border border-slate-200 text-xs">
            <div>
              <span className="text-slate-500">Supplier Name:</span>{" "}
              <strong className="text-slate-900">NestStylein</strong>
            </div>
            <div>
              <span className="text-slate-500">Manufacturer / Packer:</span>{" "}
              <strong className="text-slate-900">YUVAIN, Surat - 395013</strong>
            </div>
            <div>
              <span className="text-slate-500">Net Weight:</span>{" "}
              <strong className="text-slate-900">200g (500g slab)</strong>
            </div>
            <div>
              <span className="text-slate-500">Est. Net Profit:</span>{" "}
              <strong
                className={
                  listingEcon.verdict === "PROFITABLE"
                    ? "text-emerald-700"
                    : "text-amber-700"
                }
              >
                ₹{listingEcon.estimatedNetProfit} ({listingEcon.verdict})
              </strong>
            </div>
          </div>
        )}

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div className="bg-slate-50 border border-slate-200 rounded-lg p-3.5 text-xs space-y-2">
            <div className="font-bold text-slate-800 uppercase">
              Optimized Listing Title
            </div>
            <p className="text-sm font-semibold text-slate-900 bg-white p-2.5 rounded border border-slate-200">
              {generatedListing.title}
            </p>
            <div className="font-bold text-slate-800 uppercase pt-1">
              Meesho Catalog Attributes
            </div>
            <ul className="space-y-1 text-slate-700">
              <li>
                <strong>Fabric:</strong> Polyester &bull;{" "}
                <strong>Pattern:</strong> Striped &bull;{" "}
                <strong>Net Qty:</strong> 1
              </li>
              <li>
                <strong>Fit:</strong> Straight (Title covers Baggy/Korean/Wide
                Leg)
              </li>
              <li>
                <strong>Sizes:</strong> S (28/37/38), M (30/38/40), L (32/39/42),
                XL (34/40/44), XXL (36/40/46)
              </li>
              <li>
                <strong>Country of Origin:</strong> India
              </li>
            </ul>
          </div>
          <div className="bg-slate-50 border border-slate-200 rounded-lg p-3.5 text-xs">
            <div className="font-bold text-slate-800 uppercase mb-1.5">
              Ready-to-Paste Product Description
            </div>
            <pre className="whitespace-pre-wrap font-sans text-xs text-slate-800 bg-white p-2.5 rounded border border-slate-200 max-h-56 overflow-y-auto">
              {generatedListing.description}
            </pre>
          </div>
        </div>
      </section>

      {/* Date-Wise & Time-Wise Market History Table */}
      <section className="bg-white rounded-xl border border-slate-200 p-5 space-y-3">
        <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-2">
          <h2 className="text-base font-bold flex items-center gap-2">
            <Clock className="w-4 h-4 text-blue-600" />
            Date-Wise &amp; Time-Wise Market Snapshot Table
          </h2>
          <select
            value={historyFilterId}
            onChange={(e) => setHistoryFilterId(e.target.value)}
            className="rounded-lg border border-slate-300 px-3 py-1.5 text-xs font-medium text-slate-700"
          >
            <option value="ALL">All Tracked Products</option>
            {state.products.map((p) => (
              <option key={p.id} value={p.id}>
                {p.id} ({p.seller})
              </option>
            ))}
          </select>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-xs text-left">
            <thead className="bg-slate-100 text-slate-700 uppercase">
              <tr>
                <th className="px-3 py-2">Date</th>
                <th className="px-3 py-2">Time (IST)</th>
                <th className="px-3 py-2">Product ID</th>
                <th className="px-3 py-2">Seller</th>
                <th className="px-3 py-2">Price</th>
                <th className="px-3 py-2">Rating (Count)</th>
                <th className="px-3 py-2">Delta</th>
                <th className="px-3 py-2">Est. Profit</th>
                <th className="px-3 py-2">Verdict</th>
                <th className="px-3 py-2">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200">
              {filteredHistory.map((rec) => (
                <tr key={rec.id} className="hover:bg-slate-50">
                  <td className="px-3 py-2 whitespace-nowrap font-medium">
                    {rec.dateStr}
                  </td>
                  <td className="px-3 py-2 whitespace-nowrap text-slate-600">
                    {rec.timeStr}
                  </td>
                  <td className="px-3 py-2 font-mono">{rec.productId}</td>
                  <td className="px-3 py-2">{rec.seller}</td>
                  <td className="px-3 py-2 font-bold">₹{rec.price}</td>
                  <td className="px-3 py-2">
                    {rec.rating}★ ({rec.ratingCount})
                  </td>
                  <td className="px-3 py-2">
                    {rec.ratingDelta >= 0
                      ? `+${rec.ratingDelta}`
                      : rec.ratingDelta}
                  </td>
                  <td className="px-3 py-2 font-semibold">
                    ₹{rec.estNetProfit}
                  </td>
                  <td className="px-3 py-2">
                    <span
                      className={`font-bold px-1.5 py-0.5 rounded ${
                        rec.verdict === "PROFITABLE"
                          ? "bg-emerald-100 text-emerald-800"
                          : rec.verdict === "LOW MARGIN"
                          ? "bg-amber-100 text-amber-800"
                          : "bg-red-100 text-red-800"
                      }`}
                    >
                      {rec.verdict}
                    </span>
                  </td>
                  <td className="px-3 py-2">{rec.fetchStatus}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      {/* Seller-Wise Customer Review & Quality Intelligence */}
      <section className="bg-white rounded-xl border border-slate-200 p-5 space-y-4">
        <div>
          <h2 className="text-base font-bold flex items-center gap-2 text-slate-900">
            <CheckCircle2 className="w-4 h-4 text-blue-600" />
            Track Pant Shop Review &amp; Quality Intelligence (4★–5★ vs 1★–2★)
          </h2>
          <p className="text-xs text-slate-500 mt-0.5">
            Dedicated Men&apos;s Track Pant / Baggy Pant sellers ke real
            customer reviews &mdash; taaki aapko future ke liye pehle se pata
            ho kya achha rakhna hai aur kin mistakes se 1★ returns aate hain.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          {(state.sellerReviews || []).map((sr) => (
            <div
              key={sr.productId}
              className="border border-slate-200 rounded-xl p-4 bg-slate-50 flex flex-col justify-between space-y-3"
            >
              <div className="space-y-2.5">
                <div className="flex items-center justify-between">
                  <span className="font-bold text-sm text-slate-900">
                    {sr.seller}
                  </span>
                  <span className="text-xs font-bold bg-slate-200 text-slate-800 px-2 py-0.5 rounded">
                    ₹{sr.price} &bull; {sr.rating}★ ({sr.ratingCount})
                  </span>
                </div>

                <div className="bg-emerald-50 border border-emerald-200 rounded-lg p-2.5 text-xs">
                  <div className="font-bold text-emerald-900 mb-1">
                    Customers Love (4★–5★):
                  </div>
                  <ul className="list-disc pl-4 space-y-1 text-emerald-800">
                    {sr.goodHighlights.map((g, idx) => (
                      <li key={idx}>{g}</li>
                    ))}
                  </ul>
                </div>

                <div className="bg-red-50 border border-red-200 rounded-lg p-2.5 text-xs">
                  <div className="font-bold text-red-900 mb-1">
                    Real Complaints (1★–2★ / Issues):
                  </div>
                  <ul className="list-disc pl-4 space-y-1 text-red-800">
                    {sr.badComplaints.map((b, idx) => (
                      <li key={idx}>{b}</li>
                    ))}
                  </ul>
                </div>
              </div>

              <div className="bg-blue-50 border border-blue-200 rounded-lg p-2.5 text-xs text-blue-900">
                <strong>NestStylein Rule:</strong> {sr.nestStyleinAction}
              </div>
            </div>
          ))}
        </div>

        <div className="bg-slate-900 text-slate-100 rounded-xl p-4 text-xs">
          <div className="font-bold text-amber-400 uppercase mb-1.5">
            Pre-Dispatch Quality Checklist (4.2★+ Reviews Ke Liye):
          </div>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-2">
            <div>1. White fabric opacity daylight me check karein (see-through na ho).</div>
            <div>2. Dono legs ki length barabar check karein (uneven leg complaint avoid).</div>
            <div>3. Crotch &amp; pocket stitching check karein (1-use hole complaint avoid).</div>
            <div>4. Exact inch chart + &ldquo;Baggy fit&rdquo; note daalein (sizing returns kam).</div>
            <div>5. Polyester lightweight knit honest likhein (no cotton false claim).</div>
            <div>6. Dispatch se pehle size tag &amp; damage QC zaroor karein.</div>
          </div>
        </div>
      </section>

      {/* Automated Run History */}
      <section className="bg-white rounded-xl border border-slate-200 p-5">
        <h2 className="text-base font-bold flex items-center gap-2 mb-3">
          <Activity className="w-4 h-4 text-slate-700" />
          Automated Cron &amp; Manual Scan Logs
        </h2>
        <div className="space-y-2 text-xs">
          {state.logs.slice(0, 8).map((log, i) => (
            <div
              key={`${log.timestamp}-${i}`}
              className="flex flex-col md:flex-row md:items-center justify-between bg-slate-50 border border-slate-200 rounded-lg px-3 py-2"
            >
              <div>
                <span className="font-bold uppercase text-blue-700 mr-2">
                  [{log.trigger}]
                </span>
                <span className="text-slate-800">{log.summary}</span>
              </div>
              <div className="text-slate-500 mt-1 md:mt-0">
                {new Date(log.timestamp).toLocaleString("en-IN")}
              </div>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}

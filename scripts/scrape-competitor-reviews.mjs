import fs from "fs";
import path from "path";
import puppeteer from "puppeteer-core";

const PROFILE_DIR = path.join(process.cwd(), ".chrome-profile-competitors");
const OUTPUT_FILE = path.join(process.cwd(), "data", "competitor-reviews.json");
const MAX_STORES = Number(process.env.MAX_STORES || 6);

const KEYWORDS = [
  "baggy track pants for men",
  "mens track pants",
  "korean baggy pants men",
  "oversized track pants for men",
  "mens straight fit track pants",
];

function findBrowserExecutable() {
  const candidates = [
    "/usr/bin/google-chrome",
    "/usr/bin/chromium",
    "C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe",
    "C:\\Program Files (x86)\\Google\\Chrome\\Application\\chrome.exe",
    "C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe",
    "C:\\Program Files\\Microsoft\\Edge\\Application\\msedge.exe",
  ];
  for (const p of candidates) {
    if (fs.existsSync(p)) return p;
  }
  throw new Error("Chrome/Edge not found.");
}

function shuffle(arr) {
  const copy = [...arr];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

async function scrapeRandomCompetitorReviews() {
  fs.mkdirSync(PROFILE_DIR, { recursive: true });
  fs.mkdirSync(path.dirname(OUTPUT_FILE), { recursive: true });

  const browser = await puppeteer.launch({
    executablePath: process.env.CHROME_PATH || findBrowserExecutable(),
    userDataDir: PROFILE_DIR,
    headless: false,
    defaultViewport: { width: 1366, height: 900 },
    args: ["--no-sandbox", "--disable-blink-features=AutomationControlled"],
  });

  const candidates = new Map();
  const competitors = [];
  const allReviews = [];

  try {
    const page = await browser.newPage();
    const pickedKeywords = shuffle(KEYWORDS).slice(0, 3);

    for (const kw of pickedKeywords) {
      console.log(`Searching keyword: "${kw}"...`);
      await page.goto(
        `https://www.meesho.com/search?q=${encodeURIComponent(kw)}`,
        { waitUntil: "domcontentloaded", timeout: 30000 }
      );
      await new Promise((r) => setTimeout(r, 3000));

      for (let s = 0; s < 4; s++) {
        await page.evaluate(() => window.scrollBy(0, window.innerHeight * 1.5));
        await new Promise((r) => setTimeout(r, 1200));

        const items = await page.evaluate(() => {
          const links = Array.from(document.querySelectorAll('a[href*="/p/"]'));
          const out = [];
          for (const a of links) {
            const href = a.href || "";
            const m = href.match(/\/p\/([a-z0-9]+)/i);
            if (!m) continue;
            const text = (a.innerText || "").trim();
            const combined = `${href.toLowerCase()} ${text.toLowerCase()}`;
            const pMatch = text.match(/₹\s*([0-9,]+)/);
            const price = pMatch ? Number(pMatch[1].replace(/,/g, "")) : 0;

            const isWomens =
              /(women|womens|woman|girl|girls|ladies|kurti|palazzo|legging|saree|lehenga)/i.test(
                combined
              );
            const isTrack =
              /(track|baggy|lower|jogger|trouser|wide-leg|wide leg|loose|straight|sweatpant)/i.test(
                combined
              );

            if (!isWomens && isTrack && price >= 250) {
              const lines = text
                .split("\n")
                .map((l) => l.trim())
                .filter((l) => l && !/^₹/.test(l) && !/Free Delivery/i.test(l));
              out.push({
                id: m[1],
                url: href.split("?")[0],
                title: lines[0] || `Track Pant (${m[1]})`,
                price,
              });
            }
          }
          return out;
        });

        for (const it of items) {
          if (!candidates.has(it.id)) {
            candidates.set(it.id, it);
          }
        }
      }
      console.log(`  Total candidate products found so far: ${candidates.size}`);
    }

    const pickedProducts = shuffle(Array.from(candidates.values())).slice(
      0,
      MAX_STORES * 2
    );
    console.log(
      `Inspecting products to collect up to ${MAX_STORES} unique competitor stores...`
    );

    const seenSuppliers = new Set();

    for (const prod of pickedProducts) {
      if (competitors.length >= MAX_STORES) break;

      let capturedSupplierId = null;
      const reqListener = (req) => {
        if (req.url().includes("/api/v1/meri-shop/review_summary")) {
          try {
            const postData = JSON.parse(req.postData() || "{}");
            if (postData.supplier_id) capturedSupplierId = postData.supplier_id;
          } catch {
            // ignore
          }
        }
      };
      page.on("request", reqListener);

      try {
        await page.goto(prod.url, {
          waitUntil: "domcontentloaded",
          timeout: 25000,
        });
        await new Promise((r) => setTimeout(r, 3000));

        const isRateLimited = await page.evaluate(() =>
          /access denied|edgesuite\.net/i.test(document.body.innerText || "")
        );
        if (isRateLimited) {
          page.off("request", reqListener);
          console.warn("Meesho returned Access Denied (rate limit). Stopping scan cleanly.");
          break;
        }

        await page.evaluate(() => window.scrollBy(0, 900));
        await new Promise((r) => setTimeout(r, 900));

        const sellerInfo = await page.evaluate(() => {
          const h1 = document.querySelector("h1");
          const fullTitle = h1 ? h1.innerText.trim() : "";
          const allEls = Array.from(
            document.querySelectorAll("span, div, p, a, button")
          );
          const soldByEl = allEls.find((el) =>
            /^Sold By$/i.test((el.innerText || "").trim())
          );
          const container =
            soldByEl?.parentElement?.parentElement || document.body;
          const candidates = Array.from(
            container.querySelectorAll("span, div, p, a, button")
          );
          const ratingsEl = candidates.find((el) =>
            /^\d[\d,]*\s+Ratings$/i.test((el.innerText || "").trim())
          );
          const sellerName =
            (container.innerText || "")
              .split("\n")
              .map((l) => l.trim())
              .find(
                (l) =>
                  l &&
                  !/^Sold By$/i.test(l) &&
                  !/View Shop/i.test(l) &&
                  !/^\d/.test(l)
              ) || "Competitor Store";
          if (ratingsEl) {
            ratingsEl.click();
            return { clicked: true, sellerName, fullTitle };
          }
          return { clicked: false, sellerName, fullTitle };
        });

        if (sellerInfo.clicked) {
          await new Promise((r) => setTimeout(r, 2000));
        }
        page.off("request", reqListener);

        if (!capturedSupplierId || seenSuppliers.has(capturedSupplierId)) {
          continue;
        }
        seenSuppliers.add(capturedSupplierId);

        const apiResult = await page.evaluate(async (supplierId) => {
          let cursor = "";
          let pageCount = 0;
          const collected = [];
          let ratingCount = 0;
          let reviewCount = 0;
          let averageRating = 0;
          let ratingCountMap = {};

          while (pageCount < 2) {
            pageCount += 1;
            const res = await fetch(
              "https://www.meesho.com/api/v1/meri-shop/review_summary",
              {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({
                  supplier_id: supplierId,
                  limit: 50,
                  type: "all",
                  cursor,
                }),
              }
            );
            if (!res.ok) break;
            const json = await res.json();
            const data = json.data || {};
            if (data.rating_count) ratingCount = data.rating_count;
            if (data.review_count) reviewCount = data.review_count;
            if (data.average_rating) averageRating = data.average_rating;
            if (data.rating_count_map) ratingCountMap = data.rating_count_map;
            const batch = Array.isArray(data.reviews) ? data.reviews : [];
            collected.push(...batch);
            if (!json.cursor || batch.length === 0) break;
            cursor = json.cursor;
          }
          return {
            ratingCount,
            reviewCount,
            averageRating,
            ratingCountMap,
            collected,
          };
        }, capturedSupplierId);

        const finalTitle = sellerInfo.fullTitle || prod.title;
        competitors.push({
          seller: sellerInfo.sellerName,
          supplierId: capturedSupplierId,
          productTitle: finalTitle,
          productUrl: prod.url,
          price: prod.price,
          averageRating: apiResult.averageRating,
          ratingCount: apiResult.ratingCount,
          reviewCount: apiResult.reviewCount,
          ratingCountMap: apiResult.ratingCountMap,
        });

        for (const r of apiResult.collected) {
          allReviews.push({
            reviewId: r.review_id,
            seller: sellerInfo.sellerName,
            productTitle: r.product_name || finalTitle,
            productUrl: prod.url,
            price: prod.price,
            stars: Number(r.rating) || 0,
            reviewer: `${r.reviewer_name || "Meesho User"} (${
              (r.created || "").split(" ")[0] || ""
            })`,
            comment:
              (r.comments || "").trim() ||
              "(Star rating only — no written text)",
          });
        }

        console.log(
          `  [${competitors.length}/${MAX_STORES}] ${sellerInfo.sellerName} (₹${prod.price}): ${apiResult.collected.length} reviews`
        );
      } catch (err) {
        page.off("request", reqListener);
        console.warn(`  Skipped ${prod.id}:`, err.message);
      }
    }
  } finally {
    await browser.close();
  }

  if (competitors.length > 0) {
    const nowIso = new Date().toISOString();
    const scanDate = new Date(nowIso).toLocaleDateString("en-IN", {
      day: "2-digit",
      month: "short",
      year: "numeric",
      timeZone: "Asia/Kolkata",
    });

    let prevCompetitors = [];
    let prevReviews = [];
    try {
      if (fs.existsSync(OUTPUT_FILE)) {
        const old = JSON.parse(fs.readFileSync(OUTPUT_FILE, "utf-8"));
        prevCompetitors = Array.isArray(old.competitors) ? old.competitors : [];
        prevReviews = Array.isArray(old.reviews) ? old.reviews : [];
      }
    } catch {
      // ignore corrupt previous file
    }

    const compMap = new Map();
    for (const c of prevCompetitors) {
      if (c.supplierId) compMap.set(c.supplierId, c);
    }
    for (const c of competitors) {
      compMap.set(c.supplierId, { ...c, scanDate });
    }

    const revMap = new Map();
    for (const r of prevReviews) {
      const k = r.reviewId ? String(r.reviewId) : `${r.seller}-${r.comment}`;
      revMap.set(k, r);
    }
    for (const r of allReviews) {
      const k = r.reviewId ? String(r.reviewId) : `${r.seller}-${r.comment}`;
      revMap.set(k, { ...r, scanDate });
    }

    const mergedCompetitors = Array.from(compMap.values());
    const mergedReviews = Array.from(revMap.values());

    const output = {
      updatedAt: nowIso,
      competitors: mergedCompetitors,
      reviews: mergedReviews,
    };
    fs.writeFileSync(OUTPUT_FILE, JSON.stringify(output, null, 2), "utf-8");
    console.log(
      `\nMerged & saved ${mergedCompetitors.length} total competitors & ${mergedReviews.length} total reviews (date: ${scanDate}) to ${OUTPUT_FILE}`
    );
  } else {
    console.warn("\nNo competitors collected — keeping previous data intact.");
  }
}

scrapeRandomCompetitorReviews().catch((e) => {
  console.error(e);
  process.exit(1);
});

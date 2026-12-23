import fs from "fs";
import path from "path";
import puppeteer from "puppeteer-core";

const PROFILE_DIR = path.join(process.cwd(), ".chrome-profile-reviews");
const OUTPUT_FILE = path.join(process.cwd(), "data", "store-reviews.json");

const STORE_ENTRY_PRODUCTS = [
  {
    name: "vyaam.in",
    storeUrl: "https://www.meesho.com/vyaamin?ms=2",
    productUrl:
      "https://www.meesho.com/mens-white-loose-straight-pants-comfortable-relaxed-fit-with-elasticated-waist-drawstring-full-length-side-stripe-detail/p/ifc5ar",
  },
  {
    name: "YuvaIN",
    storeUrl: "https://www.meesho.com/YuvaIN?ms=2",
    productUrl:
      "https://www.meesho.com/mens-brown-wide-leg-fit-track-pant-with-drawstring-gym-workout-travel-casual-wear/p/ft3ojx",
  },
  {
    name: "yuva.in",
    storeUrl: "https://www.meesho.com/yuvain96229?ms=2",
    productUrl:
      "https://www.meesho.com/trendy-mens-white-baggy-fit-track-pants-relaxed-straight-leg-casual-joggers/p/jvglch",
  },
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

async function scrapeViaReviewSummaryApi() {
  fs.mkdirSync(PROFILE_DIR, { recursive: true });
  fs.mkdirSync(path.dirname(OUTPUT_FILE), { recursive: true });

  const browser = await puppeteer.launch({
    executablePath: process.env.CHROME_PATH || findBrowserExecutable(),
    userDataDir: PROFILE_DIR,
    headless: false,
    defaultViewport: { width: 1366, height: 900 },
    args: ["--no-sandbox", "--disable-blink-features=AutomationControlled"],
  });

  const allReviews = [];
  const storeStats = [];

  try {
    const page = await browser.newPage();

    for (const store of STORE_ENTRY_PRODUCTS) {
      console.log(`\nOpening ${store.name} (${store.productUrl}) ...`);

      let capturedSupplierId = null;
      const reqListener = (req) => {
        if (req.url().includes("/api/v1/meri-shop/review_summary")) {
          try {
            const postData = JSON.parse(req.postData() || "{}");
            if (postData.supplier_id) {
              capturedSupplierId = postData.supplier_id;
            }
          } catch {
            // ignore
          }
        }
      };
      page.on("request", reqListener);

      await page.goto(store.productUrl, {
        waitUntil: "domcontentloaded",
        timeout: 30000,
      });
      await new Promise((r) => setTimeout(r, 3000));
      await page.evaluate(() => window.scrollBy(0, 900));
      await new Promise((r) => setTimeout(r, 1000));

      const clickedDrawer = await page.evaluate(() => {
        const allEls = Array.from(
          document.querySelectorAll("span, div, p, a, button")
        );
        const soldByEl = allEls.find((el) =>
          /^Sold By$/i.test((el.innerText || "").trim())
        );
        const container = soldByEl?.parentElement?.parentElement || document.body;
        const candidates = Array.from(
          container.querySelectorAll("span, div, p, a, button")
        );
        const ratingsEl = candidates.find((el) =>
          /^\d[\d,]*\s+Ratings$/i.test((el.innerText || "").trim())
        );
        if (ratingsEl) {
          ratingsEl.click();
          return true;
        }
        return false;
      });

      if (clickedDrawer) {
        await new Promise((r) => setTimeout(r, 2500));
      }
      page.off("request", reqListener);

      if (!capturedSupplierId) {
        console.log(`  No supplier_id captured for ${store.name} (0 reviews).`);
        storeStats.push({
          store: store.name,
          url: store.storeUrl,
          supplierId: null,
          ratingCount: 0,
          reviewCount: 0,
          ratingCountMap: {},
          reviewsCollected: 0,
        });
        continue;
      }

      console.log(`  Captured supplier_id="${capturedSupplierId}". Paginating review_summary API...`);

      // Paginate directly inside browser context using cursor + limit=50
      const apiResult = await page.evaluate(async (supplierId) => {
        let cursor = "";
        let pageCount = 0;
        const collected = [];
        let ratingCount = 0;
        let reviewCount = 0;
        let ratingCountMap = {};
        const seenIds = new Set();

        while (pageCount < 30) {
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
          if (data.rating_count_map) ratingCountMap = data.rating_count_map;

          const batch = Array.isArray(data.reviews) ? data.reviews : [];
          if (batch.length === 0) break;

          let added = 0;
          for (const r of batch) {
            if (!seenIds.has(r.review_id)) {
              seenIds.add(r.review_id);
              collected.push(r);
              added += 1;
            }
          }

          if (!json.cursor || json.cursor === cursor || added === 0) break;
          cursor = json.cursor;
          await new Promise((r) => setTimeout(r, 300));
        }
        return { ratingCount, reviewCount, ratingCountMap, collected };
      }, capturedSupplierId);

      console.log(
        `  ${store.name}: ${apiResult.collected.length} reviews fetched (Meesho reports ${apiResult.ratingCount} ratings, ${apiResult.reviewCount} reviews).`
      );

      for (const r of apiResult.collected) {
        allReviews.push({
          reviewId: r.review_id,
          store: store.name,
          supplierId: capturedSupplierId,
          productId: r.product_id,
          productTitle: r.product_name || `${store.name} Product`,
          productUrl: r.product_id
            ? `https://www.meesho.com/p/${r.product_id}`
            : store.storeUrl,
          price: 338,
          stars: Number(r.rating) || 0,
          reviewer: `${r.reviewer_name || "Meesho User"} (${
            (r.created || "").split(" ")[0] || ""
          })`,
          comment:
            (r.comments || "").trim() || "(Star rating only — no written text)",
          hasImages: Array.isArray(r.images) && r.images.length > 0,
        });
      }

      storeStats.push({
        store: store.name,
        url: store.storeUrl,
        supplierId: capturedSupplierId,
        ratingCount: apiResult.ratingCount,
        reviewCount: apiResult.reviewCount,
        ratingCountMap: apiResult.ratingCountMap,
        reviewsCollected: apiResult.collected.length,
      });
    }
  } finally {
    await browser.close();
  }

  let prevReviews = [];
  try {
    if (fs.existsSync(OUTPUT_FILE)) {
      const old = JSON.parse(fs.readFileSync(OUTPUT_FILE, "utf-8"));
      prevReviews = Array.isArray(old.reviews) ? old.reviews : [];
    }
  } catch {
    // ignore
  }

  const revMap = new Map();
  for (const r of prevReviews) {
    const k = r.reviewId ? String(r.reviewId) : `${r.store}-${r.reviewer}-${r.comment}`;
    revMap.set(k, r);
  }
  for (const r of allReviews) {
    const k = r.reviewId ? String(r.reviewId) : `${r.store}-${r.reviewer}-${r.comment}`;
    revMap.set(k, r);
  }
  const mergedReviews = Array.from(revMap.values());

  const output = {
    updatedAt: new Date().toISOString(),
    storeStats,
    reviews: mergedReviews,
  };
  fs.writeFileSync(OUTPUT_FILE, JSON.stringify(output, null, 2), "utf-8");
  console.log(
    `\nMerged & saved ${mergedReviews.length} total reviews via review_summary API to ${OUTPUT_FILE}`
  );
}

scrapeViaReviewSummaryApi().catch((e) => {
  console.error(e);
  process.exit(1);
});

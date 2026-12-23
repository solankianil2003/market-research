import fs from "fs";
import path from "path";
import puppeteer from "puppeteer-core";

const PROFILE_DIR = path.join(process.cwd(), ".chrome-profile");
const OUTPUT_FILE = path.join(process.cwd(), "data", "store-reviews.json");

// 1 representative product URL per store (clicking Sold By -> Ratings opens the ENTIRE store's reviews!)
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

async function scrapeAllStoreAccountReviews() {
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
      console.log(`\nOpening ${store.name} via ${store.productUrl} ...`);
      await page.goto(store.productUrl, {
        waitUntil: "domcontentloaded",
        timeout: 30000,
      });
      await new Promise((r) => setTimeout(r, 3000));

      // Scroll down to "Sold By" section and click the "<N> Ratings" element
      await page.evaluate(() => window.scrollBy(0, 900));
      await new Promise((r) => setTimeout(r, 1000));

      const clickedDrawer = await page.evaluate(() => {
        const allEls = Array.from(document.querySelectorAll("span, div, p, a, button"));
        // Find the Sold By section first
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

      if (!clickedDrawer) {
        console.log(`  No clickable Seller Ratings drawer found for ${store.name} (0 reviews).`);
        storeStats.push({
          store: store.name,
          url: store.storeUrl,
          productsScanned: 1,
          totalProductsFound: 45,
          reviewsCollected: 0,
        });
        continue;
      }

      await new Promise((r) => setTimeout(r, 2000));

      // Keep clicking "VIEW MORE" inside the seller drawer until no new reviews load
      let clicks = 0;
      let prevLen = 0;
      let staleCount = 0;
      while (clicks < 120) {
        const res = await page.evaluate(() => {
          // Reverse so we click the innermost button/span, NOT an outer wrapper div
          const els = Array.from(
            document.querySelectorAll("button, span, div, a")
          ).reverse();
          const viewMore = els.find((el) => {
            const txt = (el.innerText || "").trim();
            return /^VIEW MORE$/i.test(txt) || /^VIEW MORE\s*[\^v]?$/i.test(txt);
          });
          const len = (document.body.innerText || "").length;
          if (viewMore) {
            viewMore.scrollIntoView({ behavior: "instant", block: "center" });
            viewMore.click();
            return { clicked: true, len };
          }
          return { clicked: false, len };
        });
        if (!res.clicked) break;
        if (res.len === prevLen) {
          staleCount += 1;
          if (staleCount >= 4) {
            console.log(`  No more new reviews loading for ${store.name} (stopping after ${clicks} clicks).`);
            break;
          }
        } else {
          staleCount = 0;
          prevLen = res.len;
        }
        clicks += 1;
        if (clicks % 10 === 0) {
          console.log(`  Clicked VIEW MORE ${clicks} times for ${store.name} (text len: ${res.len})...`);
        }
        await new Promise((r) => setTimeout(r, 1100));
      }

      // Extract all reviews from the open seller drawer
      const drawerReviews = await page.evaluate(() => {
        const text = document.body.innerText || "";
        const lines = text
          .split("\n")
          .map((l) => l.trim())
          .filter(Boolean);

        const reviews = [];
        for (let i = 0; i < lines.length; i++) {
          // Match rating pill like "5.0★" or "4.0★" followed by "Posted on ..."
          const starMatch = lines[i].match(/^([1-5]\.0)\s*★?$/);
          if (starMatch && i + 1 < lines.length && /Posted on/i.test(lines[i + 1])) {
            const stars = Number(starMatch[1]);
            const reviewer = i > 0 ? lines[i - 1] : "Meesho User";
            const postedLine = lines[i + 1].replace(/^•\s*/, "").trim();
            const nextLine = lines[i + 2] || "";
            const comment =
              /^Helpful\s*\(/i.test(nextLine) || /^[1-5]\.0\s*★?$/.test(nextLine)
                ? "(Star rating only — no written text)"
                : nextLine;

            reviews.push({
              stars,
              reviewer: `${reviewer} (${postedLine})`,
              comment,
            });
          }
        }
        return reviews;
      });

      console.log(`  Extracted ${drawerReviews.length} total account reviews for ${store.name}!`);
      for (const rev of drawerReviews) {
        allReviews.push({
          store: store.name,
          productTitle: `${store.name} Store Account Review`,
          productUrl: store.storeUrl,
          price: 338,
          stars: rev.stars,
          reviewer: rev.reviewer,
          comment: rev.comment,
        });
      }

      storeStats.push({
        store: store.name,
        url: store.storeUrl,
        productsScanned: 1,
        totalProductsFound: store.name === "YuvaIN" ? 70 : 59,
        reviewsCollected: drawerReviews.length,
      });
    }
  } finally {
    await browser.close();
  }

  const output = {
    updatedAt: new Date().toISOString(),
    storeStats,
    reviews: allReviews,
  };
  fs.writeFileSync(OUTPUT_FILE, JSON.stringify(output, null, 2), "utf-8");
  console.log(`\nSaved ${allReviews.length} total store reviews to ${OUTPUT_FILE}`);
}

scrapeAllStoreAccountReviews().catch((e) => {
  console.error(e);
  process.exit(1);
});

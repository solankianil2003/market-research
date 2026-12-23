import fs from "fs";
import path from "path";
import puppeteer from "puppeteer-core";

const PROFILE_DIR = path.join(process.cwd(), ".chrome-profile");
const OUTPUT_FILE = path.join(process.cwd(), "data", "store-reviews.json");

const STORES = [
  { name: "vyaam.in", url: "https://www.meesho.com/vyaamin?ms=2" },
  { name: "YuvaIN", url: "https://www.meesho.com/YuvaIN?ms=2" },
  { name: "yuva.in", url: "https://www.meesho.com/yuvain96229?ms=2" },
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

async function scrapeAllStoreReviews() {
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

    for (const store of STORES) {
      console.log(`\nInspecting Store: ${store.name} (${store.url})`);
      await page.goto(store.url, { waitUntil: "domcontentloaded", timeout: 30000 });
      await new Promise((r) => setTimeout(r, 3000));

      // Scroll store page to load products
      for (let i = 0; i < 4; i++) {
        await page.evaluate(() => window.scrollBy(0, window.innerHeight * 1.5));
        await new Promise((r) => setTimeout(r, 1200));
      }

      const productUrls = await page.evaluate(() => {
        const links = Array.from(document.querySelectorAll('a[href*="/p/"]'));
        const unique = new Set();
        for (const a of links) {
          if (a.href) unique.add(a.href.split("?")[0]);
        }
        return Array.from(unique);
      });

      console.log(`Found ${productUrls.length} product links in ${store.name}`);
      let storeReviewCount = 0;

      for (const pUrl of productUrls.slice(0, 25)) {
        try {
          await page.goto(pUrl, { waitUntil: "domcontentloaded", timeout: 25000 });
          await new Promise((r) => setTimeout(r, 2200));

          // Scroll down to reviews section
          await page.evaluate(() => window.scrollBy(0, 1400));
          await new Promise((r) => setTimeout(r, 1200));

          // Click "View all reviews" if present
          await page.evaluate(() => {
            const btns = Array.from(document.querySelectorAll("button, span, a"));
            const viewAll = btns.find((el) =>
              /view all reviews/i.test(el.innerText || "")
            );
            if (viewAll) viewAll.click();
          });
          await new Promise((r) => setTimeout(r, 1500));

          const extracted = await page.evaluate(() => {
            const h1 = document.querySelector("h1");
            const productTitle = h1 ? h1.innerText.trim() : document.title;
            const bodyText = document.body.innerText || "";
            const priceMatch = bodyText.match(/₹\s*([0-9,]+)/);
            const price = priceMatch ? Number(priceMatch[1].replace(/,/g, "")) : 0;

            // Parse review blocks from Meesho DOM
            const reviews = [];
            const lines = bodyText.split("\n").map((l) => l.trim()).filter(Boolean);
            for (let i = 0; i < lines.length; i++) {
              const starMatch = lines[i].match(/^([1-5]\.[0]|[1-5])★?$/);
              if (starMatch && i + 2 < lines.length) {
                const stars = Number(starMatch[1]);
                const nextLine = lines[i + 1] || "";
                const commentLine = lines[i + 2] || "";
                if (
                  commentLine.length > 3 &&
                  !/^(Helpful|Ratings|Reviews|Product Details)/i.test(commentLine)
                ) {
                  reviews.push({
                    stars,
                    reviewer: nextLine.slice(0, 50),
                    comment: commentLine,
                  });
                }
              }
            }
            return { productTitle, price, reviews };
          });

          for (const rev of extracted.reviews) {
            storeReviewCount += 1;
            allReviews.push({
              store: store.name,
              productTitle: extracted.productTitle,
              productUrl: pUrl,
              price: extracted.price,
              stars: rev.stars,
              reviewer: rev.reviewer,
              comment: rev.comment,
            });
          }
          console.log(
            `  ${pUrl.split("/p/")[1]}: ${extracted.reviews.length} reviews`
          );
        } catch (err) {
          console.warn(`  Skipped ${pUrl}:`, err.message);
        }
      }

      storeStats.push({
        store: store.name,
        url: store.url,
        productsScanned: Math.min(productUrls.length, 25),
        totalProductsFound: productUrls.length,
        reviewsCollected: storeReviewCount,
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
  console.log(`\nSaved ${allReviews.length} individual reviews to ${OUTPUT_FILE}`);
}

scrapeAllStoreReviews().catch((e) => {
  console.error(e);
  process.exit(1);
});

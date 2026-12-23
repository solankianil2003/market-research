import fs from "fs";
import path from "path";
import puppeteer from "puppeteer-core";

const TRACKER_URL = process.env.TRACKER_URL || "http://localhost:3000";
const MAX_PRODUCTS = Number(process.env.MAX_PRODUCTS || 100);
const PROFILE_DIR = path.join(process.cwd(), ".chrome-profile");

function findBrowserExecutable() {
  const candidates = [
    "/usr/bin/google-chrome",
    "/usr/bin/chromium",
    "/usr/bin/chromium-browser",
    "C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe",
    "C:\\Program Files (x86)\\Google\\Chrome\\Application\\chrome.exe",
    "C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe",
    "C:\\Program Files\\Microsoft\\Edge\\Application\\msedge.exe",
  ];
  for (const p of candidates) {
    if (fs.existsSync(p)) return p;
  }
  throw new Error(
    "Chrome or Edge executable not found. Set CHROME_PATH environment variable."
  );
}

async function launchDedicatedBrowser() {
  const executablePath = process.env.CHROME_PATH || findBrowserExecutable();
  const isHeadless = process.env.HEADLESS === "true";
  fs.mkdirSync(PROFILE_DIR, { recursive: true });
  return puppeteer.launch({
    executablePath,
    userDataDir: PROFILE_DIR,
    headless: isHeadless ? true : false,
    defaultViewport: { width: 1366, height: 900 },
    args: ["--no-sandbox", "--disable-setuid-sandbox", "--disable-blink-features=AutomationControlled"],
  });
}

function shuffleArray(arr) {
  const copy = [...arr];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

async function runLoginMode() {
  console.log("Opening dedicated Chrome profile for Meesho login...");
  console.log("Profile folder:", PROFILE_DIR);
  const browser = await launchDedicatedBrowser();
  const page = await browser.newPage();
  await page.goto("https://www.meesho.com/", { waitUntil: "domcontentloaded" });
  console.log(
    "Please log into your Meesho account in the opened browser window. Close the browser when done."
  );
  await new Promise((resolve) => browser.on("disconnected", resolve));
  console.log("Login session saved to .chrome-profile!");
}

async function crawlSearchKeywords() {
  console.log(
    `[${new Date().toLocaleTimeString()}] Fetching niche keywords from ${TRACKER_URL}...`
  );
  const stateRes = await fetch(`${TRACKER_URL}/api/state`);
  if (!stateRes.ok) {
    throw new Error(
      `Failed to reach ${TRACKER_URL}/api/state (${stateRes.status})`
    );
  }
  const state = await stateRes.json();
  const keywords = shuffleArray(
    (state.keywords || []).map((k) => k.keyword)
  );

  if (keywords.length === 0) {
    console.log("No keywords found.");
    return;
  }

  const discoveredMap = new Map();
  const browser = await launchDedicatedBrowser();

  try {
    const page = await browser.newPage();

    for (const kw of keywords) {
      if (discoveredMap.size >= MAX_PRODUCTS) break;
      const searchUrl = `https://www.meesho.com/search?q=${encodeURIComponent(
        kw
      )}`;
      console.log(`\nSearching keyword: "${kw}" ...`);

      try {
        await page.goto(searchUrl, {
          waitUntil: "domcontentloaded",
          timeout: 30000,
        });
        await new Promise((r) => setTimeout(r, 3000));

        // Scroll multiple times to load deeper pages/cards dynamically
        for (let scrollStep = 0; scrollStep < 5; scrollStep++) {
          if (discoveredMap.size >= MAX_PRODUCTS) break;
          await page.evaluate(() => {
            window.scrollBy(0, window.innerHeight * 1.6);
          });
          await new Promise((r) => setTimeout(r, 1500));

          const cards = await page.evaluate(() => {
            const text = document.body.innerText || "";
            if (
              /verify you are human|captcha|access denied/i.test(text) &&
              text.length < 1500
            ) {
              return { blocked: true, items: [] };
            }
            const links = Array.from(
              document.querySelectorAll('a[href*="/p/"]')
            );
            const items = [];
            for (const a of links) {
              const href = a.href || "";
              const m = href.match(/\/p\/([a-z0-9]+)/i);
              if (!m) continue;
              const id = m[1];
              const cardText = (a.innerText || "").trim();
              if (!cardText) continue;

              const lines = cardText
                .split("\n")
                .map((l) => l.trim())
                .filter(Boolean);
              const title = lines[0] || `Meesho Listing ${id}`;
              const pMatch = cardText.match(/₹\s*([0-9,]+)/);
              const price = pMatch
                ? Number(pMatch[1].replace(/,/g, ""))
                : 0;
              const rMatch = cardText.match(/([0-9]\.[0-9])/);
              const rating = rMatch ? Number(rMatch[1]) : 0;
              const rcMatch = cardText.match(/\(([0-9,]+)\)/);
              const ratingCount = rcMatch
                ? Number(rcMatch[1].replace(/,/g, ""))
                : 0;

              if (price > 0) {
                const isWomensOrUnrelated =
                  /\b(women|womens|woman|girl|girls|ladies|kurti|palazzo|legging|leggings|saree|lehenga|frock|gown)\b/i.test(
                    title
                  );
                const isTrackOrBaggy =
                  /\b(track\s*pant|trackpant|baggy|lower|jogger|trouser|sweatpant|wide\s*leg|loose\s*fit|straight\s*fit)\b/i.test(
                    title
                  );
                if (!isWomensOrUnrelated && isTrackOrBaggy) {
                  items.push({
                    id,
                    url: href.split("?")[0],
                    title,
                    price,
                    rating,
                    ratingCount,
                  });
                }
              }
            }
            return { blocked: false, items };
          });

          if (cards.blocked) {
            console.warn(`CAPTCHA/block detected on "${kw}" — stopping.`);
            return;
          }

          for (const item of cards.items) {
            if (discoveredMap.size >= MAX_PRODUCTS) break;
            if (!discoveredMap.has(item.id)) {
              discoveredMap.set(item.id, {
                ...item,
                seller: `Search: ${kw}`,
              });
            }
          }
          console.log(
            `  -> Collected ${discoveredMap.size}/${MAX_PRODUCTS} unique listings so far...`
          );
        }
      } catch (err) {
        console.warn(`  -> Skipped keyword "${kw}":`, err.message);
      }
    }

    const allDiscovered = Array.from(discoveredMap.values());
    if (allDiscovered.length > 0) {
      console.log(
        `\nSyncing ${allDiscovered.length} live discovered products to ${TRACKER_URL}/api/sync...`
      );
      const syncRes = await fetch(`${TRACKER_URL}/api/sync`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ products: allDiscovered }),
      });
      const syncData = await syncRes.json();
      if (syncRes.ok) {
        console.log(
          `Successfully synced ${syncData.syncedCount} live listings!`
        );
      } else {
        console.error("Sync failed:", syncData.error);
      }
    }
  } finally {
    await browser.close();
  }
}

const args = process.argv.slice(2);
if (args.includes("--login")) {
  runLoginMode().catch((e) => {
    console.error(e);
    process.exit(1);
  });
} else if (args.includes("--watch")) {
  const intervalMs = 60 * 60 * 1000;
  const loop = async () => {
    try {
      await crawlSearchKeywords();
    } catch (e) {
      console.error("Crawl error:", e.message);
    }
    console.log("Waiting 60 minutes until next randomized market crawl...");
    setTimeout(loop, intervalMs);
  };
  loop();
} else {
  crawlSearchKeywords().catch((e) => {
    console.error(e);
    process.exit(1);
  });
}

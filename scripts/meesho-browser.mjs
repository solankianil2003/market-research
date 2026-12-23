import fs from "fs";
import path from "path";
import puppeteer from "puppeteer-core";

const TRACKER_URL = process.env.TRACKER_URL || "http://localhost:3000";
const PROFILE_DIR = path.join(process.cwd(), ".chrome-profile");

function findBrowserExecutable() {
  const candidates = [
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
  fs.mkdirSync(PROFILE_DIR, { recursive: true });
  return puppeteer.launch({
    executablePath,
    userDataDir: PROFILE_DIR,
    headless: false,
    defaultViewport: { width: 1280, height: 850 },
    args: ["--no-sandbox", "--disable-blink-features=AutomationControlled"],
  });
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

async function scanOnce() {
  console.log(`[${new Date().toLocaleTimeString()}] Fetching tracker state from ${TRACKER_URL}...`);
  const stateRes = await fetch(`${TRACKER_URL}/api/state`);
  if (!stateRes.ok) {
    throw new Error(`Failed to reach ${TRACKER_URL}/api/state (${stateRes.status})`);
  }
  const state = await stateRes.json();
  const products = state.products || [];
  if (products.length === 0) {
    console.log("No products to scan.");
    return;
  }

  const browser = await launchDedicatedBrowser();
  try {
    const page = await browser.newPage();
    for (const prod of products) {
      try {
        console.log(`Scanning ${prod.id} (${prod.seller})...`);
        await page.goto(prod.url, {
          waitUntil: "domcontentloaded",
          timeout: 30000,
        });
        await new Promise((r) => setTimeout(r, 3000));

        const data = await page.evaluate(() => {
          const text = document.body.innerText || "";
          const hasCaptcha =
            /verify you are human|captcha|access denied/i.test(text) &&
            text.length < 1500;
          if (hasCaptcha) return { blocked: true };

          const h1 = document.querySelector("h1");
          const title = h1 ? h1.innerText.trim() : "";
          const pMatch = text.match(/₹\s*([0-9,]+)/);
          const rMatch = text.match(/([0-9]\.[0-9])\s*(?:★|\n)/);
          const rcMatch = text.match(/([0-9,]+)\s*Ratings/i);
          const rvMatch = text.match(/([0-9,]+)\s*Reviews/i);
          return {
            blocked: false,
            title,
            price: pMatch ? Number(pMatch[1].replace(/,/g, "")) : 0,
            rating: rMatch ? Number(rMatch[1]) : 0,
            ratingCount: rcMatch ? Number(rcMatch[1].replace(/,/g, "")) : 0,
            reviewCount: rvMatch ? Number(rvMatch[1].replace(/,/g, "")) : 0,
          };
        });

        if (data.blocked) {
          console.warn(`Blocked/CAPTCHA on ${prod.id} — stopping scan.`);
          break;
        }

        if (data.price > 0) {
          const syncRes = await fetch(`${TRACKER_URL}/api/sync`, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              id: prod.id,
              url: prod.url,
              title: data.title || prod.title,
              price: data.price,
              rating: data.rating || prod.rating,
              ratingCount: data.ratingCount || prod.ratingCount,
              reviewCount: data.reviewCount || prod.reviewCount,
            }),
          });
          if (syncRes.ok) {
            console.log(
              `  -> Synced ${prod.id}: ₹${data.price}, ${data.rating}★ (${data.ratingCount})`
            );
          }
        }
      } catch (err) {
        console.warn(`  -> Skipped ${prod.id}:`, err.message);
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
      await scanOnce();
    } catch (e) {
      console.error("Scan error:", e.message);
    }
    console.log("Waiting 60 minutes until next scan...");
    setTimeout(loop, intervalMs);
  };
  loop();
} else {
  scanOnce().catch((e) => {
    console.error(e);
    process.exit(1);
  });
}

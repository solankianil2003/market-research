import { exec } from "child_process";
import { promises as fs } from "fs";
import path from "path";
import { NextResponse } from "next/server";
import { promisify } from "util";

const execAsync = promisify(exec);
export const dynamic = "force-dynamic";
export const maxDuration = 300;

const DATA_FILE = path.join(process.cwd(), "data", "store-reviews.json");

const SEEDED_REVIEWS = {
  updatedAt: "2026-12-23T08:17:55.000Z",
  storeStats: [
    {
      store: "vyaam.in",
      url: "https://www.meesho.com/vyaamin?ms=2",
      productsScanned: 2,
      totalProductsFound: 59,
      reviewsCollected: 8,
    },
    {
      store: "YuvaIN",
      url: "https://www.meesho.com/YuvaIN?ms=2",
      productsScanned: 2,
      totalProductsFound: 70,
      reviewsCollected: 15,
    },
    {
      store: "yuva.in",
      url: "https://www.meesho.com/yuvain96229?ms=2",
      productsScanned: 1,
      totalProductsFound: 45,
      reviewsCollected: 0,
    },
  ],
  reviews: [
    {
      store: "vyaam.in",
      productTitle: "Men's White Loose Straight Pants | Side Stripe Detail",
      productUrl:
        "https://www.meesho.com/mens-white-loose-straight-pants-comfortable-relaxed-fit-with-elasticated-waist-drawstring-full-length-side-stripe-detail/p/ifc5ar",
      price: 330,
      stars: 5,
      reviewer: "Khushi Khan (13 Dec 2026)",
      comment: "Bahut acha h soft kpda h bahut silky typ ka o m g 🤦🤩😍😘🤩🤩🤩",
    },
    {
      store: "vyaam.in",
      productTitle: "Men's White Loose Straight Pants | Side Stripe Detail",
      productUrl:
        "https://www.meesho.com/mens-white-loose-straight-pants-comfortable-relaxed-fit-with-elasticated-waist-drawstring-full-length-side-stripe-detail/p/ifc5ar",
      price: 330,
      stars: 5,
      reviewer: "Meera Sheik (13 Nov 2026)",
      comment: "Super quality",
    },
    {
      store: "vyaam.in",
      productTitle: "Men's White Loose Straight Pants | Side Stripe Detail",
      productUrl:
        "https://www.meesho.com/mens-white-loose-straight-pants-comfortable-relaxed-fit-with-elasticated-waist-drawstring-full-length-side-stripe-detail/p/ifc5ar",
      price: 330,
      stars: 4,
      reviewer: "Meesho User (6 Dec 2026)",
      comment:
        "The pant is nice, fabric is soft and fitting is also good. It looks very classy in white. It feels a little thin, that's why 4 stars, otherwise it's good for the price 👍",
    },
    {
      store: "vyaam.in",
      productTitle: "Mens Relaxed Fit Track Pants for Workout Sports",
      productUrl:
        "https://www.meesho.com/mens-relaxed-fit-track-pants-for-workout-sports-and-outdoor-activities/p/ik5oto",
      price: 336,
      stars: 5,
      reviewer: "Rudra Sha (4 Nov 2026)",
      comment:
        "Really good baggy track pants. The fabric is super soft and comfortable. Great for winter, but you can easily wear them in any season. Worth the price",
    },
    {
      store: "vyaam.in",
      productTitle: "Mens Relaxed Fit Track Pants for Workout Sports",
      productUrl:
        "https://www.meesho.com/mens-relaxed-fit-track-pants-for-workout-sports-and-outdoor-activities/p/ik5oto",
      price: 336,
      stars: 5,
      reviewer: "Chintan Kothiya (2 Nov 2026)",
      comment:
        "Absolute value for money! The material feels so rich and premium, perfect for hitting the gym or just chilling outside.",
    },
    {
      store: "vyaam.in",
      productTitle: "Mens Relaxed Fit Track Pants for Workout Sports",
      productUrl:
        "https://www.meesho.com/mens-relaxed-fit-track-pants-for-workout-sports-and-outdoor-activities/p/ik5oto",
      price: 336,
      stars: 3,
      reviewer: "Muhammed Mijlan T K (23 Nov 2026)",
      comment: "Not bad",
    },
    {
      store: "YuvaIN",
      productTitle: "Men's White Relaxed/Baggy Fit Track Pants (hyf46s)",
      productUrl:
        "https://www.meesho.com/mens-white-relaxedbaggy-fit-track-pants-loose-fit-sportswear-bottom/p/hyf46s",
      price: 344,
      stars: 5,
      reviewer: "Gourav Chandra (11 Nov 2026)",
      comment: "Loved the item and really happy with the purchase.",
    },
    {
      store: "YuvaIN",
      productTitle: "Men's White Relaxed/Baggy Fit Track Pants (hyf46s)",
      productUrl:
        "https://www.meesho.com/mens-white-relaxedbaggy-fit-track-pants-loose-fit-sportswear-bottom/p/hyf46s",
      price: 344,
      stars: 5,
      reviewer: "Gaurav (1 Nov 2026)",
      comment: "The material is different and it's not for long time wear..",
    },
    {
      store: "YuvaIN",
      productTitle: "Men's White Relaxed/Baggy Fit Track Pants (hyf46s)",
      productUrl:
        "https://www.meesho.com/mens-white-relaxedbaggy-fit-track-pants-loose-fit-sportswear-bottom/p/hyf46s",
      price: 344,
      stars: 4,
      reviewer: "Afroz Shikha (18 Dec 2026)",
      comment: "Bahut achcha hai",
    },
    {
      store: "YuvaIN",
      productTitle: "Men's White Relaxed/Baggy Fit Track Pants (hyf46s)",
      productUrl:
        "https://www.meesho.com/mens-white-relaxedbaggy-fit-track-pants-loose-fit-sportswear-bottom/p/hyf46s",
      price: 344,
      stars: 2,
      reviewer: "Meesho User (2 Dec 2026)",
      comment: "Bad fitness",
    },
    {
      store: "YuvaIN",
      productTitle: "Men's White Relaxed/Baggy Fit Track Pants (hyf46s)",
      productUrl:
        "https://www.meesho.com/mens-white-relaxedbaggy-fit-track-pants-loose-fit-sportswear-bottom/p/hyf46s",
      price: 344,
      stars: 2,
      reviewer: "Shivananda (2 Nov 2026)",
      comment: "Not nice",
    },
    {
      store: "YuvaIN",
      productTitle: "Men's White Relaxed/Baggy Fit Track Pants (hyf46s)",
      productUrl:
        "https://www.meesho.com/mens-white-relaxedbaggy-fit-track-pants-loose-fit-sportswear-bottom/p/hyf46s",
      price: 344,
      stars: 1,
      reviewer: "Meesho User (31 Oct 2026)",
      comment: "Boro onek",
    },
    {
      store: "YuvaIN",
      productTitle: "Men’s Brown Wide Leg Fit Track Pant (ft3ojx)",
      productUrl:
        "https://www.meesho.com/mens-brown-wide-leg-fit-track-pant-with-drawstring-gym-workout-travel-casual-wear/p/ft3ojx",
      price: 338,
      stars: 5,
      reviewer: "Sayan Nath (3 Dec 2026)",
      comment:
        "No bad report No problem this product comfortable and affordable price",
    },
    {
      store: "YuvaIN",
      productTitle: "Men’s Brown Wide Leg Fit Track Pant (ft3ojx)",
      productUrl:
        "https://www.meesho.com/mens-brown-wide-leg-fit-track-pant-with-drawstring-gym-workout-travel-casual-wear/p/ft3ojx",
      price: 338,
      stars: 4,
      reviewer: "Haritage Artistry (23 Nov 2026)",
      comment:
        "Lower accha h le skte h but hamare according kapda wo nhi aaya jo humne socha tha or size issue h",
    },
    {
      store: "YuvaIN",
      productTitle: "Men’s Brown Wide Leg Fit Track Pant (ft3ojx)",
      productUrl:
        "https://www.meesho.com/mens-brown-wide-leg-fit-track-pant-with-drawstring-gym-workout-travel-casual-wear/p/ft3ojx",
      price: 338,
      stars: 3,
      reviewer: "Meesho User (26 Nov 2026)",
      comment: "Size didnt match",
    },
    {
      store: "YuvaIN",
      productTitle: "Men’s Brown Wide Leg Fit Track Pant (ft3ojx)",
      productUrl:
        "https://www.meesho.com/mens-brown-wide-leg-fit-track-pant-with-drawstring-gym-workout-travel-casual-wear/p/ft3ojx",
      price: 338,
      stars: 2,
      reviewer: "Priyanka Singh (21 Nov 2026)",
      comment:
        "There was a hole in it so I returned but nonetheless the quality was wonderful",
    },
    {
      store: "YuvaIN",
      productTitle: "Men’s Brown Wide Leg Fit Track Pant (ft3ojx)",
      productUrl:
        "https://www.meesho.com/mens-brown-wide-leg-fit-track-pant-with-drawstring-gym-workout-travel-casual-wear/p/ft3ojx",
      price: 338,
      stars: 1,
      reviewer: "Meesho User (31 Oct 2026)",
      comment: "Poor fabric",
    },
  ],
};

export async function GET() {
  try {
    const raw = await fs.readFile(DATA_FILE, "utf-8");
    return NextResponse.json(JSON.parse(raw));
  } catch {
    return NextResponse.json(SEEDED_REVIEWS);
  }
}

export async function POST() {
  if (process.env.VERCEL) {
    return NextResponse.json(
      { error: "Store review crawler only runs on local PC." },
      { status: 400 }
    );
  }
  try {
    await execAsync("node scripts/scrape-store-reviews.mjs", {
      cwd: process.cwd(),
      timeout: 290000,
    });
    const raw = await fs.readFile(DATA_FILE, "utf-8");
    return NextResponse.json(JSON.parse(raw));
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Scrape failed" },
      { status: 500 }
    );
  }
}

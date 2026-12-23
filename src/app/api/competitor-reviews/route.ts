import { exec } from "child_process";
import { promises as fs } from "fs";
import path from "path";
import { NextResponse } from "next/server";
import { promisify } from "util";

const execAsync = promisify(exec);
export const dynamic = "force-dynamic";
export const maxDuration = 300;

const DATA_FILE = path.join(process.cwd(), "data", "competitor-reviews.json");

const SEEDED_COMPETITOR_REVIEWS = {
  updatedAt: "2026-12-23T10:15:00.000Z",
  competitors: [
    {
      seller: "Pricha Enterprises",
      supplierId: "seeded-9ejrz4",
      productTitle: "Pricha Men Cotton Grey Baggy Fit Track Pants",
      productUrl:
        "https://www.meesho.com/pricha-men-cotton-grey-baggy-fit-track-pants/p/9ejrz4",
      price: 328,
      averageRating: 4.1,
      ratingCount: 5093,
      reviewCount: 2488,
      ratingCountMap: { "5": 2674, "4": 1315, "3": 530, "2": 170, "1": 404 },
    },
    {
      seller: "NFT Fashion",
      supplierId: "seeded-fdk1ik",
      productTitle:
        "Men’s Straight Fit Side Stripe Trousers Pack of 2 | Three Pockets",
      productUrl:
        "https://www.meesho.com/mens-straight-fit-side-stripe-trousers-pack-of-2-solid-casual-track-pants-with-three-pockets/p/fdk1ik",
      price: 596,
      averageRating: 4.2,
      ratingCount: 620,
      reviewCount: 323,
      ratingCountMap: { "5": 331, "4": 164, "3": 75, "2": 11, "1": 39 },
    },
    {
      seller: "ShoppyTrend",
      supplierId: "seeded-j2c7rb",
      productTitle:
        "Men's Black Dragon Printed Baggy Pants | Oversized Wide Leg Trousers",
      productUrl:
        "https://www.meesho.com/mens-black-dragon-printed-baggy-pants-japanese-graphic-oversized-wide-leg-trousers-for-men-women-anime-streetwear-loose-fit-pants/p/j2c7rb",
      price: 358,
      averageRating: 4.2,
      ratingCount: 85,
      reviewCount: 21,
      ratingCountMap: { "5": 54, "4": 13, "3": 8, "2": 4, "1": 6 },
    },
  ],
  reviews: [
    {
      reviewId: 1,
      seller: "Pricha Enterprises",
      productTitle: "Pricha Men Cotton Grey Baggy Fit Track Pants",
      productUrl:
        "https://www.meesho.com/pricha-men-cotton-grey-baggy-fit-track-pants/p/9ejrz4",
      price: 328,
      stars: 5,
      reviewer: "Satabdi Choudhary",
      comment:
        "Absolutely great product... perfect baggy lowers full aesthetic vibes, super comfortable too great fitting. The price is worth it.",
    },
    {
      reviewId: 2,
      seller: "Pricha Enterprises",
      productTitle: "Pricha Men Cotton Grey Baggy Fit Track Pants",
      productUrl:
        "https://www.meesho.com/pricha-men-cotton-grey-baggy-fit-track-pants/p/9ejrz4",
      price: 328,
      stars: 1,
      reviewer: "Meesho User",
      comment: "Got a hole in just 1 use literally bad luck",
    },
    {
      reviewId: 3,
      seller: "Pricha Enterprises",
      productTitle: "Pricha Men Cotton Grey Baggy Fit Track Pants",
      productUrl:
        "https://www.meesho.com/pricha-men-cotton-grey-baggy-fit-track-pants/p/9ejrz4",
      price: 328,
      stars: 2,
      reviewer: "Meesho User",
      comment: "All fabric quality is good but fit is very poor",
    },
    {
      reviewId: 4,
      seller: "Pricha Enterprises",
      productTitle: "Pricha Men Cotton Grey Baggy Fit Track Pants",
      productUrl:
        "https://www.meesho.com/pricha-men-cotton-grey-baggy-fit-track-pants/p/9ejrz4",
      price: 328,
      stars: 3,
      reviewer: "Subhan Sk",
      comment:
        "There is a sizing issue as the right leg is shorter than the left.",
    },
    {
      reviewId: 5,
      seller: "NFT Fashion",
      productTitle: "Men’s Straight Fit Side Stripe Trousers Pack of 2",
      productUrl:
        "https://www.meesho.com/mens-straight-fit-side-stripe-trousers-pack-of-2-solid-casual-track-pants-with-three-pockets/p/fdk1ik",
      price: 596,
      stars: 5,
      reviewer: "Shalin P",
      comment:
        "Such a good quality and comfortable fitting with good fabric, I advise everyone.",
    },
    {
      reviewId: 6,
      seller: "NFT Fashion",
      productTitle: "Men’s Straight Fit Side Stripe Trousers Pack of 2",
      productUrl:
        "https://www.meesho.com/mens-straight-fit-side-stripe-trousers-pack-of-2-solid-casual-track-pants-with-three-pockets/p/fdk1ik",
      price: 596,
      stars: 3,
      reviewer: "Sai Niranjan",
      comment: "Improve stitching quality then product quality was good",
    },
    {
      reviewId: 7,
      seller: "NFT Fashion",
      productTitle: "Men’s Straight Fit Side Stripe Trousers Pack of 2",
      productUrl:
        "https://www.meesho.com/mens-straight-fit-side-stripe-trousers-pack-of-2-solid-casual-track-pants-with-three-pockets/p/fdk1ik",
      price: 596,
      stars: 3,
      reviewer: "Anjali Burman",
      comment:
        "Ander winter wear pahanana hoga agar thand mein use kar rahe ho to (fabric is thin).",
    },
  ],
};

export async function GET() {
  try {
    const raw = await fs.readFile(DATA_FILE, "utf-8");
    return NextResponse.json(JSON.parse(raw));
  } catch {
    return NextResponse.json(SEEDED_COMPETITOR_REVIEWS);
  }
}

export async function POST() {
  if (process.env.VERCEL) {
    return NextResponse.json(
      { error: "Random competitor Chrome scan only runs on local PC." },
      { status: 400 }
    );
  }
  try {
    await execAsync("node scripts/scrape-competitor-reviews.mjs", {
      cwd: process.cwd(),
      timeout: 290000,
    });
    const raw = await fs.readFile(DATA_FILE, "utf-8");
    return NextResponse.json(JSON.parse(raw));
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Scan failed" },
      { status: 500 }
    );
  }
}

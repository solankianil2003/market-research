# Meesho Niche Keyword & Profit Tracker (Men's Baggy & Side-Stripe Track Pants)

Focused Vercel-ready Next.js application built around your target product (`hyf46s`) to track:
- **Customer-Mindset Keywords** via live Google Suggest India (`gl=in`) + Competitor Title Keyword Usage
- **Profitable Competitor Watchlist** (filtering out sub-₹250 price-war traps using real Meesho shipping + 18% GST + packaging + RTO math)
- **Automated Background Scans** via Vercel Cron (`/api/cron/track`)

## Local Setup
```bash
npm install
npm run dev
```
Open `http://localhost:3000`.

## Deploying to Vercel
1. Push this `meesho-baggy-tracker` folder to a GitHub repository and import it in [Vercel](https://vercel.com).
2. **Cron Schedule Note (`vercel.json`):**
   - `vercel.json` is configured for hourly runs (`0 * * * *`), which works on **Vercel Pro**.
   - If you are on the **Vercel Hobby (Free)** plan, change `"schedule": "0 * * * *"` in `vercel.json` to `"0 9 * * *"` (once daily), because Vercel Hobby allows 1 cron execution per day.
3. **Persistent Storage on Vercel:**
   - Serverless `/tmp` resets on cold starts. For permanent history on Vercel, create a free **Upstash Redis** database and add `UPSTASH_REDIS_REST_URL` and `UPSTASH_REDIS_REST_TOKEN` in Vercel Environment Variables.
4. **Honest Note on Meesho Scraping & Search Volume:**
   - Meesho does not expose internal daily search volume numbers publicly.
   - Meesho's web pages may occasionally block datacenter IPs (Vercel AWS IPs); when blocked, this app marks `fetchStatus: "blocked"` and preserves your last verified snapshot without faking data.

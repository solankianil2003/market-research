import Link from "next/link";
import {
  ArrowLeft,
  CheckCircle2,
  ExternalLink,
  ShieldAlert,
  Store,
  ThumbsDown,
  ThumbsUp,
} from "lucide-react";

interface StoreProductReview {
  title: string;
  price: number;
  rating: string;
  counts: string;
  url: string;
  positive: string[];
  negative: string[];
}

interface StoreAudit {
  name: string;
  url: string;
  storeRating: string;
  totalRatings: string;
  followers: string;
  totalProducts: string;
  statusNote: string;
  listings: StoreProductReview[];
}

const STORE_AUDITS: StoreAudit[] = [
  {
    name: "vyaam.in",
    url: "https://www.meesho.com/vyaamin?ms=2",
    storeRating: "3.8★",
    totalRatings: "286 Ratings",
    followers: "6 Followers",
    totalProducts: "59 Products",
    statusNote: "Zero 1★/2★ ratings on top baggy listings; clean white aesthetic praised.",
    listings: [
      {
        title:
          "Men's White Loose Straight Pants | Comfortable Relaxed Fit with Elasticated Waist & Drawstring | Full-Length Side Stripe Detail",
        price: 330,
        rating: "4.0★",
        counts: "13 Ratings, 4 Reviews (5★: 5, 4★: 3, 3★: 5, 2★: 0, 1★: 0)",
        url: "https://www.meesho.com/mens-white-loose-straight-pants-comfortable-relaxed-fit-with-elasticated-waist-drawstring-full-length-side-stripe-detail/p/ifc5ar?ms=2",
        positive: [
          '5.0★ (Khushi Khan): "Bahut acha h soft kpda h bahut silky typ ka"',
          '5.0★ (Meera Sheik): "Super quality"',
          '4.0★: "The pant is nice, fabric is soft and fitting is also good. It looks very classy in white."',
        ],
        negative: [
          '4.0★ Critical Note: "It feels a little thin, that\'s why 4 stars, otherwise it\'s good for the price 👍"',
        ],
      },
      {
        title:
          "Mens Relaxed Fit Track Pants for Workout Sports and Outdoor Activities",
        price: 336,
        rating: "4.4★",
        counts: "8 Ratings, 7 Reviews (5★: 5, 4★: 1, 3★: 2, 2★: 0, 1★: 0)",
        url: "https://www.meesho.com/mens-relaxed-fit-track-pants-for-workout-sports-and-outdoor-activities/p/ik5oto?ms=2",
        positive: [
          '5.0★ (Rudra Sha): "Really good baggy track pants. The fabric is super soft and comfortable. Worth the price"',
          '5.0★ (Chintan Kothiya): "Absolute value for money! The material feels so rich and premium, perfect for hitting the gym"',
        ],
        negative: [
          '3.0★ (Muhammed Mijlan): "Not bad" (no 1★ or 2★ complaints)',
        ],
      },
    ],
  },
  {
    name: "YuvaIN",
    url: "https://www.meesho.com/YuvaIN?ms=2",
    storeRating: "3.9★",
    totalRatings: "981 Ratings",
    followers: "18 Followers",
    totalProducts: "60–70 Products",
    statusNote:
      "Highest review volume among the 3 stores. Main complaints are sizing confusion, fabric expectation mismatch, and occasional hole/defect.",
    listings: [
      {
        title:
          "Men's White Relaxed/Baggy Fit Track Pants | Loose Fit Sportswear Bottom (hyf46s)",
        price: 344,
        rating: "4.1★",
        counts: "40 Ratings, 21 Reviews (5★: 23, 4★: 8, 3★: 3, 2★: 3, 1★: 3)",
        url: "https://www.meesho.com/mens-white-relaxedbaggy-fit-track-pants-loose-fit-sportswear-bottom/p/hyf46s?ms=2",
        positive: [
          '5.0★ (Gourav Chandra): "Loved the item and really happy with the purchase."',
          '5.0★: "Good quality 😘" / 4.0★ (Afroz Shikha): "Bahut achcha hai"',
        ],
        negative: [
          '1.0★: "Boro onek" (Too big / oversized)',
          '2.0★: "Bad fitness" / "Not nice"',
          '5.0★ Warning (Gaurav): "The material is different and it\'s not for long time wear.."',
        ],
      },
      {
        title:
          "Men’s Brown Wide Leg Fit Track Pant with Drawstring | Gym Workout, Travel & Casual Wear",
        price: 338,
        rating: "4.2★",
        counts: "167 Ratings, 71 Reviews (5★: 97, 4★: 36, 3★: 15, 2★: 5, 1★: 14)",
        url: "https://www.meesho.com/mens-brown-wide-leg-fit-track-pant-with-drawstring-gym-workout-travel-casual-wear/p/ft3ojx?ms=2",
        positive: [
          '5.0★ (Sayan Nath): "No bad report No problem this product comfortable and affordable price"',
          '5.0★ (Anjali Ambekar): "Nice fabric and same colour as shown in picture"',
          '5.0★ (Indhuja): "Superb quality and nice fitting"',
        ],
        negative: [
          '2.0★ (Priyanka Singh): "There was a hole in it so I returned but nonetheless the quality was wonderful"',
          '1.0★: "Poor fabric" / 2.0★: "Quality not good ..."',
          '3.0★: "Size didnt match" / 4.0★: "kapda wo nhi aaya jo humne socha tha or size issue h"',
        ],
      },
    ],
  },
  {
    name: "yuva.in (yuvain96229)",
    url: "https://www.meesho.com/yuvain96229?ms=2",
    storeRating: "New Store",
    totalRatings: "Too few ratings",
    followers: "1 Follower",
    totalProducts: "45 Products",
    statusNote:
      "Newly launched store (9 days old) selling white baggy/straight-leg track pants at ₹347–₹358.",
    listings: [
      {
        title:
          "Trendy Men's White Baggy Fit Track Pants | Relaxed Straight Leg Casual Joggers",
        price: 347,
        rating: "0★",
        counts: "0 Ratings, 0 Reviews (Listed 14 Dec 2026)",
        url: "https://www.meesho.com/trendy-mens-white-baggy-fit-track-pants-relaxed-straight-leg-casual-joggers/p/jvglch?ms=2",
        positive: ["No customer reviews yet (brand new catalog)."],
        negative: ["No negative reviews yet."],
      },
    ],
  },
];

export default function StoreReviewsPage() {
  return (
    <div className="max-w-7xl mx-auto px-4 py-6 space-y-6">
      {/* Header */}
      <header className="bg-slate-900 text-white rounded-2xl p-6 flex flex-col md:flex-row md:items-center md:justify-between gap-4">
        <div>
          <span className="inline-block text-xs font-bold uppercase tracking-wider bg-emerald-400 text-slate-950 px-2.5 py-0.5 rounded mb-2">
            Same Product &bull; 3-Store Review Audit
          </span>
          <h1 className="text-2xl font-bold flex items-center gap-2">
            <Store className="w-6 h-6 text-emerald-400" />
            vyaam.in vs YuvaIN vs yuva.in &mdash; Customer Reviews
          </h1>
          <p className="text-sm text-slate-300 mt-1">
            Aapke same White Baggy / Side-Stripe Track Pant ke teeno stores ke
            live Good (4★–5★) aur Bad (1★–2★) reviews.
          </p>
        </div>
        <Link
          href="/"
          className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-sm font-semibold border border-slate-700 shrink-0"
        >
          <ArrowLeft className="w-4 h-4" />
          Back to Market Tracker
        </Link>
      </header>

      {/* Master Quality Summary for NestStylein */}
      <section className="bg-blue-50 border border-blue-200 rounded-xl p-5 space-y-3">
        <h2 className="text-base font-bold text-blue-950 flex items-center gap-2">
          <ShieldAlert className="w-5 h-5 text-blue-700" />
          NestStylein Ke Liye Key Takeaways (In Teeno Stores Ke Reviews Se)
        </h2>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs text-slate-800">
          <div className="bg-white border border-blue-200 rounded-lg p-3 space-y-1">
            <div className="font-bold text-emerald-800">
              1. Customers Ko Kya Pasand Aa Raha Hai:
            </div>
            <ul className="list-disc pl-4 space-y-1">
              <li>Soft, silky-feel fabric &amp; clean classy white look (₹330–₹344).</li>
              <li>Relaxed baggy / wide-leg aesthetic drape over sneakers.</li>
              <li>Comfortable elastic waistband + drawstring for gym &amp; daily wear.</li>
            </ul>
          </div>
          <div className="bg-white border border-blue-200 rounded-lg p-3 space-y-1">
            <div className="font-bold text-red-800">
              2. Kin Cheezon Par 1★–2★ &amp; Returns Aa Rahe Hain (Aapko Avoid Karna Hai):
            </div>
            <ul className="list-disc pl-4 space-y-1">
              <li>
                <strong>&ldquo;Boro onek&rdquo; / Size issue:</strong> Regular buyers ko baggy fit zyada loose lagta hai &rarr; Size chart me inches + &ldquo;Relaxed Baggy Fit&rdquo; clearly likhein.
              </li>
              <li>
                <strong>&ldquo;Fabric is a little thin&rdquo; / &ldquo;Kapda wo nahi aaya jo socha tha&rdquo;:</strong> Clearly likhein <em>&ldquo;Lightweight breathable Polyester sportswear knit&rdquo;</em> (cotton ka jhootha claim na karein).
              </li>
              <li>
                <strong>&ldquo;There was a hole in it&rdquo;:</strong> Dispatch se pehle har piece ka seam/hole check zaroori hai.
              </li>
            </ul>
          </div>
        </div>
      </section>

      {/* Store-by-Store Breakdown */}
      <div className="space-y-6">
        {STORE_AUDITS.map((store) => (
          <section
            key={store.name}
            className="bg-white rounded-xl border border-slate-200 p-5 space-y-4"
          >
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-2 border-b border-slate-200 pb-3">
              <div>
                <div className="flex items-center gap-2">
                  <h2 className="text-lg font-bold text-slate-900">
                    {store.name}
                  </h2>
                  <span className="text-xs font-bold bg-slate-100 text-slate-800 px-2 py-0.5 rounded">
                    {store.storeRating} ({store.totalRatings})
                  </span>
                  <span className="text-xs text-slate-500">
                    {store.followers} &bull; {store.totalProducts}
                  </span>
                </div>
                <p className="text-xs text-slate-600 mt-1">{store.statusNote}</p>
              </div>
              <a
                href={store.url}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1 text-xs font-semibold text-blue-600 hover:underline shrink-0"
              >
                Open Store on Meesho <ExternalLink className="w-3.5 h-3.5" />
              </a>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {store.listings.map((item) => (
                <div
                  key={item.url}
                  className="border border-slate-200 rounded-xl p-4 bg-slate-50 space-y-3"
                >
                  <div>
                    <div className="flex items-start justify-between gap-2">
                      <h3 className="font-bold text-sm text-slate-900">
                        {item.title}
                      </h3>
                      <span className="font-bold text-sm text-emerald-700 shrink-0">
                        ₹{item.price}
                      </span>
                    </div>
                    <div className="text-xs text-slate-500 mt-1 flex items-center justify-between gap-2">
                      <span>
                        <strong>{item.rating}</strong> &bull; {item.counts}
                      </span>
                      <a
                        href={item.url}
                        target="_blank"
                        rel="noreferrer"
                        className="text-blue-600 hover:underline inline-flex items-center gap-0.5 shrink-0"
                      >
                        Product <ExternalLink className="w-3 h-3" />
                      </a>
                    </div>
                  </div>

                  <div className="bg-emerald-50 border border-emerald-200 rounded-lg p-3 text-xs">
                    <div className="font-bold text-emerald-900 flex items-center gap-1.5 mb-1">
                      <ThumbsUp className="w-3.5 h-3.5" /> Good Reviews (4★–5★)
                    </div>
                    <ul className="list-disc pl-4 space-y-1 text-emerald-900">
                      {item.positive.map((p, i) => (
                        <li key={i}>{p}</li>
                      ))}
                    </ul>
                  </div>

                  <div className="bg-red-50 border border-red-200 rounded-lg p-3 text-xs">
                    <div className="font-bold text-red-900 flex items-center gap-1.5 mb-1">
                      <ThumbsDown className="w-3.5 h-3.5" /> Bad / Critical
                      Feedback (1★–3★)
                    </div>
                    <ul className="list-disc pl-4 space-y-1 text-red-900">
                      {item.negative.map((n, i) => (
                        <li key={i}>{n}</li>
                      ))}
                    </ul>
                  </div>
                </div>
              ))}
            </div>
          </section>
        ))}
      </div>

      <div className="bg-slate-900 text-slate-100 rounded-xl p-4 text-xs flex items-center gap-2">
        <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
        <span>
          <strong>Price Note:</strong> Teeno stores ₹330–₹347 par sell kar rahe
          hain. Aapka ₹170 ready cost + hidden charges (break-even ~₹300) ke
          hisab se <strong>₹359–₹389</strong> par quality QC aur better photos
          ke saath listing karna sabse safe aur profitable rahega.
        </span>
      </div>
    </div>
  );
}

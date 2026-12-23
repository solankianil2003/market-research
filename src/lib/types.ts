export interface TrackedProduct {
  id: string;
  url: string;
  title: string;
  seller: string;
  price: number;
  netQuantity: number;
  rating: number;
  ratingCount: number;
  reviewCount: number;
  isReference?: boolean;
  baselineRatingCount: number;
  ratingDelta: number;
  priceDelta: number;
  lastChecked: string;
  fetchStatus: "seeded" | "live" | "blocked";
}

export interface KeywordInsight {
  keyword: string;
  intentGroup: "core" | "baggy_style" | "customer_hinglish" | "combo";
  googleSuggestions: string[];
  suggestionCount: number;
  competitorTitleMatches: number;
  lastChecked: string;
}

export interface MarginConfig {
  cogsPerPiece: number;
  shippingForwardSingle: number;
  shippingForwardCombo: number;
  shippingGstRate: number;
  packagingCost: number;
  localHandlingCost: number;
  rtoRatePercent: number;
}

export interface RunLog {
  timestamp: string;
  trigger: "cron" | "manual";
  productsChecked: number;
  liveSuccessCount: number;
  blockedCount: number;
  keywordsChecked: number;
  summary: string;
}

export interface SnapshotRecord {
  id: string;
  timestamp: string;
  dateStr: string;
  timeStr: string;
  productId: string;
  seller: string;
  price: number;
  rating: number;
  ratingCount: number;
  ratingDelta: number;
  estNetProfit: number;
  verdict: "PROFITABLE" | "LOW MARGIN" | "PRICE-WAR TRAP";
  fetchStatus: "seeded" | "live" | "blocked";
}

export interface SellerReviewProfile {
  productId: string;
  seller: string;
  price: number;
  rating: number;
  ratingCount: number;
  reviewCount: number;
  goodHighlights: string[];
  badComplaints: string[];
  nestStyleinAction: string;
}

export interface TrackerState {
  products: TrackedProduct[];
  keywords: KeywordInsight[];
  sellerReviews?: SellerReviewProfile[];
  marginConfig: MarginConfig;
  logs: RunLog[];
  historyRecords: SnapshotRecord[];
  lastRunAt: string | null;
}

export interface UnitEconomicsResult {
  sellingPrice: number;
  netQuantity: number;
  shippingWithGst: number;
  packaging: number;
  localHandling: number;
  rtoBuffer: number;
  cogsTotal: number;
  breakEvenPrice: number;
  netPayoutBeforeCogs: number;
  estimatedNetProfit: number;
  profitPerPiece: number;
  verdict: "PROFITABLE" | "LOW MARGIN" | "PRICE-WAR TRAP";
}

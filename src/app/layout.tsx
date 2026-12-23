import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Meesho Baggy Track Pant Tracker | Niche SEO & Profit Monitor",
  description:
    "Focused market research, keyword demand tracker, and profitability monitor for Men's Baggy & Side-Stripe Track Pants on Meesho.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" suppressHydrationWarning>
      <body className="antialiased min-h-screen" suppressHydrationWarning>
        {children}
      </body>
    </html>
  );
}

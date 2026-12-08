import type { Metadata } from "next";
import { Inter, Plus_Jakarta_Sans } from "next/font/google";

import "./globals.css";

// Okra-style geometric typography: Jakarta Sans for UI headings/numbers, Inter for body.
const jakarta = Plus_Jakarta_Sans({
  subsets: ["latin"],
  weight: ["500", "600", "700", "800"],
  variable: "--font-jakarta",
});
const inter = Inter({ subsets: ["latin"], variable: "--font-inter" });

export const metadata: Metadata = {
  title: "BlinkIT Grocery Sales Analytics — SapphireIQ",
  description:
    "Interactive executive dashboard for the BlinkIT grocery sales analysis. Prepared by Priyanshu (SapphireIQ).",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" suppressHydrationWarning>
      <body className={`${jakarta.variable} ${inter.variable} font-sans`}>{children}</body>
    </html>
  );
}

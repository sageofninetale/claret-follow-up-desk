import type { Metadata, Viewport } from "next";
import { Hanken_Grotesk, Martian_Mono } from "next/font/google";
import "./globals.css";
// Hanken Grotesk: closest Google font to Claret Capital's PP Neue Montreal
const sans = Hanken_Grotesk({ subsets: ["latin"], weight: ["400", "500", "600", "700"], variable: "--font-brand-sans", display: "swap" });
const martian = Martian_Mono({ subsets: ["latin"], weight: ["400", "500"], variable: "--font-martian", display: "swap" });
export const metadata: Metadata = { title: "Follow-up Desk | Outreach follow-up agent", description: "Reads outreach email, works out the state of every thread, and tells each banker what to do next." };
export const viewport: Viewport = { width: "device-width", initialScale: 1 };
export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (<html lang="en-GB" className={`${sans.variable} ${martian.variable}`}><body className="min-h-screen font-sans antialiased">{children}</body></html>);
}

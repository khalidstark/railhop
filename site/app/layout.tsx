import type { Metadata, Viewport } from "next";
import { Bricolage_Grotesque, IBM_Plex_Sans_Arabic, Inter } from "next/font/google";
import "./globals.css";

const inter = Inter({ subsets: ["latin"], variable: "--font-inter", display: "swap" });
const display = Bricolage_Grotesque({ subsets: ["latin"], variable: "--font-display", display: "swap", weight: ["500", "700", "800"] });
const arabic = IBM_Plex_Sans_Arabic({ subsets: ["arabic"], variable: "--font-arabic", display: "swap", weight: ["400", "500", "600", "700"] });

export const metadata: Metadata = {
  title: "RAILHOP · Close the gap. Complete the journey.",
  description: "Last-mile bikes for the East Nile Monorail, placed with real GIS data. GIW26, Track 1: Urban Mobility, Team 10.",
  icons: { icon: "/icon.svg" },
};

export const viewport: Viewport = { themeColor: "#102A43", width: "device-width", initialScale: 1 };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" dir="ltr" className={`${inter.variable} ${display.variable} ${arabic.variable}`}>
      <body>{children}</body>
    </html>
  );
}

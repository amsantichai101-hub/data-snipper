import type { Metadata, Viewport } from "next";
import { Noto_Sans_Thai } from "next/font/google";
import "./globals.css";

const notoSansThai = Noto_Sans_Thai({
  subsets: ["thai", "latin"],
  weight: ["300", "400", "500", "600", "700"],
  variable: "--font-apple-thai",
  display: "swap",
});

export const metadata: Metadata = {
  title: "DataSnipper for Excel — Audit & Finance Simulator",
  description:
    "Excel-native DataSnipper workspace simulator with side-by-side PDF/Document Viewer, Text/Sum/Validation/Exception/Table Snips, Document Matching, DocuMine AI, and OpenThai OCR 2.1.4.",
  manifest: "/manifest.json",
  applicationName: "DataSnipper XL",
  appleWebApp: {
    capable: true,
    statusBarStyle: "black-translucent",
    title: "DataSnipper XL",
  },
  icons: {
    icon: [
      { url: "/icons/favicon-32.png", sizes: "32x32", type: "image/png" },
      { url: "/icons/icon-192.png", sizes: "192x192", type: "image/png" },
      { url: "/icons/logo.svg", type: "image/svg+xml" },
    ],
    apple: [{ url: "/icons/apple-touch-icon.png", sizes: "180x180", type: "image/png" }],
  },
};

export const viewport: Viewport = {
  themeColor: "#217346",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="th" className={notoSansThai.variable}>
      <body className="h-screen w-screen overflow-hidden select-none font-sans">
        {children}
      </body>
    </html>
  );
}

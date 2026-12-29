import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "DataSnipper for Excel — Audit & Finance Simulator",
  description:
    "Excel-native DataSnipper workspace simulator with side-by-side PDF/Document Viewer, Text/Sum/Validation/Exception/Table Snips, Document Matching, and DocuMine AI Extraction.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="th">
      <body className="h-screen w-screen overflow-hidden select-none">
        {children}
      </body>
    </html>
  );
}

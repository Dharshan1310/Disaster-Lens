import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "DisasterAI | Tamil Nadu & India Emergency Assessment",
  description:
    "Agentic AI-powered UAV & EO disaster assessment, georeferencing, and TNSDMA/NDRF response planning system.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <body className="min-h-screen bg-[#060b14] text-slate-100 antialiased">
        <a
          href="#main-content"
          className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-50 focus:rounded-md focus:bg-sky-500 focus:px-4 focus:py-2 focus:text-sm focus:font-semibold focus:text-slate-950"
        >
          Skip to main content
        </a>
        {children}
      </body>
    </html>
  );
}

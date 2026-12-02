import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Borrower Early-Warning Risk Platform",
  description:
    "Deterministic credit early-warning scoring, risk trend replay, scenario simulation, and grounded AI explanations.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <body className="min-h-screen bg-slate-50 text-slate-900 antialiased">
        {children}
      </body>
    </html>
  );
}

import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Plantrinity — 2026–27 Planner",
  description: "A calm, premium full-year digital planner for August 2026 through July 2027.",
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}

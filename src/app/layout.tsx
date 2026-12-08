import type { Metadata } from "next";
import { themeCssVars } from "@/lib/theme";
import "./globals.css";

export const metadata: Metadata = { title: "Endless Drive – מרוץ קוקפיט" };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="he" dir="rtl">
      <head><style>{`:root{${themeCssVars()}}`}</style></head>
      <body>{children}</body>
    </html>
  );
}

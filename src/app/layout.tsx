import type { Metadata, Viewport } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: { default: "Test Taker", template: "%s · Test Taker" },
  description: "Online tests for students: timed sections, MCQs and coding problems.",
};

export const viewport: Viewport = {
  themeColor: "#1E3B2F",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body className="min-h-screen antialiased">{children}</body>
    </html>
  );
}

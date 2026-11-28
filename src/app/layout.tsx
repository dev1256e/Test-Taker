import type { Metadata, Viewport } from "next";
import "@fontsource-variable/inter";
import "./globals.css";
import { Toaster } from "sonner";
import { NavProgress } from "@/components/nav-progress";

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
      <head>
        {/* The code editor loads from jsDelivr; connect early so it appears instantly. */}
        <link rel="preconnect" href="https://cdn.jsdelivr.net" crossOrigin="" />
      </head>
      <body className="min-h-screen antialiased">
        <NavProgress />
        {children}
        <Toaster
          position="bottom-right"
          richColors
          closeButton
          toastOptions={{ style: { fontFamily: "var(--font-sans)", borderRadius: "12px" } }}
        />
      </body>
    </html>
  );
}

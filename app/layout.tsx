import type { Metadata, Viewport } from "next";
import { Geologica } from "next/font/google";
import { Providers } from "@/components/providers";
import "./globals.css";

/** The one product font. Creator page fonts are lib/page-fonts.ts (loaded with creator pages only). */
const geologica = Geologica({ variable: "--font-geologica", subsets: ["latin"] });

export const metadata: Metadata = {
  metadataBase: new URL(process.env.APP_URL ?? "http://localhost:3000"),
  title: { default: "Linkee.bio — one link. All of you.", template: "%s — Linkee" },
  description:
    "Make your page in minutes, answer Instagram comments with AI drafts, and publish a new post to Instagram and Facebook at once.",
  openGraph: { siteName: "Linkee", type: "website" },
};

export const viewport: Viewport = {
  themeColor: "#f7f7f7",
  colorScheme: "light",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" className={`${geologica.variable} h-full`}>
      <body className="min-h-full">
        <Providers>
          {children}
        </Providers>
      </body>
    </html>
  );
}

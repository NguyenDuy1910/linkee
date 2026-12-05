import type { Metadata, Viewport } from "next";
import { Bricolage_Grotesque, Caveat, Fraunces, Geologica, Inter, Nunito, Space_Mono } from "next/font/google";
import { Providers } from "@/components/providers";
import "./globals.css";

/** The one product font. */
const geologica = Geologica({ variable: "--font-geologica", subsets: ["latin"] });

/* Creator page fonts (Design → Font): they style the creator's page only, so they aren't preloaded. */
const pageSans = Inter({ variable: "--font-page-sans", subsets: ["latin"], preload: false });
const pageSerif = Fraunces({ variable: "--font-page-serif", subsets: ["latin"], preload: false });
const pageMono = Space_Mono({ variable: "--font-page-mono", subsets: ["latin"], weight: ["400", "700"], preload: false });
const pageRounded = Nunito({ variable: "--font-page-rounded", subsets: ["latin"], preload: false });
const pageDisplay = Bricolage_Grotesque({ variable: "--font-page-display", subsets: ["latin"], preload: false });
const pageScript = Caveat({ variable: "--font-page-script", subsets: ["latin"], preload: false });

const fontVariables = [geologica, pageSans, pageSerif, pageMono, pageRounded, pageDisplay, pageScript].map((f) => f.variable).join(" ");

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
    <html lang="en" className={`${fontVariables} h-full`}>
      <body className="min-h-full">
        <Providers>
          {children}
        </Providers>
      </body>
    </html>
  );
}

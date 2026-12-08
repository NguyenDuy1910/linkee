import { AVATAR_MAYA, portrait } from "@/components/marketing/portrait";
import { lookTheme } from "@/lib/bio";
import type { PageContent } from "@/lib/data/types";

/** Example pages on the landing showcase (marketing illustrations, not accounts). */
export interface Demo {
  slug: string;
  page: PageContent;
}

const demo = (
  slug: string,
  page: Omit<PageContent, "links" | "socials" | "highlights" | "services" | "offers"> & { socials: PageContent["socials"][number]["platform"][]; links: string[]; highlights?: PageContent["highlights"] },
): Demo => ({
  slug,
  page: {
    ...page,
    highlights: page.highlights ?? [],
    socials: page.socials.map((platform) => ({ platform, url: "x" })),
    links: page.links.map((title, i) => ({ id: `${slug}-${i}`, title, url: "", visible: true })),
    services: [],
    offers: [],
  },
});

export const DEMOS: Demo[] = [
  demo("maya.makes", {
    displayName: "Maya Rivers",
    bio: "Ceramics, slow mornings & studio notes. New pieces every first Friday.",
    avatarUrl: AVATAR_MAYA,
    theme: lookTheme("linen"),
    socials: ["instagram", "tiktok", "youtube"],
    links: ["Shop the spring collection", "Studio notes — monthly newsletter", "Watch: throwing a moon jar", "Book a wheel class in Portland"],
  }),
  demo("socalfoodie", {
    displayName: "SoCal Foodie",
    bio: "Honest food reviews · IE / SGV / OC.",
    highlights: [
      { value: "159K views", label: "in 30 days" },
      { value: "Level 7", label: "Google Reviews" },
    ],
    avatarUrl: portrait("SoCal Foodie"),
    theme: lookTheme("clay"),
    socials: ["tiktok", "instagram", "youtube"],
    links: ["Collabs: DM or email", "118K views on a collab video", "Package 1 · Review reel · $150", "Package 2 · Food showcase reel · $100", "Package 3 · Photos + review · $50"],
  }),
  demo("kai.after.dark", {
    displayName: "Kai Okafor",
    bio: "House & disco. Friday residency at Lowlight.",
    avatarUrl: portrait("Kai Okafor"),
    theme: lookTheme("noir"),
    socials: ["instagram", "youtube"],
    links: ["New mix: Lowlight Sessions 07", "Tickets — Friday at Lowlight", "Booking inquiries"],
  }),
];

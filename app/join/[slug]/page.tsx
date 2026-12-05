import { redirect } from "next/navigation";
import { getReferrerName } from "@/lib/data/accounts";

/** Referral link linkee.bio/join/<username> → Sign up, crediting that creator (when the page exists). */
export default async function JoinPage({ params }: PageProps<"/join/[slug]">) {
  const slug = (await params).slug.trim().toLowerCase();
  redirect((await getReferrerName(slug)) ? `/signup?ref=${encodeURIComponent(slug)}` : "/signup");
}

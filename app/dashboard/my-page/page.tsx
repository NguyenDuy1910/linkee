import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { MyPageEditor } from "@/app/dashboard/my-page/my-page-editor";
import { getPage } from "@/lib/data/pages";
import { requireUser } from "@/lib/data/session";

export const metadata: Metadata = { title: "My Page" };

export default async function MyPage() {
  const user = await requireUser();
  const page = await getPage(user.id);
  if (!page) notFound();
  return <MyPageEditor username={page.username} isPublic={page.isPublic} showWelcome={user.showWelcome} initialDraft={page.draft ?? page.live} initialLive={page.live} />;
}

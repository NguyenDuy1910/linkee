import { ArrowLeft } from "@gravity-ui/icons";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { MyPageEditor } from "@/app/dashboard/my-page/my-page-editor";
import { getPage } from "@/lib/data/pages";
import { requireAdmin } from "@/lib/data/session";

export const metadata: Metadata = { title: "Edit page" };

/** Admin › Users › Edit page: the account's My Page editor; every save, upload and Publish goes to that account. */
export default async function AdminEditPage({ params }: PageProps<"/admin/users/[id]/page">) {
  await requireAdmin();
  const { id } = await params;
  const page = await getPage(id);
  if (!page) notFound();

  return (
    <div className="lk-admin-editpage">
      <div className="lk-admin-editpage__head">
        <Link href="/admin/users" className="lk-admin-backlink">
          <ArrowLeft className="lk-icon" aria-hidden /> Users
        </Link>
        <p className="lk-admin-editpage__who">
          Editing linkee.bio/<strong>{page.username}</strong>
        </p>
      </div>
      <MyPageEditor
        username={page.username}
        isPublic={page.isPublic}
        showWelcome={false}
        initialDraft={page.draft ?? page.live}
        initialLive={page.live}
        ownerId={id}
      />
    </div>
  );
}

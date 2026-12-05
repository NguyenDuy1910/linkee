import { ChevronLeft, ChevronRight } from "@gravity-ui/icons";
import Link from "next/link";
import { fmt } from "@/components/admin/format";

/** "26–50 of 132" with Previous / Next links. Hidden when everything fits on one page. */
export function Pager({ page, pageSize, total, hrefFor }: { page: number; pageSize: number; total: number; hrefFor: (page: number) => string }) {
  const pages = Math.max(1, Math.ceil(total / pageSize));
  if (pages <= 1) return null;
  const from = (page - 1) * pageSize + 1;
  const to = Math.min(total, page * pageSize);
  const cls = "button button--secondary button--sm";
  return (
    <nav className="lk-admin-pager" aria-label="Pages">
      <span className="lk-muted lk-small lk-num">
        {fmt(from)}–{fmt(to)} of {fmt(total)}
      </span>
      <div className="lk-row">
        {page > 1 ? (
          <Link className={cls} href={hrefFor(page - 1)} rel="prev">
            <ChevronLeft className="lk-icon" aria-hidden /> Previous
          </Link>
        ) : (
          <span className={cls} aria-disabled="true" data-disabled="true">
            <ChevronLeft className="lk-icon" aria-hidden /> Previous
          </span>
        )}
        {page < pages ? (
          <Link className={cls} href={hrefFor(page + 1)} rel="next">
            Next <ChevronRight className="lk-icon" aria-hidden />
          </Link>
        ) : (
          <span className={cls} aria-disabled="true" data-disabled="true">
            Next <ChevronRight className="lk-icon" aria-hidden />
          </span>
        )}
      </div>
    </nav>
  );
}

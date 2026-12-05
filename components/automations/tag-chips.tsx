import { Xmark } from "@gravity-ui/icons";

/** Removable word chips under a keyword / words-to-skip field. */
export function TagChips({ items, onRemove }: { items: string[]; onRemove: (index: number) => void }) {
  if (!items.length) return null;
  return (
    <div className="lk-chiprow">
      {items.map((k, i) => (
        <span key={k} className="lk-tag-chip">
          {k}
          <button type="button" onClick={() => onRemove(i)} aria-label={`Remove ${k}`}>
            <Xmark aria-hidden />
          </button>
        </span>
      ))}
    </div>
  );
}

import type { CSSProperties, ReactNode, Ref } from "react";

const SIZE_CLASS = { sm: "lk-phone--sm", md: "", canvas: "lk-phone--canvas", thumb: "lk-phone--thumb" } as const;

/**
 * A frosted page card: the page is laid out at a logical 375×812 and zoomed by --phone-scale, so every
 * preview is an exact miniature of a 375px phone; content scrolls inside. `scale` overrides the size.
 */
export function PageCard({
  size = "md",
  scale,
  className = "",
  screenRef,
  children,
}: {
  size?: keyof typeof SIZE_CLASS;
  scale?: number;
  className?: string;
  screenRef?: Ref<HTMLDivElement>;
  children: ReactNode;
}) {
  return (
    <div className={`lk-phone ${SIZE_CLASS[size]} ${className}`} style={scale ? ({ "--phone-scale": scale } as CSSProperties) : undefined}>
      <div className="lk-phone__screen" ref={screenRef}>
        {children}
      </div>
    </div>
  );
}

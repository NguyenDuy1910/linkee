"use client";

import { useCallback, useEffect, useRef, useState, useSyncExternalStore, type KeyboardEvent, type MouseEvent, type ReactNode } from "react";

const REDUCED_MOTION = "(prefers-reduced-motion: reduce)";
function subscribeReducedMotion(onChange: () => void) {
  const mq = matchMedia(REDUCED_MOTION);
  mq.addEventListener("change", onChange);
  return () => mq.removeEventListener("change", onChange);
}

/** Phone position relative to the current example: centre, right, left. */
function stagePos(k: number, cur: number, n: number): "center" | "right" | "left" {
  const d = (k - cur + n) % n;
  return d === 0 ? "center" : d === 1 ? "right" : "left";
}

/**
 * Example pages: the centre one is "live". Drag the pages left/right with the mouse (or swipe, or scroll
 * sideways on a trackpad), tap a side page, a dot, or use ←/→. Auto-advances every 4.5s unless hovered,
 * focused, hidden or reduced motion is on.
 */
export function ExampleStage({ slugs, pages }: { slugs: string[]; pages: ReactNode[] }) {
  const n = slugs.length;
  const [cur, setCur] = useState(0);
  // How much of the current address is typed: { of: index it belongs to, chars }.
  const [typing, setTyping] = useState({ of: 0, chars: 0 });
  const still = useSyncExternalStore(subscribeReducedMotion, () => matchMedia(REDUCED_MOTION).matches, () => false);
  const paused = useRef(false);
  const dragged = useRef(false);
  const x0 = useRef<number | null>(null);
  const wheelLock = useRef(0);
  const [tick, setTick] = useState(0);
  const dots = useRef<(HTMLButtonElement | null)[]>([]);
  const typed = still ? slugs[cur] : slugs[cur].slice(0, typing.of === cur ? typing.chars : 0);

  const show = useCallback(
    (i: number) => {
      setCur(((i % n) + n) % n);
      setTick((t) => t + 1); // restart the auto-advance timer
    },
    [n],
  );

  // Type the address of the current example.
  useEffect(() => {
    if (still) return;
    const length = slugs[cur].length;
    let k = 0;
    const timer = setInterval(() => {
      k += 1;
      setTyping({ of: cur, chars: k });
      if (k >= length) clearInterval(timer);
    }, 55);
    return () => clearInterval(timer);
  }, [cur, slugs, still]);

  // Auto-advance.
  useEffect(() => {
    if (still) return;
    const timer = setInterval(() => {
      if (!paused.current && !document.hidden) setCur((c) => (c + 1) % n);
    }, 4500);
    return () => clearInterval(timer);
  }, [still, n, tick]);

  // Drag / swipe: past 40px the next page comes forward.
  useEffect(() => {
    const onMove = (e: PointerEvent) => {
      if (x0.current == null) return;
      const dx = e.clientX - x0.current;
      if (Math.abs(dx) < 40) return;
      x0.current = null;
      dragged.current = true;
      setCur((c) => (((c + (dx < 0 ? 1 : -1)) % n) + n) % n);
      setTick((t) => t + 1);
    };
    const onUp = () => (x0.current = null);
    window.addEventListener("pointermove", onMove);
    window.addEventListener("pointerup", onUp);
    return () => {
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("pointerup", onUp);
    };
  }, [n]);

  // Two-finger sideways scroll on a trackpad (non-passive, so it can't be a React prop).
  const area = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const el = area.current;
    if (!el) return;
    const onWheel = (e: WheelEvent) => {
      if (Math.abs(e.deltaX) <= Math.abs(e.deltaY) || Math.abs(e.deltaX) < 12) return;
      e.preventDefault();
      if (Date.now() < wheelLock.current) return;
      wheelLock.current = Date.now() + 600;
      setCur((c) => (((c + (e.deltaX > 0 ? 1 : -1)) % n) + n) % n);
      setTick((t) => t + 1);
    };
    el.addEventListener("wheel", onWheel, { passive: false });
    return () => el.removeEventListener("wheel", onWheel);
  }, [n]);

  const onClick = (e: MouseEvent<HTMLDivElement>) => {
    const target = e.target as HTMLElement;
    // Inside the live example, links and icons stay put (it's a demo); "Get yours like …" signs up.
    if (target.closest(".lk-bio__link, .lk-bio__social, .lk-bio__share")) return void e.preventDefault();
    if (dragged.current) {
      // The end of a drag isn't a tap.
      dragged.current = false;
      e.preventDefault();
      e.stopPropagation();
    }
  };

  const onKeyDown = (e: KeyboardEvent<HTMLDivElement>) => {
    if (e.key !== "ArrowLeft" && e.key !== "ArrowRight") return;
    e.preventDefault();
    const next = (((cur + (e.key === "ArrowRight" ? 1 : -1)) % n) + n) % n;
    show(next);
    if ((e.target as HTMLElement).closest(".lk-stage__dot")) dots.current[next]?.focus();
  };

  return (
    <div
      className="lk-stage"
      aria-roledescription="carousel"
      aria-label="Pages made with Linkee"
      onClickCapture={onClick}
      onKeyDown={onKeyDown}
      onPointerEnter={() => (paused.current = true)}
      onPointerLeave={() => (paused.current = false)}
      onFocus={() => (paused.current = true)}
      onBlur={() => (paused.current = false)}
    >
      <div className="lk-stage__url" aria-live="polite">
        <i aria-hidden="true" />
        linkee.bio/<b>{typed}</b>
        <span className="lk-stage__caret" aria-hidden="true" />
      </div>
      <div
        className="lk-stage__phones"
        ref={area}
        onPointerDown={(e) => {
          if (e.button === 0) {
            x0.current = e.clientX;
            dragged.current = false;
          }
        }}
      >
        {pages.map((page, i) => (
          <div key={slugs[i]} className="lk-stage__phone" data-pos={stagePos(i, cur, n)}>
            <div inert={i !== cur}>{page}</div>
            <button type="button" className="lk-stage__pick" aria-label={`Show linkee.bio/${slugs[i]}`} tabIndex={-1} onClick={() => show(i)} />
          </div>
        ))}
      </div>
      <div className="lk-stage__dots" role="tablist" aria-label="Choose an example">
        {slugs.map((slug, i) => (
          <button
            key={slug}
            ref={(el) => {
              dots.current[i] = el;
            }}
            type="button"
            role="tab"
            className="lk-stage__dot"
            aria-selected={i === cur}
            tabIndex={i === cur ? 0 : -1}
            aria-label={`linkee.bio/${slug}`}
            onClick={() => show(i)}
          />
        ))}
      </div>
    </div>
  );
}

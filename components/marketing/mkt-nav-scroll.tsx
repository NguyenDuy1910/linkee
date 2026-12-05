"use client";

import { useEffect, useState, type ReactNode } from "react";

/** The floating nav gets a stronger shadow once the page scrolls. */
export function MktNavScroll({ children }: { children: ReactNode }) {
  const [scrolled, setScrolled] = useState(false);
  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 8);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);
  return (
    <header className="lk-mkt-nav" data-scrolled={scrolled}>
      {children}
    </header>
  );
}

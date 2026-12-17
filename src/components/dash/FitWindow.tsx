"use client";
import { useLayoutEffect, useRef } from "react";

// Marks the app's scroll area as "fit to window" while the dashboard is on screen (the CSS for it is in app.css, under
// ".et-main.is-fit"). It is done here, not with a CSS :has() match, because Next keeps pages you have already visited alive but
// hidden: a :has() rule keeps matching the hidden dashboard and switches scrolling off on Highway, the Marketplace and others.
// Effects stop while a page is hidden, so the cleanup below removes the class as soon as you navigate away.
export function FitWindow() {
  const marker = useRef<HTMLSpanElement>(null);
  useLayoutEffect(() => {
    const main = marker.current?.closest(".et-main");
    main?.classList.add("is-fit");
    return () => main?.classList.remove("is-fit");
  }, []);
  return <span ref={marker} hidden />;
}

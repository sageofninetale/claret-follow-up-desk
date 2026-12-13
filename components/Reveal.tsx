"use client";
import { useEffect } from "react";

/* Adds a quiet fade-up to every [data-reveal] element as it enters the viewport.
   Content is fully visible without JS; the hidden state only applies once this runs
   (html.reveal-on), and prefers-reduced-motion skips it entirely (see globals.css). */
export default function Reveal() {
  useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches || !("IntersectionObserver" in window)) return;
    const els = Array.from(document.querySelectorAll<HTMLElement>("[data-reveal]"));
    const vh = window.innerHeight;
    els.forEach((el) => { if (el.getBoundingClientRect().top < vh * 0.92) el.dataset.shown = "1"; });
    document.documentElement.classList.add("reveal-on");
    const io = new IntersectionObserver((entries) => {
      entries.forEach((e) => { if (e.isIntersecting) { (e.target as HTMLElement).dataset.shown = "1"; io.unobserve(e.target); } });
    }, { rootMargin: "0px 0px -8% 0px", threshold: 0.08 });
    els.forEach((el) => { if (!el.dataset.shown) io.observe(el); });
    return () => { io.disconnect(); document.documentElement.classList.remove("reveal-on"); };
  }, []);
  return null;
}

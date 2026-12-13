"use client";

import type { ButtonHTMLAttributes, ReactNode } from "react";

type Variant = "primary" | "secondary" | "ghost" | "danger";

export function Button({ variant = "secondary", className = "", ...props }: ButtonHTMLAttributes<HTMLButtonElement> & { variant?: Variant }) {
  const styles: Record<Variant, string> = {
    primary: "bg-ink text-white hover:bg-ink-2 disabled:bg-paper-2 disabled:text-[#6F7277]",
    secondary: "bg-white text-ink border border-grey-2 hover:border-ink hover:bg-paper disabled:text-slate-400",
    ghost: "text-slate-600 hover:bg-slate-100 disabled:text-slate-300",
    danger: "bg-white text-claret border border-claret hover:bg-claret-tint",
  };
  return (
    <button
      type="button"
      className={`inline-flex min-h-9 items-center justify-center gap-1.5 rounded-[3px] px-3 py-1.5 text-[13px] font-semibold transition-colors disabled:cursor-not-allowed ${styles[variant]} ${className}`}
      {...props}
    />
  );
}

export function Card({ children, className = "", id }: { children: ReactNode; className?: string; id?: string }) {
  return (
    <section id={id} className={`scroll-mt-4 rounded-[4px] border border-line bg-white p-4 sm:p-6 ${className}`}>
      {children}
    </section>
  );
}

export function SectionTitle({ step, title, hint, right }: { step: number; title: string; hint?: string; right?: ReactNode }) {
  return (
    <div className="mb-4 flex flex-wrap items-start justify-between gap-3">
      <div className="min-w-0">
        <h2 className="flex items-center gap-2 text-lg font-semibold text-slate-900">
          <span className="inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-[2px] bg-ink font-mono text-[10.5px] font-medium text-white">{step}</span>
          {title}
        </h2>
        {hint && <p className="mt-1 text-sm text-slate-500">{hint}</p>}
      </div>
      {right && <div className="flex flex-wrap gap-2">{right}</div>}
    </div>
  );
}

export function Badge({ children, tone = "slate" }: { children: ReactNode; tone?: "slate" | "green" | "red" | "amber" | "blue" }) {
  const tones = {
    slate: "bg-slate-100 text-slate-700",
    green: "bg-white text-ink ring-1 ring-inset ring-ink",
    red: "bg-claret-tint text-claret",
    amber: "bg-amber-50 text-amber-800",
    blue: "bg-accent-soft text-accent",
  };
  return <span className={`inline-flex items-center whitespace-nowrap rounded-[2px] px-1.5 py-0.5 font-mono text-[10px] font-medium uppercase tracking-[0.08em] ${tones[tone]}`}>{children}</span>;
}

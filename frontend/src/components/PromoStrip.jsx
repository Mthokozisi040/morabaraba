"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { ArrowRight, ExternalLink, Megaphone, X } from "lucide-react";
import {
  DEFAULT_PROMOTIONS,
  isExternalHref,
  isPromoStripHidden,
  loadPromotions,
  normalizePromoHref,
  setPromoStripHidden,
} from "../lib/promotions";

function PromoCta({ href, label, className }) {
  const safeHref = normalizePromoHref(href);
  if (isExternalHref(safeHref)) {
    return (
      <a
        href={safeHref}
        target="_blank"
        rel="noopener noreferrer sponsored"
        className={className}
      >
        <span>{label}</span>
        <ExternalLink size={14} className="shrink-0" />
      </a>
    );
  }
  return (
    <Link href={safeHref} className={className}>
      <span>{label}</span>
      <ArrowRight size={14} className="shrink-0" />
    </Link>
  );
}

/**
 * Dedicated non-intrusive promotional ad section.
 * Rendered strictly on discovery/community pages — never during active matches.
 */
export default function PromoStrip({ variant = "showcase", maxItems = 3 }) {
  const [promos, setPromos] = useState(() =>
    DEFAULT_PROMOTIONS.filter((p) => p.active).slice(0, maxItems)
  );
  const [hidden, setHidden] = useState(false);

  useEffect(() => {
    Promise.resolve().then(() => {
      setHidden(isPromoStripHidden());
      const active = loadPromotions().filter((p) => p.active);
      setPromos(active.slice(0, maxItems));
    });
  }, [maxItems]);

  if (hidden || promos.length === 0) return null;

  function handleHide() {
    setPromoStripHidden(true);
    setHidden(true);
  }

  if (variant === "compact") {
    const item = promos[0];
    return (
      <aside
        aria-label="Promoted Align It highlight"
        className="rounded-2xl border border-[#e2e2da] bg-[#fafaf7] p-4 sm:p-5"
      >
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="min-w-0">
            <div className="flex items-center gap-2 text-xs text-[#5f5f59]">
              <Megaphone size={13} className="shrink-0 text-[#9e761e]" />
              <span className="font-semibold text-[#9e761e]">Promoted</span>
              <span aria-hidden="true" className="text-[#c5c5bc]">·</span>
              <span>{item.placement || "Align It"}</span>
              <span aria-hidden="true" className="text-[#c5c5bc]">·</span>
              <span>Ad-free while playing</span>
            </div>
            <p className="mt-1 font-[family-name:var(--font-plus-jakarta)] text-sm font-bold text-[#151515] sm:text-base">
              {item.title}
            </p>
            <p className="mt-0.5 text-xs leading-5 text-[#5f5f59]">
              {item.summary}
            </p>
          </div>
          <div className="flex shrink-0 items-center gap-2">
            <PromoCta
              href={item.ctaHref}
              label={item.ctaLabel || "Learn more"}
              className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-lg bg-[#244634] px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-[#1b3628]"
            />
            <button
              type="button"
              onClick={handleHide}
              aria-label="Hide promotional section"
              title="Hide for this session"
              className="rounded-lg border border-[#e2e2da] bg-white p-2 text-[#5f5f59] transition-colors hover:text-[#151515]"
            >
              <X size={14} />
            </button>
          </div>
        </div>
      </aside>
    );
  }

  return (
    <section
      aria-label="Promotions and ad showcase"
      className="animate-enter animate-enter-delay-3 rounded-2xl border border-[#e2e2da] bg-[#fafaf7] p-5 sm:p-6"
    >
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#e5e5dc] pb-4">
        <div className="min-w-0">
          <div className="flex items-center gap-2 text-xs text-[#5f5f59]">
            <Megaphone size={14} className="shrink-0 text-[#9e761e]" />
            <span className="font-semibold text-[#9e761e]">Promotions</span>
            <span aria-hidden="true" className="text-[#c5c5bc]">·</span>
            <span>Dedicated ad space — never shown during active matches</span>
          </div>
          <h2 className="mt-1 font-[family-name:var(--font-plus-jakarta)] text-base font-bold text-[#151515] sm:text-lg">
            Featured highlights & game promos
          </h2>
        </div>

        <div className="flex items-center gap-2">
          <Link
            href="/promotions"
            className="whitespace-nowrap rounded-lg border border-[#d6d6cd] bg-white px-3 py-1.5 text-xs font-semibold text-[#151515] transition-colors hover:border-[#c9a24b]"
          >
            Manage ads
          </Link>
          <button
            type="button"
            onClick={handleHide}
            aria-label="Hide promotions for this session"
            title="Hide for this session"
            className="rounded-lg border border-[#e2e2da] bg-white p-1.5 text-[#5f5f59] transition-colors hover:text-[#151515]"
          >
            <X size={14} />
          </button>
        </div>
      </div>

      <div className="mt-4 grid gap-4 md:grid-cols-2 lg:grid-cols-3">
        {promos.map((item) => {
          const isForest = item.tone === "forest";
          const isGold = item.tone === "gold";
          const cardSurface = isForest
            ? "border-[#244634]/20 bg-[#244634] text-white"
            : isGold
            ? "border-[#c9a24b]/45 bg-[#fff8e6] text-[#151515]"
            : "border-[#e2e2da] bg-white text-[#151515]";
          const metaColor = isForest
            ? "text-[#e9c878]"
            : isGold
            ? "text-[#7a580e]"
            : "text-[#9e761e]";
          const summaryColor = isForest
            ? "text-white/80"
            : "text-[#5f5f59]";
          const ctaClass = isForest
            ? "inline-flex items-center gap-1.5 whitespace-nowrap rounded-lg bg-[#e9c878] px-3.5 py-2 text-xs font-bold text-[#151515] transition-colors hover:bg-[#f2d68d]"
            : "inline-flex items-center gap-1.5 whitespace-nowrap rounded-lg bg-[#244634] px-3.5 py-2 text-xs font-semibold text-white transition-colors hover:bg-[#1b3628]";

          return (
            <article
              key={item.id}
              className={`card-interactive flex flex-col justify-between rounded-xl border p-5 ${cardSurface}`}
            >
              <div>
                <p className={`text-xs font-semibold ${metaColor}`}>
                  Promoted
                  <span aria-hidden="true" className="mx-1.5 opacity-60">·</span>
                  {item.placement || "Spotlight"}
                </p>
                <h3 className="mt-1.5 font-[family-name:var(--font-plus-jakarta)] text-base font-bold leading-snug">
                  {item.title}
                </h3>
                <p className={`mt-1.5 text-xs leading-5 ${summaryColor}`}>
                  {item.summary}
                </p>
              </div>
              <div className="mt-4">
                <PromoCta
                  href={item.ctaHref}
                  label={item.ctaLabel || "Explore"}
                  className={ctaClass}
                />
              </div>
            </article>
          );
        })}
      </div>
    </section>
  );
}

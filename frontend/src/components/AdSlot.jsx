"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { AD_PLACEMENTS, getEffectiveAdState } from "../lib/adsConfig";
import { useAdContext } from "./AdProvider";

/**
 * Reusable, responsive, zero-CLS advertising component for Align It.
 *
 * - Reserves exact minimum height before/during load to prevent layout shifts.
 * - Lazy-loads AdSense units via IntersectionObserver.
 * - Pushes to `adsbygoogle` at most once per mount (no artificial impressions).
 * - Respects visitor consent and central admin toggles.
 * - Falls back cleanly to a subtle house promo when AdSense is unconfigured.
 */
export default function AdSlot({ placement, className = "" }) {
  const { consent, scriptReady, overridesVersion } = useAdContext();
  const containerRef = useRef(null);
  const pushedRef = useRef(false);
  const [inView, setInView] = useState(false);
  const [adStatus, setAdStatus] = useState("idle"); // "idle" | "ready" | "unfilled"
  const [config, setConfig] = useState(() => ({
    canRenderSlot: Boolean(AD_PLACEMENTS[placement]),
    clientId: "",
    slotId: "",
    isAdSenseConfigured: false,
    testMode: false,
    placement: AD_PLACEMENTS[placement] || null,
  }));

  // Sync live with central env + admin override switches
  useEffect(() => {
    Promise.resolve().then(() => {
      setConfig(getEffectiveAdState(placement));
    });
  }, [placement, overridesVersion]);

  // Lazy-load unit when approaching viewport
  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;
    if (typeof IntersectionObserver === "undefined") {
      Promise.resolve().then(() => setInView(true));
      return;
    }

    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((entry) => entry.isIntersecting)) {
          setInView(true);
          observer.disconnect();
        }
      },
      { rootMargin: "220px 0px" }
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, [config.canRenderSlot]);

  const shouldUseLiveAdSense =
    config.canRenderSlot &&
    config.isAdSenseConfigured &&
    Boolean(config.slotId) &&
    consent === "accepted" &&
    scriptReady &&
    inView;

  // Push once to Google AdSense queue when unit enters viewport and script is loaded
  useEffect(() => {
    if (!shouldUseLiveAdSense || pushedRef.current) return;
    pushedRef.current = true;
    try {
      (window.adsbygoogle = window.adsbygoogle || []).push({});
      Promise.resolve().then(() => setAdStatus("ready"));
    } catch {
      Promise.resolve().then(() => setAdStatus("unfilled"));
    }
  }, [shouldUseLiveAdSense]);

  // Disabled globally or per-placement, or visitor declined ad cookies
  if (!config.placement || !config.canRenderSlot || consent === "essential") {
    return null;
  }

  const { minHeightClass, maxWidthClass, adFormat, fallback, label } = config.placement;
  const isCompact = placement === "results";
  const isRectangle = placement === "gameplaySidebar";
  const showLiveIns = shouldUseLiveAdSense && adStatus !== "unfilled";

  return (
    <aside
      ref={containerRef}
      aria-label={`Advertisement — ${label}`}
      data-ad-placement={placement}
      className={`mx-auto w-full ${maxWidthClass} ${className}`}
    >
      <div className="mb-1 flex items-center justify-between px-0.5 text-[10px] font-medium text-[#75756d]">
        <span>
          {showLiveIns ? "Advertisement" : "Promoted · Align It"}
        </span>
        {!isCompact && (
          <Link href="/promotions" className="hover:text-[#244634] hover:underline">
            Ad preferences
          </Link>
        )}
      </div>

      <div
        className={`relative w-full overflow-hidden rounded-xl border border-[#e2e2da] bg-[#fafaf7] ${minHeightClass}`}
      >
        {showLiveIns ? (
          <ins
            className="adsbygoogle block w-full"
            style={{ display: "block" }}
            data-ad-client={config.clientId}
            data-ad-slot={config.slotId}
            data-ad-format={adFormat === "rectangle" ? "rectangle" : adFormat}
            data-full-width-responsive={adFormat === "rectangle" ? "false" : "true"}
            data-adtest={config.testMode ? "on" : undefined}
          />
        ) : !inView ? (
          <div
            aria-hidden="true"
            className={`skeleton-shimmer w-full ${minHeightClass}`}
          />
        ) : (
          <FallbackHouseUnit
            fallback={fallback}
            compact={isCompact}
            rectangle={isRectangle}
            minHeightClass={minHeightClass}
          />
        )}
      </div>
    </aside>
  );
}

function FallbackHouseUnit({ fallback, compact, rectangle, minHeightClass }) {
  if (!fallback) return null;

  if (rectangle) {
    return (
      <div
        className={`flex flex-col justify-between p-5 ${minHeightClass}`}
      >
        <div>
          <p className="text-[11px] font-semibold text-[#9e761e]">
            {fallback.eyebrow}
          </p>
          <h3 className="mt-1.5 font-[family-name:var(--font-plus-jakarta)] text-base font-bold leading-snug text-[#151515]">
            {fallback.title}
          </h3>
          <p className="mt-2 text-xs leading-5 text-[#5f5f59]">
            {fallback.body}
          </p>
        </div>
        <div className="mt-5">
          <Link
            href={fallback.ctaHref}
            className="inline-flex w-full items-center justify-center gap-1.5 rounded-lg border border-[#d6d6cd] bg-white px-4 py-2 text-xs font-semibold text-[#151515] transition-colors hover:border-[#c9a24b] hover:text-[#244634]"
          >
            {fallback.ctaLabel}
            <ArrowRight size={13} />
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div
      className={`flex flex-col justify-between gap-2.5 sm:flex-row sm:items-center ${
        compact ? "px-3.5 py-2.5" : "px-4 py-3.5 sm:px-5"
      } ${minHeightClass}`}
    >
      <div className="min-w-0">
        {!compact && (
          <p className="text-[11px] font-semibold text-[#9e761e]">
            {fallback.eyebrow}
          </p>
        )}
        <p
          className={`truncate font-[family-name:var(--font-plus-jakarta)] font-bold text-[#151515] ${
            compact ? "text-xs" : "text-sm sm:text-base"
          }`}
        >
          {fallback.title}
        </p>
        <p className={`text-[#5f5f59] ${compact ? "text-[11px] leading-4" : "mt-0.5 text-xs leading-5"}`}>
          {fallback.body}
        </p>
      </div>
      <Link
        href={fallback.ctaHref}
        className={`inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-lg border border-[#d6d6cd] bg-white font-semibold text-[#151515] transition-colors hover:border-[#c9a24b] hover:text-[#244634] ${
          compact ? "px-3 py-1.5 text-[11px]" : "px-3.5 py-2 text-xs"
        }`}
      >
        {fallback.ctaLabel}
        <ArrowRight size={13} />
      </Link>
    </div>
  );
}

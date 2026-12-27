"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  ArrowRight,
  Check,
  Copy,
  ExternalLink,
  Eye,
  EyeOff,
  Megaphone,
  Plus,
  RotateCcw,
  ShieldCheck,
  Trash2,
} from "lucide-react";
import AlignItShell from "../../components/AlignItShell";
import {
  AD_FORMATS,
  DEFAULT_PROMOTIONS,
  isExternalHref,
  loadPromotions,
  normalizePromoHref,
  resetPromotions,
  savePromotions,
  setPromoStripHidden,
} from "../../lib/promotions";

const EMPTY_FORM = {
  title: "",
  summary: "",
  ctaLabel: "Play now",
  ctaHref: "/play",
  placement: "Featured",
  format: "banner",
  tone: "forest",
  shareCopy: "",
};

export default function PromotionsPage() {
  const [promos, setPromos] = useState(DEFAULT_PROMOTIONS);
  const [form, setForm] = useState(EMPTY_FORM);
  const [showForm, setShowForm] = useState(false);
  const [copiedId, setCopiedId] = useState("");
  const [notice, setNotice] = useState("");
  const [activeFormat, setActiveFormat] = useState("banner");

  useEffect(() => {
    Promise.resolve().then(() => {
      setPromos(loadPromotions());
    });
  }, []);

  const activePromos = useMemo(
    () => promos.filter((p) => p.active),
    [promos]
  );

  const previewPromo = useMemo(
    () =>
      activePromos.find((p) => p.format === activeFormat) ||
      activePromos[0] ||
      promos[0] ||
      DEFAULT_PROMOTIONS[0],
    [activePromos, promos, activeFormat]
  );

  function showToast(msg) {
    setNotice(msg);
    setTimeout(() => {
      setNotice((curr) => (curr === msg ? "" : curr));
    }, 2800);
  }

  function handleAddPromo(e) {
    e.preventDefault();
    const title = form.title.trim();
    const summary = form.summary.trim();
    if (!title || !summary) return;

    const newItem = {
      id: `custom-${Date.now()}`,
      title,
      summary,
      ctaLabel: form.ctaLabel.trim() || "Learn more",
      ctaHref: normalizePromoHref(form.ctaHref),
      placement: form.placement.trim() || "Sponsor",
      format: form.format,
      tone: form.tone,
      active: true,
      builtIn: false,
      shareCopy:
        form.shareCopy.trim() ||
        `${title} — ${summary} Play Align It Morabaraba today.`,
    };

    const next = [newItem, ...promos];
    setPromos(next);
    savePromotions(next);
    setPromoStripHidden(false);
    setForm(EMPTY_FORM);
    setShowForm(false);
    showToast("Promotion published to the dedicated ad section.");
  }

  function handleToggleActive(id) {
    const next = promos.map((p) =>
      p.id === id ? { ...p, active: !p.active } : p
    );
    setPromos(next);
    savePromotions(next);
    setPromoStripHidden(false);
  }

  function handleDelete(id) {
    const next = promos.filter((p) => p.id !== id);
    setPromos(next);
    savePromotions(next);
    showToast("Promotion removed.");
  }

  function handleReset() {
    const restored = resetPromotions();
    setPromos(restored);
    setPromoStripHidden(false);
    showToast("Restored default Align It promotions.");
  }

  async function handleCopy(text, token, msg) {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedId(token);
      showToast(msg);
      setTimeout(() => setCopiedId(""), 1800);
    } catch {
      showToast("Clipboard unavailable — select and copy manually.");
    }
  }

  return (
    <AlignItShell title="Promotions & Ads" subtitle="Growth">
      <div className="mx-auto max-w-[1440px] space-y-6 px-4 py-5 sm:px-6 sm:py-7 lg:px-8">
        {/* Header */}
        <section className="animate-enter flex flex-col justify-between gap-4 border-b border-[#e2e2da] pb-5 md:flex-row md:items-end">
          <div className="min-w-0">
            <p className="text-xs font-semibold text-[#9e761e]">
              Dedicated promotional zone
            </p>
            <h1 className="mt-1 font-[family-name:var(--font-plus-jakarta)] text-2xl font-bold tracking-tight text-[#151515] sm:text-3xl">
              Promotions & ad placements
            </h1>
            <p className="mt-1.5 max-w-2xl text-sm text-[#5f5f59]">
              Create, preview, and share promotional campaigns for Align It. Ads live strictly in this section and on discovery pages so live games stay 100% uninterrupted.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              onClick={handleReset}
              className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-lg border border-[#d6d6cd] bg-white px-3.5 py-2 text-xs font-semibold text-[#151515] transition-colors hover:border-[#c9a24b]"
            >
              <RotateCcw size={14} />
              Reset defaults
            </button>
            <button
              type="button"
              onClick={() => setShowForm((open) => !open)}
              className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-lg bg-[#244634] px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-[#1b3628]"
            >
              <Plus size={15} />
              {showForm ? "Close creator" : "Create promo ad"}
            </button>
          </div>
        </section>

        {/* Ad-free gameplay guarantee + summary metrics */}
        <section className="animate-enter animate-enter-delay-1 grid gap-4 md:grid-cols-[minmax(0,1.6fr)_repeat(2,minmax(0,1fr))]">
          <div className="flex items-start gap-3.5 rounded-2xl border border-[#244634]/20 bg-[#edf3ef] p-5">
            <ShieldCheck size={22} className="mt-0.5 shrink-0 text-[#244634]" />
            <div>
              <h2 className="font-[family-name:var(--font-plus-jakarta)] text-sm font-bold text-[#151515]">
                Zero interruptions during active gameplay
              </h2>
              <p className="mt-1 text-xs leading-5 text-[#36493d]">
                Promotions never appear on Play Computer, live Online Match boards, or Tactical Puzzles. Visitors see them only here, on the Overview promotions strip, and in the bottom slot of Leaderboards (which can also be hidden).
              </p>
            </div>
          </div>

          <div className="rounded-2xl border border-[#e2e2da] bg-white p-5">
            <p className="text-xs font-medium text-[#5f5f59]">Active campaigns</p>
            <p className="mt-1.5 font-[family-name:var(--font-jetbrains-mono)] text-2xl font-bold tabular-nums text-[#244634]">
              {activePromos.length} / {promos.length}
            </p>
            <p className="mt-1 text-xs text-[#5f5f59]">Shown in dedicated sections</p>
          </div>

          <div className="rounded-2xl border border-[#e2e2da] bg-white p-5">
            <p className="text-xs font-medium text-[#5f5f59]">Placement zones</p>
            <p className="mt-1.5 font-[family-name:var(--font-jetbrains-mono)] text-2xl font-bold tabular-nums text-[#151515]">
              3
            </p>
            <p className="mt-1 text-xs text-[#5f5f59]">Overview · Leaderboards · Promotions</p>
          </div>
        </section>

        {notice && (
          <div className="animate-banner-pop rounded-xl border border-[#bbf7d0] bg-[#f0fdf4] px-4 py-3 text-sm font-medium text-[#166534]">
            {notice}
          </div>
        )}

        {/* New campaign builder */}
        {showForm && (
          <form
            onSubmit={handleAddPromo}
            className="animate-enter rounded-2xl border border-[#c9a24b]/60 bg-white p-5 sm:p-6"
          >
            <h2 className="font-[family-name:var(--font-plus-jakarta)] text-lg font-bold text-[#151515]">
              Create promotional ad
            </h2>
            <p className="mt-0.5 text-xs text-[#5f5f59]">
              Preview your campaign immediately in the ad section. Saved locally in your browser.
            </p>

            <div className="mt-5 grid gap-4 sm:grid-cols-2">
              <label className="block space-y-1.5 text-xs font-semibold text-[#151515]">
                Headline
                <input
                  required
                  type="text"
                  maxLength={70}
                  value={form.title}
                  onChange={(e) => setForm({ ...form, title: e.target.value })}
                  placeholder="e.g. Weekend Morabaraba Cup — Register Now"
                  className="w-full rounded-lg border border-[#d6d6cd] bg-[#fafaf7] px-3 py-2 text-sm font-normal outline-none focus:border-[#244634] focus:bg-white"
                />
              </label>

              <label className="block space-y-1.5 text-xs font-semibold text-[#151515]">
                Placement tag
                <input
                  type="text"
                  maxLength={28}
                  value={form.placement}
                  onChange={(e) => setForm({ ...form, placement: e.target.value })}
                  placeholder="Featured, Tournament, Sponsor…"
                  className="w-full rounded-lg border border-[#d6d6cd] bg-[#fafaf7] px-3 py-2 text-sm font-normal outline-none focus:border-[#244634] focus:bg-white"
                />
              </label>

              <label className="block space-y-1.5 text-xs font-semibold text-[#151515] sm:col-span-2">
                Short description
                <textarea
                  required
                  rows={2}
                  maxLength={180}
                  value={form.summary}
                  onChange={(e) => setForm({ ...form, summary: e.target.value })}
                  placeholder="Explain why players should click without clutter."
                  className="w-full rounded-lg border border-[#d6d6cd] bg-[#fafaf7] px-3 py-2 text-sm font-normal outline-none focus:border-[#244634] focus:bg-white"
                />
              </label>

              <label className="block space-y-1.5 text-xs font-semibold text-[#151515]">
                Button label
                <input
                  type="text"
                  maxLength={24}
                  value={form.ctaLabel}
                  onChange={(e) => setForm({ ...form, ctaLabel: e.target.value })}
                  placeholder="Play now"
                  className="w-full rounded-lg border border-[#d6d6cd] bg-[#fafaf7] px-3 py-2 text-sm font-normal outline-none focus:border-[#244634] focus:bg-white"
                />
              </label>

              <label className="block space-y-1.5 text-xs font-semibold text-[#151515]">
                Destination link
                <input
                  type="text"
                  value={form.ctaHref}
                  onChange={(e) => setForm({ ...form, ctaHref: e.target.value })}
                  placeholder="/play or https://example.com"
                  className="w-full rounded-lg border border-[#d6d6cd] bg-[#fafaf7] px-3 py-2 text-sm font-normal outline-none focus:border-[#244634] focus:bg-white"
                />
              </label>

              <label className="block space-y-1.5 text-xs font-semibold text-[#151515]">
                Ad format
                <select
                  value={form.format}
                  onChange={(e) => setForm({ ...form, format: e.target.value })}
                  className="w-full rounded-lg border border-[#d6d6cd] bg-[#fafaf7] px-3 py-2 text-sm font-normal outline-none focus:border-[#244634] focus:bg-white"
                >
                  {AD_FORMATS.map((f) => (
                    <option key={f.id} value={f.id}>
                      {f.label} ({f.size})
                    </option>
                  ))}
                </select>
              </label>

              <label className="block space-y-1.5 text-xs font-semibold text-[#151515]">
                Surface theme
                <select
                  value={form.tone}
                  onChange={(e) => setForm({ ...form, tone: e.target.value })}
                  className="w-full rounded-lg border border-[#d6d6cd] bg-[#fafaf7] px-3 py-2 text-sm font-normal outline-none focus:border-[#244634] focus:bg-white"
                >
                  <option value="forest">Forest green</option>
                  <option value="gold">Warm gold</option>
                  <option value="slate">Clean white</option>
                </select>
              </label>

              <label className="block space-y-1.5 text-xs font-semibold text-[#151515] sm:col-span-2">
                Shareable social ad copy (optional)
                <input
                  type="text"
                  maxLength={240}
                  value={form.shareCopy}
                  onChange={(e) => setForm({ ...form, shareCopy: e.target.value })}
                  placeholder="Optional caption ready to copy for social media posts."
                  className="w-full rounded-lg border border-[#d6d6cd] bg-[#fafaf7] px-3 py-2 text-sm font-normal outline-none focus:border-[#244634] focus:bg-white"
                />
              </label>
            </div>

            <div className="mt-5 flex flex-wrap items-center justify-end gap-2.5">
              <button
                type="button"
                onClick={() => setShowForm(false)}
                className="rounded-lg border border-[#d6d6cd] bg-white px-4 py-2 text-xs font-semibold text-[#151515] hover:bg-[#fafaf7]"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="rounded-lg bg-[#244634] px-5 py-2 text-xs font-semibold text-white hover:bg-[#1b3628]"
              >
                Publish promo
              </button>
            </div>
          </form>
        )}

        {/* Active Campaigns Grid */}
        <section className="animate-enter animate-enter-delay-2 space-y-3">
          <div className="flex items-center gap-2">
            <Megaphone size={17} className="text-[#9e761e]" />
            <h2 className="font-[family-name:var(--font-plus-jakarta)] text-lg font-bold text-[#151515]">
              Campaign catalog
            </h2>
          </div>

          <div className="grid gap-4 md:grid-cols-2">
            {promos.map((item) => {
              const safeHref = normalizePromoHref(item.ctaHref);
              const external = isExternalHref(safeHref);
              return (
                <article
                  key={item.id}
                  className={`flex flex-col justify-between rounded-2xl border p-5 transition-colors ${
                    item.active
                      ? "border-[#e2e2da] bg-white"
                      : "border-dashed border-[#d4d4ca] bg-[#fafaf7] opacity-75"
                  }`}
                >
                  <div>
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <p className="text-xs font-semibold text-[#9e761e]">
                        {item.active ? "Active" : "Paused"}
                        <span aria-hidden="true" className="mx-1.5 text-[#c5c5bc]">·</span>
                        {item.placement}
                        <span aria-hidden="true" className="mx-1.5 text-[#c5c5bc]">·</span>
                        {AD_FORMATS.find((f) => f.id === item.format)?.size || "Banner"}
                      </p>
                      <div className="flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => handleToggleActive(item.id)}
                          aria-label={item.active ? "Pause promotion" : "Activate promotion"}
                          title={item.active ? "Pause" : "Activate"}
                          className="rounded-lg border border-[#e2e2da] bg-[#fafaf7] p-1.5 text-[#5f5f59] hover:text-[#151515]"
                        >
                          {item.active ? <Eye size={14} /> : <EyeOff size={14} />}
                        </button>
                        {!item.builtIn && (
                          <button
                            type="button"
                            onClick={() => handleDelete(item.id)}
                            aria-label="Delete promotion"
                            title="Delete"
                            className="rounded-lg border border-[#e2e2da] bg-[#fafaf7] p-1.5 text-red-700 hover:bg-red-50"
                          >
                            <Trash2 size={14} />
                          </button>
                        )}
                      </div>
                    </div>

                    <h3 className="mt-2 font-[family-name:var(--font-plus-jakarta)] text-base font-bold text-[#151515]">
                      {item.title}
                    </h3>
                    <p className="mt-1 text-sm leading-relaxed text-[#5f5f59]">
                      {item.summary}
                    </p>
                  </div>

                  <div className="mt-5 flex flex-wrap items-center gap-2 border-t border-[#eeeee7] pt-4">
                    {external ? (
                      <a
                        href={safeHref}
                        target="_blank"
                        rel="noopener noreferrer sponsored"
                        className="inline-flex items-center gap-1.5 rounded-lg bg-[#244634] px-3.5 py-2 text-xs font-semibold text-white hover:bg-[#1b3628]"
                      >
                        {item.ctaLabel}
                        <ExternalLink size={13} />
                      </a>
                    ) : (
                      <Link
                        href={safeHref}
                        className="inline-flex items-center gap-1.5 rounded-lg bg-[#244634] px-3.5 py-2 text-xs font-semibold text-white hover:bg-[#1b3628]"
                      >
                        {item.ctaLabel}
                        <ArrowRight size={13} />
                      </Link>
                    )}

                    <button
                      type="button"
                      onClick={() =>
                        handleCopy(
                          item.shareCopy || `${item.title} — ${item.summary}`,
                          `copy-${item.id}`,
                          "Promo copy copied to clipboard."
                        )
                      }
                      className="inline-flex items-center gap-1.5 rounded-lg border border-[#d6d6cd] bg-white px-3 py-2 text-xs font-semibold text-[#151515] hover:bg-[#fafaf7]"
                    >
                      {copiedId === `copy-${item.id}` ? (
                        <Check size={13} className="text-[#244634]" />
                      ) : (
                        <Copy size={13} />
                      )}
                      Copy ad text
                    </button>

                    <button
                      type="button"
                      onClick={() => {
                        const origin =
                          typeof window !== "undefined" ? window.location.origin : "";
                        const fullUrl = external ? safeHref : `${origin}${safeHref}`;
                        handleCopy(fullUrl, `link-${item.id}`, "Campaign link copied.");
                      }}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-[#d6d6cd] bg-white px-3 py-2 text-xs font-semibold text-[#151515] hover:bg-[#fafaf7]"
                    >
                      {copiedId === `link-${item.id}` ? (
                        <Check size={13} className="text-[#244634]" />
                      ) : (
                        <Copy size={13} />
                      )}
                      Copy link
                    </button>
                  </div>
                </article>
              );
            })}
          </div>
        </section>

        {/* Ad Unit Live Format Preview */}
        <section className="animate-enter animate-enter-delay-3 rounded-2xl border border-[#e2e2da] bg-white p-5 sm:p-6">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#eeeee7] pb-4">
            <div>
              <h2 className="font-[family-name:var(--font-plus-jakarta)] text-base font-bold text-[#151515]">
                Ad unit preview
              </h2>
              <p className="text-xs text-[#5f5f59]">
                Inspect how promotions look in each non-intrusive slot before sharing.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-1 rounded-xl border border-[#e2e2da] bg-[#efefe8] p-1">
              {AD_FORMATS.map((fmt) => (
                <button
                  key={fmt.id}
                  type="button"
                  onClick={() => setActiveFormat(fmt.id)}
                  className={`whitespace-nowrap rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors ${
                    activeFormat === fmt.id
                      ? "bg-white text-[#151515] shadow-sm"
                      : "text-[#5f5f59] hover:text-[#151515]"
                  }`}
                >
                  {fmt.size}
                </button>
              ))}
            </div>
          </div>

          <div className="mt-5 flex justify-center rounded-xl bg-[#f4f4ee] p-5 sm:p-8">
            {activeFormat === "banner" && (
              <div className="flex w-full max-w-[728px] flex-col justify-between gap-3 rounded-xl border border-[#244634]/20 bg-[#244634] px-5 py-4 text-white sm:flex-row sm:items-center">
                <div className="min-w-0">
                  <p className="text-[11px] font-semibold text-[#e9c878]">
                    Align It · Promoted
                  </p>
                  <p className="truncate font-[family-name:var(--font-plus-jakarta)] text-base font-bold">
                    {previewPromo.title}
                  </p>
                </div>
                <Link
                  href={normalizePromoHref(previewPromo.ctaHref)}
                  className="inline-flex shrink-0 items-center gap-1.5 rounded-lg bg-[#e9c878] px-4 py-2 text-xs font-bold text-[#151515]"
                >
                  {previewPromo.ctaLabel}
                  <ArrowRight size={13} />
                </Link>
              </div>
            )}

            {activeFormat === "card" && (
              <div className="flex w-full max-w-[300px] flex-col justify-between rounded-xl border border-[#c9a24b]/50 bg-[#fff8e6] p-5 text-[#151515]">
                <div>
                  <p className="text-[11px] font-semibold text-[#9e761e]">
                    Align It · {previewPromo.placement}
                  </p>
                  <h3 className="mt-2 font-[family-name:var(--font-plus-jakarta)] text-lg font-bold leading-snug">
                    {previewPromo.title}
                  </h3>
                  <p className="mt-2 text-xs leading-5 text-[#5f5f59]">
                    {previewPromo.summary}
                  </p>
                </div>
                <Link
                  href={normalizePromoHref(previewPromo.ctaHref)}
                  className="mt-5 inline-flex w-full items-center justify-center gap-1.5 rounded-lg bg-[#244634] px-4 py-2.5 text-xs font-semibold text-white"
                >
                  {previewPromo.ctaLabel}
                  <ArrowRight size={14} />
                </Link>
              </div>
            )}

            {activeFormat === "social" && (
              <div className="w-full max-w-[560px] overflow-hidden rounded-2xl border border-[#e2e2da] bg-[#244634] text-white">
                <div className="grid items-stretch sm:grid-cols-[1.2fr_1fr]">
                  <div className="flex flex-col justify-between p-6">
                    <div>
                      <p className="text-xs font-semibold text-[#e9c878]">
                        Morabaraba. Connect. Strategize. Conquer.
                      </p>
                      <h3 className="mt-2 font-[family-name:var(--font-plus-jakarta)] text-xl font-bold leading-tight">
                        {previewPromo.title}
                      </h3>
                      <p className="mt-2 text-xs leading-5 text-white/80">
                        {previewPromo.summary}
                      </p>
                    </div>
                    <p className="mt-5 font-[family-name:var(--font-jetbrains-mono)] text-xs font-semibold text-[#e9c878]">
                      Align It Arena
                    </p>
                  </div>
                  <div className="min-h-[160px] overflow-hidden bg-[#1d3b2b]">
                    <img
                      src="/images/alignit_board_editorial.jpg"
                      alt="Align It Morabaraba board artwork"
                      referrerPolicy="no-referrer"
                      className="h-full w-full object-cover"
                    />
                  </div>
                </div>
              </div>
            )}
          </div>
        </section>
      </div>
    </AlignItShell>
  );
}

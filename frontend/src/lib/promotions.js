const STORAGE_KEY = "alignit_promotions_v1";
const DISMISS_KEY = "alignit_promo_strip_hidden_v1";

export const AD_FORMATS = [
  { id: "banner", label: "Horizontal banner", size: "728 × 90" },
  { id: "card", label: "Featured card", size: "300 × 250" },
  { id: "social", label: "Social share promo", size: "1200 × 630" },
];

export const DEFAULT_PROMOTIONS = [
  {
    id: "promo-play-ai",
    title: "Play Morabaraba Free — 6 AI Levels",
    summary:
      "Start instantly with no sign-up. Practice placement, sliding, diagonal mills, and flying endgames with live clocks and hints.",
    ctaLabel: "Play now",
    ctaHref: "/play",
    placement: "Featured",
    format: "banner",
    tone: "forest",
    active: true,
    builtIn: true,
    shareCopy:
      "Challenge six levels of AI in Morabaraba on Align It — free, instant, no account required. Connect. Strategize. Conquer.",
  },
  {
    id: "promo-online-ranked",
    title: "Enter Live Ranked Multiplayer",
    summary:
      "Queue into real-time matches, earn rating points, challenge friends directly, and climb the regional leaderboard.",
    ctaLabel: "Open lobby",
    ctaHref: "/lobby",
    placement: "Multiplayer",
    format: "card",
    tone: "gold",
    active: true,
    builtIn: true,
    shareCopy:
      "Think you can master all 20 Morabaraba mills? Test your tactics in live rated matches on Align It.",
  },
  {
    id: "promo-puzzles",
    title: "Sharpen Your Mill Tactics",
    summary:
      "Solve curated puzzles covering diagonal strikes, protected-mill captures, and three-piece flying escapes.",
    ctaLabel: "Solve puzzles",
    ctaHref: "/puzzles",
    placement: "Training",
    format: "card",
    tone: "slate",
    active: true,
    builtIn: true,
    shareCopy:
      "Train your Morabaraba vision with bite-sized tactical puzzles on Align It. Can you spot the winning mill?",
  },
  {
    id: "promo-learn",
    title: "Learn Authentic 24-Position Rules",
    summary:
      "New to Morabaraba? Walk through placement, movement, flying, and capturing rules in a quick interactive guide.",
    ctaLabel: "Read guide",
    ctaHref: "/learn",
    placement: "Guide",
    format: "social",
    tone: "forest",
    active: true,
    builtIn: true,
    shareCopy:
      "Discover Morabaraba — Southern Africa's classic strategy board game. Learn every rule in minutes on Align It.",
  },
];

export function normalizePromoHref(raw) {
  const value = String(raw || "").trim();
  if (!value) return "/play";
  if (value.startsWith("/") && !value.startsWith("//")) return value;
  try {
    const parsed = new URL(value);
    if (parsed.protocol === "https:" || parsed.protocol === "http:") {
      return parsed.toString();
    }
  } catch {
    return "/play";
  }
  return "/play";
}

export function isExternalHref(href) {
  return /^https?:\/\//i.test(String(href || ""));
}

export function loadPromotions() {
  if (typeof window === "undefined") return DEFAULT_PROMOTIONS;
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return DEFAULT_PROMOTIONS;
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed) || parsed.length === 0) return DEFAULT_PROMOTIONS;
    return parsed
      .filter((item) => item && typeof item.id === "string" && typeof item.title === "string")
      .map((item) => ({
        ...item,
        ctaHref: normalizePromoHref(item.ctaHref),
        active: item.active !== false,
      }));
  } catch {
    return DEFAULT_PROMOTIONS;
  }
}

export function savePromotions(items) {
  if (typeof window === "undefined") return items;
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(items));
  } catch {
    // Ignore storage quota errors
  }
  return items;
}

export function resetPromotions() {
  if (typeof window === "undefined") return DEFAULT_PROMOTIONS;
  try {
    window.localStorage.removeItem(STORAGE_KEY);
  } catch {
    // Ignore storage errors
  }
  return DEFAULT_PROMOTIONS;
}

export function isPromoStripHidden() {
  if (typeof window === "undefined") return false;
  try {
    return window.sessionStorage.getItem(DISMISS_KEY) === "1";
  } catch {
    return false;
  }
}

export function setPromoStripHidden(hidden) {
  if (typeof window === "undefined") return;
  try {
    if (hidden) {
      window.sessionStorage.setItem(DISMISS_KEY, "1");
    } else {
      window.sessionStorage.removeItem(DISMISS_KEY);
    }
  } catch {
    // Ignore storage errors
  }
}

/**
 * Centralized advertising & Google AdSense configuration for Align It.
 * Strictly decoupled from the Morabaraba game engine and match state.
 *
 * All publisher and slot identifiers come from environment variables
 * (see .env.example). No secrets or hardcoded publisher IDs live here.
 */

export const AD_CONSENT_KEY = "alignit_ad_consent_v1";
export const AD_OVERRIDES_KEY = "alignit_ad_overrides_v1";
export const AD_SETTINGS_EVENT = "alignit:ad-settings-changed";

const ADSENSE_CLIENT_PATTERN = /^ca-pub-\d{16}$/;
const ADSENSE_SLOT_PATTERN = /^\d{6,16}$/;

export function isValidAdSenseClientId(value) {
  return ADSENSE_CLIENT_PATTERN.test(String(value || "").trim());
}

export function isValidAdSlotId(value) {
  return ADSENSE_SLOT_PATTERN.test(String(value || "").trim());
}

function readEnvFlag(raw, fallback) {
  if (raw === undefined || raw === null || String(raw).trim() === "") {
    return fallback;
  }
  const normalized = String(raw).trim().toLowerCase();
  if (normalized === "true" || normalized === "1" || normalized === "yes") return true;
  if (normalized === "false" || normalized === "0" || normalized === "no") return false;
  return fallback;
}

/**
 * Placement registry. Each slot reserves explicit minimum height to eliminate
 * Cumulative Layout Shift (CLS) while keeping gameplay unobstructed.
 */
export const AD_PLACEMENTS = {
  home: {
    id: "home",
    label: "Homepage",
    description: "Responsive horizontal banner below the overview dashboard.",
    slotEnv: process.env.NEXT_PUBLIC_ADSENSE_SLOT_HOME || "",
    adFormat: "horizontal",
    minHeightClass: "min-h-[90px] sm:min-h-[100px]",
    maxWidthClass: "max-w-[970px]",
    fallback: {
      eyebrow: "Align It",
      title: "Play Morabaraba Free — 6 AI Levels",
      body: "Instant matches with live clocks, hints, and zero sign-up.",
      ctaLabel: "Play now",
      ctaHref: "/play",
    },
  },
  lobby: {
    id: "lobby",
    label: "Game Lobby",
    description: "Banner placed below active matches, away from Quick Play and challenge buttons.",
    slotEnv: process.env.NEXT_PUBLIC_ADSENSE_SLOT_LOBBY || "",
    adFormat: "horizontal",
    minHeightClass: "min-h-[90px] sm:min-h-[100px]",
    maxWidthClass: "max-w-[970px]",
    fallback: {
      eyebrow: "Training",
      title: "Sharpen Your Mill Tactics Before Matchmaking",
      body: "Practice diagonal strikes, protected captures, and flying endgames.",
      ctaLabel: "Try puzzles",
      ctaHref: "/puzzles",
    },
  },
  gameplaySidebar: {
    id: "gameplaySidebar",
    label: "Gameplay Sidebar",
    description: "Dedicated rectangle below move history in the side rail. Never over the board.",
    slotEnv: process.env.NEXT_PUBLIC_ADSENSE_SLOT_GAMEPLAY_SIDEBAR || "",
    adFormat: "rectangle",
    minHeightClass: "min-h-[250px]",
    maxWidthClass: "max-w-[336px]",
    fallback: {
      eyebrow: "Learn",
      title: "Master Corner Diagonals",
      body: "See why authentic Morabaraba's 20 mills change opening strategy.",
      ctaLabel: "Read rules",
      ctaHref: "/learn",
    },
  },
  results: {
    id: "results",
    label: "Game Results",
    description: "Slim post-match unit shown inside the finished-game summary below action buttons.",
    slotEnv: process.env.NEXT_PUBLIC_ADSENSE_SLOT_RESULTS || "",
    adFormat: "horizontal",
    minHeightClass: "min-h-[60px] sm:min-h-[76px]",
    maxWidthClass: "max-w-full",
    fallback: {
      eyebrow: "Explore",
      title: "Ready for rated matches?",
      body: "Climb the leaderboard in the live online lobby.",
      ctaLabel: "Open lobby",
      ctaHref: "/lobby",
    },
  },
  learn: {
    id: "learn",
    label: "Rules & Guide",
    description: "Responsive in-content unit placed cleanly between instruction sections.",
    slotEnv: process.env.NEXT_PUBLIC_ADSENSE_SLOT_LEARN || "",
    adFormat: "auto",
    minHeightClass: "min-h-[100px] sm:min-h-[112px]",
    maxWidthClass: "max-w-[970px]",
    fallback: {
      eyebrow: "Practice",
      title: "Put These Rules Into Action",
      body: "Start a timed game against Beginner to Master AI with move hints.",
      ctaLabel: "Play AI",
      ctaHref: "/play",
    },
  },
  leaderboards: {
    id: "leaderboards",
    label: "Leaderboards",
    description: "Responsive banner displayed cleanly below standings and community tabs.",
    slotEnv: process.env.NEXT_PUBLIC_ADSENSE_SLOT_LEADERBOARDS || "",
    adFormat: "horizontal",
    minHeightClass: "min-h-[90px] sm:min-h-[100px]",
    maxWidthClass: "max-w-[970px]",
    fallback: {
      eyebrow: "Compete",
      title: "Join the Live Online Lobby",
      body: "Challenge players directly or queue into Quick Play for rated games.",
      ctaLabel: "Enter lobby",
      ctaHref: "/lobby",
    },
  },
};

export function getEnvAdConfig() {
  const rawClient = String(process.env.NEXT_PUBLIC_ADSENSE_CLIENT_ID || "").trim();
  const clientId = isValidAdSenseClientId(rawClient) ? rawClient : "";
  const enabled = readEnvFlag(process.env.NEXT_PUBLIC_ADS_ENABLED, true);
  const testMode = readEnvFlag(process.env.NEXT_PUBLIC_ADS_TEST_MODE, false);

  return {
    enabled,
    clientId,
    isAdSenseConfigured: Boolean(clientId),
    testMode,
  };
}

export function loadAdConsent() {
  if (typeof window === "undefined") return "unset";
  try {
    const val = window.localStorage.getItem(AD_CONSENT_KEY);
    if (val === "accepted" || val === "essential") return val;
    return "unset";
  } catch {
    return "unset";
  }
}

export function saveAdConsent(value) {
  if (typeof window === "undefined") return value;
  const safe = value === "accepted" || value === "essential" ? value : "unset";
  try {
    if (safe === "unset") {
      window.localStorage.removeItem(AD_CONSENT_KEY);
    } else {
      window.localStorage.setItem(AD_CONSENT_KEY, safe);
    }
    window.dispatchEvent(new CustomEvent(AD_SETTINGS_EVENT));
  } catch {
    // Ignore storage quota/privacy errors
  }
  return safe;
}

/**
 * Local admin overrides for centralized testing/toggling without editing pages.
 * Env master flag remains the deployment baseline when no override is set.
 */
export function loadAdOverrides() {
  if (typeof window === "undefined") return { masterEnabled: null, placements: {} };
  try {
    const raw = window.localStorage.getItem(AD_OVERRIDES_KEY);
    if (!raw) return { masterEnabled: null, placements: {} };
    const parsed = JSON.parse(raw);
    return {
      masterEnabled:
        typeof parsed?.masterEnabled === "boolean" ? parsed.masterEnabled : null,
      placements:
        parsed?.placements && typeof parsed.placements === "object"
          ? parsed.placements
          : {},
    };
  } catch {
    return { masterEnabled: null, placements: {} };
  }
}

export function saveAdOverrides(nextOverrides) {
  if (typeof window === "undefined") return nextOverrides;
  try {
    window.localStorage.setItem(AD_OVERRIDES_KEY, JSON.stringify(nextOverrides));
    window.dispatchEvent(new CustomEvent(AD_SETTINGS_EVENT));
  } catch {
    // Ignore storage errors
  }
  return nextOverrides;
}

export function resetAdOverrides() {
  if (typeof window === "undefined") return { masterEnabled: null, placements: {} };
  try {
    window.localStorage.removeItem(AD_OVERRIDES_KEY);
    window.dispatchEvent(new CustomEvent(AD_SETTINGS_EVENT));
  } catch {
    // Ignore storage errors
  }
  return { masterEnabled: null, placements: {} };
}

export function getEffectiveAdState(placementId) {
  const env = getEnvAdConfig();
  const overrides = loadAdOverrides();
  const masterEnabled =
    typeof overrides.masterEnabled === "boolean"
      ? overrides.masterEnabled
      : env.enabled;
  const placement = AD_PLACEMENTS[placementId];
  const placementOverride = overrides.placements?.[placementId];
  const placementEnabled =
    typeof placementOverride === "boolean" ? placementOverride : true;
  const slotId = placement?.slotEnv ? String(placement.slotEnv).trim() : "";

  return {
    masterEnabled,
    placementEnabled,
    canRenderSlot: Boolean(masterEnabled && placement && placementEnabled),
    clientId: env.clientId,
    slotId: isValidAdSlotId(slotId) ? slotId : "",
    isAdSenseConfigured: env.isAdSenseConfigured,
    testMode: env.testMode,
    placement: placement || null,
  };
}

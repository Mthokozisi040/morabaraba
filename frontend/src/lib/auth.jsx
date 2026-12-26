"use client";

import {
  useRouter,
} from "next/navigation";
import React, {
  createContext,
  useCallback,
  useContext,
  useMemo,
  useState,
  useSyncExternalStore,
} from "react";

import {
  ClerkProvider as RealClerkProvider,
  SignInButton as RealSignInButton,
  SignUpButton as RealSignUpButton,
  UserButton as RealUserButton,
  useAuth as useRealAuth,
  useUser as useRealUser,
} from "@clerk/nextjs";

const HAS_CLERK = Boolean(process.env.NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY);
const STORAGE_KEY = "align_it_local_session";
const listeners = new Set();

function subscribe(callback) {
  listeners.add(callback);
  if (typeof window !== "undefined") {
    window.addEventListener("storage", callback);
  }
  return () => {
    listeners.delete(callback);
    if (typeof window !== "undefined") {
      window.removeEventListener("storage", callback);
    }
  };
}

function getClientSnapshot() {
  try {
    return window.localStorage.getItem(STORAGE_KEY) || "";
  } catch {
    return "";
  }
}

function getServerSnapshot() {
  return null;
}

function notifyListeners() {
  listeners.forEach((cb) => cb());
}

const LocalAuthContext = createContext({
  isLoaded: true,
  isSignedIn: false,
  user: null,
  signIn: () => {},
  signOut: () => {},
  getToken: async () => null,
});

function buildLocalUser(id = "user_local_demo") {
  return {
    id,
    firstName: "Local",
    lastName: "Player",
    username: "local_player",
    fullName: "Local Player",
  };
}

function LocalAuthProvider({ children }) {
  const router = useRouter();
  const raw = useSyncExternalStore(
    subscribe,
    getClientSnapshot,
    getServerSnapshot
  );

  const isLoaded = raw !== null;
  const user = useMemo(() => {
    if (!raw) return null;
    try {
      return JSON.parse(raw);
    } catch {
      return null;
    }
  }, [raw]);

  const signIn = useCallback(() => {
    const nextUser = buildLocalUser("user_local_demo");
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(nextUser));
    } catch {
      // ignore storage errors
    }
    notifyListeners();
  }, []);

  const signOut = useCallback(() => {
    try {
      window.localStorage.removeItem(STORAGE_KEY);
    } catch {
      // ignore storage errors
    }
    notifyListeners();
    router.push("/");
  }, [router]);

  const getToken = useCallback(async () => {
    if (!user) return "local:user_local_demo";
    return `local:${user.id}`;
  }, [user]);

  const value = useMemo(
    () => ({
      isLoaded,
      isSignedIn: Boolean(user),
      user,
      signIn,
      signOut,
      getToken,
    }),
    [isLoaded, user, signIn, signOut, getToken]
  );

  return (
    <LocalAuthContext.Provider value={value}>
      {children}
    </LocalAuthContext.Provider>
  );
}

export function ClerkProvider({ children, ...props }) {
  if (HAS_CLERK) {
    return <RealClerkProvider {...props}>{children}</RealClerkProvider>;
  }
  return <LocalAuthProvider>{children}</LocalAuthProvider>;
}

function useLocalAuth() {
  const ctx = useContext(LocalAuthContext);
  return {
    isLoaded: ctx.isLoaded,
    isSignedIn: ctx.isSignedIn,
    userId: ctx.user?.id || null,
    getToken: ctx.getToken,
    signOut: ctx.signOut,
  };
}

function useLocalUser() {
  const ctx = useContext(LocalAuthContext);
  return {
    isLoaded: ctx.isLoaded,
    isSignedIn: ctx.isSignedIn,
    user: ctx.user,
  };
}

export const useAuth = HAS_CLERK ? useRealAuth : useLocalAuth;
export const useUser = HAS_CLERK ? useRealUser : useLocalUser;

function LocalAuthTrigger({ children }) {
  const { signIn } = useContext(LocalAuthContext);
  if (React.isValidElement(children)) {
    return React.cloneElement(children, {
      onClick: (event) => {
        if (typeof children.props.onClick === "function") {
          children.props.onClick(event);
        }
        signIn();
      },
    });
  }
  return (
    <button type="button" onClick={signIn}>
      {children}
    </button>
  );
}

export function SignInButton({ children, ...props }) {
  if (HAS_CLERK) {
    return <RealSignInButton {...props}>{children}</RealSignInButton>;
  }
  return <LocalAuthTrigger>{children}</LocalAuthTrigger>;
}

export function SignUpButton({ children, ...props }) {
  if (HAS_CLERK) {
    return <RealSignUpButton {...props}>{children}</RealSignUpButton>;
  }
  return <LocalAuthTrigger>{children}</LocalAuthTrigger>;
}

export function UserButton(props) {
  if (HAS_CLERK) {
    return <RealUserButton {...props} />;
  }
  return <LocalUserButton />;
}

function LocalUserButton() {
  const { user, signOut } = useContext(LocalAuthContext);
  const [open, setOpen] = useState(false);

  return (
    <div className="relative">
      <button
        type="button"
        onClick={() => setOpen((prev) => !prev)}
        className="flex h-9 w-9 items-center justify-center rounded-full bg-[#315c46] text-xs font-black text-white"
        aria-label="Account menu"
      >
        {(user?.firstName?.[0] || "L") + (user?.lastName?.[0] || "P")}
      </button>

      {open && (
        <div className="absolute right-0 mt-2 w-44 rounded-xl border border-[#e5e5df] bg-white p-2 shadow-lg">
          <div className="px-3 py-2 text-xs font-semibold text-[#6d6d68]">
            {user?.fullName || "Local Player"}
          </div>
          <button
            type="button"
            onClick={signOut}
            className="w-full rounded-lg px-3 py-2 text-left text-sm font-semibold text-[#151515] hover:bg-[#f5f5f0]"
          >
            Sign out
          </button>
        </div>
      )}
    </div>
  );
}

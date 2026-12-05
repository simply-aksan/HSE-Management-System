"use client";

import { usePathname, useRouter } from "next/navigation";
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useState,
  type ReactNode,
} from "react";
import {
  clearAuthToken,
  getAuthToken,
  getMeApi,
  loginApi,
  prefetchCoreHSEData,
  setAuthToken,
} from "@/lib/api";
import type { User } from "@/lib/types";

const PUBLIC_AUTH_ROUTES = [
  "/login",
  "/register",
  "/forgot-password",
  "/reset-password",
  "/verify-email",
];

export function isAuthRoute(pathname: string): boolean {
  return PUBLIC_AUTH_ROUTES.some((r) => pathname.startsWith(r));
}

interface AuthContextValue {
  user: User | null;
  loading: boolean;
  smtpConfigured: boolean;
  login: (email: string, password: string) => Promise<User>;
  logout: () => void;
  hasRole: (...roles: string[]) => boolean;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const [user, setUser] = useState<User | null>(null);
  const [smtpConfigured, setSmtpConfigured] = useState(false);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    const token = getAuthToken();
    if (!token) {
      queueMicrotask(() => {
        if (active) {
          setUser(null);
          setLoading(false);
        }
      });
      return () => {
        active = false;
      };
    }

    void getMeApi()
      .then((res) => {
        if (!active) return;
        setUser(res.user);
        setSmtpConfigured(res.smtp_configured);
        prefetchCoreHSEData();
      })
      .catch(() => {
        if (!active) return;
        clearAuthToken();
        setUser(null);
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    if (loading) return;
    const onPublic = isAuthRoute(pathname);
    if (!user && !onPublic) {
      router.replace("/login");
    } else if (user && (pathname === "/login" || pathname === "/register")) {
      router.replace("/");
    }
  }, [user, loading, pathname, router]);

  const login = useCallback(async (email: string, password: string) => {
    const res = await loginApi(email, password);
    setAuthToken(res.token);
    setUser(res.user);
    prefetchCoreHSEData();
    return res.user;
  }, []);

  const logout = useCallback(() => {
    clearAuthToken();
    setUser(null);
    router.replace("/login");
  }, [router]);

  const hasRole = useCallback(
    (...roles: string[]) => {
      if (!user) return false;
      return roles.includes(user.role);
    },
    [user]
  );

  return (
    <AuthContext.Provider
      value={{ user, loading, smtpConfigured, login, logout, hasRole }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth must be used within AuthProvider");
  return ctx;
}

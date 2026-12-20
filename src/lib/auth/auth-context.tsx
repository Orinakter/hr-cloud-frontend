"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useRouter } from "@/i18n/navigation";
import { AUTH_UNAUTHORIZED_EVENT } from "@/lib/api/client";
import { getMe, logout as apiLogout, updateLocale as apiUpdateLocale } from "@/lib/api/auth";
import { isApiError } from "@/lib/api/errors";
import { PERMISSIONS, type Permission } from "@/lib/auth/permissions";
import { queryKeys } from "@/lib/queries/keys";
import type { Locale } from "@/i18n/routing";
import type { MeData, OrganizationSummary, PublicUser } from "@/types/api";

interface AuthContextValue {
  user: PublicUser | null;
  permissions: string[];
  organization: OrganizationSummary | null;
  isLoading: boolean;
  isAuthenticated: boolean;
  isPlatformOwner: boolean;
  error: unknown;
  can: (permission: Permission) => boolean;
  refetchMe: () => Promise<unknown>;
  reloadSession: () => Promise<unknown>;
  logout: (allDevices?: boolean) => Promise<void>;
  updateLocale: (locale: Locale) => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const queryClient = useQueryClient();
  const router = useRouter();
  const [signedOut, setSignedOut] = useState(false);

  const meQuery = useQuery<MeData>({
    queryKey: queryKeys.auth.me,
    queryFn: getMe,
    enabled: !signedOut,
    retry: false,
    staleTime: 60_000,
    refetchOnWindowFocus: false,
  });

  useEffect(() => {
    function handleUnauthorized() {
      setSignedOut(true);
      queryClient.clear();
    }
    window.addEventListener(AUTH_UNAUTHORIZED_EVENT, handleUnauthorized);
    return () => window.removeEventListener(AUTH_UNAUTHORIZED_EVENT, handleUnauthorized);
  }, [queryClient]);

  const refetchMe = useCallback(async () => {
    setSignedOut(false);
    return meQuery.refetch();
  }, [meQuery]);

  const reloadSession = useCallback(async () => {
    setSignedOut(false);
    await queryClient.invalidateQueries({ queryKey: queryKeys.auth.me });
  }, [queryClient]);

  const logout = useCallback(
    async (allDevices = false) => {
      try {
        await apiLogout(allDevices);
      } catch {
        // Even if the backend call fails (e.g. session already expired), clear local state.
      }
      setSignedOut(true);
      queryClient.clear();
      router.replace("/login");
    },
    [queryClient, router],
  );

  const updateLocale = useCallback(
    async (locale: Locale) => {
      if (!meQuery.data) {
        return;
      }
      await apiUpdateLocale(locale);
      await queryClient.invalidateQueries({ queryKey: queryKeys.auth.me });
    },
    [meQuery.data, queryClient],
  );

  const value = useMemo<AuthContextValue>(() => {
    const data = signedOut ? undefined : meQuery.data;
    const user = data?.user ?? null;
    const permissions = data?.permissions ?? [];
    const isUnauthorized = isApiError(meQuery.error) && meQuery.error.status === 401;
    const effectiveError = signedOut || isUnauthorized ? null : meQuery.error;
    return {
      user,
      permissions,
      organization: data?.organization ?? null,
      isLoading: !signedOut && meQuery.isLoading,
      isAuthenticated: Boolean(user),
      isPlatformOwner:
        user?.role === "PLATFORM_OWNER" && permissions.includes(PERMISSIONS.PLATFORM_MANAGE),
      error: effectiveError,
      can: (permission: Permission) => permissions.includes(permission),
      refetchMe,
      reloadSession,
      logout,
      updateLocale,
    };
  }, [meQuery.data, meQuery.error, meQuery.isLoading, refetchMe, reloadSession, logout, signedOut, updateLocale]);

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error("useAuth must be used within AuthProvider");
  }
  return context;
}

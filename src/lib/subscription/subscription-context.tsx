"use client";

import { createContext, useContext, useMemo, type ReactNode } from "react";
import { useQuery } from "@tanstack/react-query";
import { getSubscription } from "@/lib/api/billing";
import { isApiError } from "@/lib/api/errors";
import { useAuth } from "@/lib/auth/auth-context";
import { queryKeys } from "@/lib/queries/keys";
import type { FeatureKey, SubscriptionOverview } from "@/types/api";

interface SubscriptionContextValue {
  overview: SubscriptionOverview | null;
  features: FeatureKey[];
  hasFeature: (feature: FeatureKey) => boolean;
  isLoading: boolean;
  error: unknown;
  refetch: () => Promise<unknown>;
}

const SubscriptionContext = createContext<SubscriptionContextValue | null>(null);

export function SubscriptionProvider({ children }: { children: ReactNode }) {
  const { isAuthenticated, isPlatformOwner } = useAuth();
  const enabled = isAuthenticated && !isPlatformOwner;

  const query = useQuery<SubscriptionOverview>({
    queryKey: queryKeys.subscription,
    queryFn: getSubscription,
    enabled,
    retry: false,
    staleTime: 60_000,
    refetchOnWindowFocus: false,
  });

  const value = useMemo<SubscriptionContextValue>(() => {
    const overview = query.data ?? null;
    const features = overview?.features ?? [];
    const unauthorized = isApiError(query.error) && (query.error.status === 401 || query.error.status === 403);
    return {
      overview,
      features,
      hasFeature: (feature: FeatureKey) => features.includes(feature),
      isLoading: enabled && query.isLoading,
      error: unauthorized ? null : query.error,
      refetch: query.refetch,
    };
  }, [enabled, query.data, query.error, query.isLoading, query.refetch]);

  return <SubscriptionContext.Provider value={value}>{children}</SubscriptionContext.Provider>;
}

export function useSubscription(): SubscriptionContextValue {
  const context = useContext(SubscriptionContext);
  if (!context) {
    throw new Error("useSubscription must be used within SubscriptionProvider");
  }
  return context;
}

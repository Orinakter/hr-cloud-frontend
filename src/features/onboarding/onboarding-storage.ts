const STORAGE_PREFIX = "hrcloud:onboarding:v1:";
const listeners = new Set<() => void>();

interface StoredOnboardingState {
  completed: boolean;
  completedAt: string;
}

function notifyListeners(): void {
  for (const listener of listeners) {
    listener();
  }
}

/** Subscribes to completion changes in this tab and across tabs (storage events). */
export function subscribeOnboardingCompleted(listener: () => void): () => void {
  listeners.add(listener);
  if (typeof window !== "undefined") {
    window.addEventListener("storage", listener);
  }
  return () => {
    listeners.delete(listener);
    if (typeof window !== "undefined") {
      window.removeEventListener("storage", listener);
    }
  };
}

function getStorage(): Storage | null {
  if (typeof window === "undefined") {
    return null;
  }
  try {
    return window.localStorage;
  } catch {
    return null;
  }
}

function storageKey(organizationId: string): string {
  return `${STORAGE_PREFIX}${organizationId}`;
}

/**
 * Reads the device-local completion marker for an organization. The backend has
 * no onboarding-completion endpoint, so this only remembers that this browser
 * finished the wizard; real organization/settings/subscription data always
 * comes from the API.
 */
export function readOnboardingCompleted(organizationId: string): boolean {
  const storage = getStorage();
  if (!storage) {
    return false;
  }
  try {
    const raw = storage.getItem(storageKey(organizationId));
    if (!raw) {
      return false;
    }
    const parsed: unknown = JSON.parse(raw);
    if (!parsed || typeof parsed !== "object") {
      return false;
    }
    const candidate = parsed as Partial<StoredOnboardingState>;
    return candidate.completed === true && typeof candidate.completedAt === "string";
  } catch {
    return false;
  }
}

export function markOnboardingCompleted(organizationId: string): void {
  const storage = getStorage();
  if (!storage) {
    return;
  }
  const payload: StoredOnboardingState = {
    completed: true,
    completedAt: new Date().toISOString(),
  };
  try {
    storage.setItem(storageKey(organizationId), JSON.stringify(payload));
    notifyListeners();
  } catch {
    // Storage can be unavailable (private mode/quota); completion is not critical.
  }
}

export function clearOnboardingCompleted(organizationId: string): void {
  const storage = getStorage();
  if (!storage) {
    return;
  }
  try {
    storage.removeItem(storageKey(organizationId));
    notifyListeners();
  } catch {
    // Ignore storage access failures.
  }
}

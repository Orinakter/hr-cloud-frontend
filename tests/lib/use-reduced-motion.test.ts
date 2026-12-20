import { afterEach, describe, expect, it, vi } from "vitest";
import { act, renderHook } from "@testing-library/react";
import { useReducedMotion } from "@/lib/hooks/use-reduced-motion";

const originalMatchMedia = window.matchMedia;

afterEach(() => {
  Object.defineProperty(window, "matchMedia", {
    writable: true,
    value: originalMatchMedia,
  });
});

describe("useReducedMotion", () => {
  it("tracks the reduced-motion media query and cleans up its listener", () => {
    let listener: ((event: MediaQueryListEvent) => void) | null = null;
    const media = {
      matches: true,
      media: "(prefers-reduced-motion: reduce)",
      onchange: null,
      addEventListener: vi.fn(
        (_type: string, callback: (event: MediaQueryListEvent) => void) => {
          listener = callback;
        },
      ),
      removeEventListener: vi.fn(),
      addListener: vi.fn(),
      removeListener: vi.fn(),
      dispatchEvent: vi.fn(),
    };
    Object.defineProperty(window, "matchMedia", {
      writable: true,
      value: vi.fn().mockReturnValue(media),
    });

    const { result, unmount } = renderHook(() => useReducedMotion());

    expect(result.current).toBe(true);

    media.matches = false;
    act(() => {
      listener?.({ matches: false } as MediaQueryListEvent);
    });
    expect(result.current).toBe(false);

    unmount();
    expect(media.removeEventListener).toHaveBeenCalledTimes(1);
  });
});

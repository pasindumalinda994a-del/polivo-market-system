import { act, renderHook } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import { formatClockTime, useClock } from "./use-clock";

afterEach(() => {
  vi.useRealTimers();
});

describe("formatClockTime", () => {
  it("formats 24-hour HH:mm with zero padding", () => {
    expect(formatClockTime(new Date(2026, 11, 6, 9, 5, 30))).toBe("09:05");
    expect(formatClockTime(new Date(2026, 11, 6, 14, 5))).toBe("14:05");
    expect(formatClockTime(new Date(2026, 11, 6, 0, 0))).toBe("00:00");
  });
});

describe("useClock", () => {
  it("advances at the start of the next minute", () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date(2026, 11, 6, 14, 5, 50));
    const { result, unmount } = renderHook(() => useClock());
    expect(formatClockTime(result.current)).toBe("14:05");

    act(() => {
      vi.advanceTimersByTime(9_000);
    });
    expect(formatClockTime(result.current)).toBe("14:05");

    act(() => {
      vi.advanceTimersByTime(1_000);
    });
    expect(formatClockTime(result.current)).toBe("14:06");

    act(() => {
      vi.advanceTimersByTime(60_000);
    });
    expect(formatClockTime(result.current)).toBe("14:07");
    unmount();
    expect(vi.getTimerCount()).toBe(0);
  });
});

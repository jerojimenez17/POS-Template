import { describe, expect, it } from "vitest";
import { formatCaeVencimiento } from "@/lib/utils/cae-date";

describe("formatCaeVencimiento", () => {
  it("formats ARCA YYYYMMDD values as Argentine day/month/year", () => {
    expect(formatCaeVencimiento("20261212")).toBe("12/12/2026");
  });

  it("formats ISO dates without timezone shifts", () => {
    expect(formatCaeVencimiento("2026-12-12T03:00:00.000Z")).toBe("12/12/2026");
  });

  it("keeps already formatted or empty values safe", () => {
    expect(formatCaeVencimiento("12/12/2026")).toBe("12/12/2026");
    expect(formatCaeVencimiento("")).toBe("");
    expect(formatCaeVencimiento(null)).toBe("");
  });
});

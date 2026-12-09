import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { FiscalHealthBadge } from "@/components/Superadmin/fiscal-health-badge";

describe("FiscalHealthBadge", () => {
  it.each([
    ["OK", "OK"],
    ["ATENCION", "Atención"],
    ["CRITICO", "Crítico"],
    ["SIN_DATOS", "Sin datos"],
  ] as const)("renders the %s state", (state, label) => {
    render(<FiscalHealthBadge state={state} />);
    expect(screen.getByText(label)).toBeInTheDocument();
  });
});

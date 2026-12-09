import React from "react";
import { render, screen } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { ApplicationNavigation } from "@/components/ui/ApplicationNavigation";

const { mockUsePathname, mockUseSession } = vi.hoisted(() => ({
  mockUsePathname: vi.fn(),
  mockUseSession: vi.fn(),
}));

vi.mock("next/navigation", () => ({
  usePathname: mockUsePathname,
}));

vi.mock("next-auth/react", () => ({
  useSession: mockUseSession,
}));

describe("ApplicationNavigation", () => {
  beforeEach(() => {
    mockUsePathname.mockReturnValue("/stock/productDashboard/products-ranking");
    mockUseSession.mockReturnValue({
      data: { user: { role: "USER", businessSlug: "demo" } },
    });
  });

  it("shows the sidebar for a section and marks its parent as current", () => {
    render(
      <ApplicationNavigation>
        <p>Contenido</p>
      </ApplicationNavigation>
    );

    expect(screen.getByRole("navigation", { name: "Navegación principal" })).toBeTruthy();
    expect(screen.getByRole("link", { name: "Stock" }).getAttribute("aria-current")).toBe("page");
    expect(screen.getByText("Contenido")).toBeTruthy();
    expect(screen.queryByRole("link", { name: "Usuarios" })).toBeNull();
  });

  it("does not render a sidebar on the home menu", () => {
    mockUsePathname.mockReturnValue("/");

    render(
      <ApplicationNavigation>
        <p>Inicio</p>
      </ApplicationNavigation>
    );

    expect(screen.queryByRole("navigation", { name: "Navegación principal" })).toBeNull();
    expect(screen.getByText("Inicio")).toBeTruthy();
  });
});

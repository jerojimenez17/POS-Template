import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { Plan } from "@prisma/client";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { FeaturesForm } from "@/app/superadmin/businesses/[id]/features/FeaturesForm";
import { updateBusinessFeaturesAction } from "@/actions/superadmin";

const { refresh, toastSuccess, toastError } = vi.hoisted(() => ({
  refresh: vi.fn(),
  toastSuccess: vi.fn(),
  toastError: vi.fn(),
}));

vi.mock("@/actions/superadmin", () => ({
  updateBusinessFeaturesAction: vi.fn(),
}));

vi.mock("next/navigation", () => ({
  useRouter: () => ({ refresh }),
}));

vi.mock("sonner", () => ({
  toast: { success: toastSuccess, error: toastError },
}));

const features = {
  businessId: "business-a",
  plan: Plan.BASIC,
  hasAfipBilling: false,
  hasPublicCatalog: false,
  hasClientLedger: false,
  hasMultiCashbox: false,
  hasSupplierFilter: false,
  hasBudget: false,
  hasNegativeStock: false,
  maxUsers: 1,
  maxProducts: 100,
  // Extra field lets this test compile against the pre-feature props too.
  hasBranches: true,
} as Parameters<typeof FeaturesForm>[0]["initialFeatures"] & { hasBranches: boolean };

describe("Super Admin branch feature form", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(updateBusinessFeaturesAction).mockResolvedValue({ success: true });
  });

  it.each([0, 1, 2])("preserves hasBranches when applying preset %i", async (presetIndex) => {
    render(<FeaturesForm businessId="business-a" businessName="A" initialFeatures={features} />);

    const presetButtons = screen
      .getAllByRole("button")
      .filter((button) => /Preset/.test(button.textContent ?? ""));
    fireEvent.click(presetButtons[presetIndex]);
    fireEvent.click(screen.getByRole("button", { name: "Guardar Configuración" }));

    await waitFor(() => expect(updateBusinessFeaturesAction).toHaveBeenCalled());
    expect(updateBusinessFeaturesAction).toHaveBeenCalledWith(
      expect.objectContaining({ businessId: "business-a", hasBranches: true }),
    );
  });

  it("renders the branch flag as an independent, initially-off control", () => {
    const disabledFeatures = { ...features, hasBranches: false };
    render(
      <FeaturesForm
        businessId="business-a"
        businessName="A"
        initialFeatures={disabledFeatures}
      />,
    );

    expect(screen.getByRole("switch", { name: /sucursales/i })).toHaveAttribute("data-state", "unchecked");
  });
});

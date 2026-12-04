import { beforeEach, describe, expect, it, vi } from "vitest";
import { closeSession, openSession } from "@/actions/cashbox";

vi.mock("@/lib/api/client", () => ({
  apiFetch: vi.fn(),
  apiErrorMessage: vi.fn((error: unknown, fallback: string) =>
    error instanceof Error ? error.message : fallback,
  ),
  ApiRequestError: class ApiRequestError extends Error {
    status: number;
    code: string;

    constructor(status = 500, code = "API_ERROR", message = "API error") {
      super(message);
      this.status = status;
      this.code = code;
    }
  },
}));

vi.mock("../../../auth", () => ({
  auth: vi.fn().mockResolvedValue({
    user: { id: "user-1", businessId: "business-123", cashboxId: "cashbox-1" },
  }),
}));

vi.mock("next/cache", () => ({
  revalidatePath: vi.fn(),
  revalidateTag: vi.fn(),
}));

vi.mock("@/lib/auth-gates", () => ({
  assertWritePermission: vi.fn().mockResolvedValue({ success: true }),
}));

const apiSession = {
  id: "session-1",
  cashbox_id: "cashbox-1",
  user_id: "user-1",
  business_id: "business-123",
  status: "OPEN",
  start_time: "2026-12-01T10:00:00Z",
  end_time: null,
  initial_balance: "1000.00",
  final_balance: null,
  z_report: null,
};

describe("Cashbox Sessions Server Actions", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  describe("openSession", () => {
    it("opens a session through the API", async () => {
      const { apiFetch } = await import("@/lib/api/client");
      (apiFetch as ReturnType<typeof vi.fn>).mockResolvedValue(apiSession);

      const result = await openSession(1000);

      expect(result.success).toBe(true);
      expect((result as { session?: { id: string } }).session?.id).toBe(
        "session-1",
      );
      expect(apiFetch).toHaveBeenCalledWith("/cash-sessions", {
        method: "POST",
        json: { initial_balance: 1000 },
      });
    });

    it("returns the API error when a session already exists", async () => {
      const { apiFetch, ApiRequestError } = await import("@/lib/api/client");
      (apiFetch as ReturnType<typeof vi.fn>).mockRejectedValue(
        new (ApiRequestError as new (
          status: number,
          code: string,
          message: string,
        ) => Error)(409, "CONFLICT", "Ya existe una sesión abierta."),
      );

      const result = await openSession(1000);

      expect((result as { error?: string }).error).toBe(
        "Ya existe una sesión abierta.",
      );
    });
  });

  describe("closeSession", () => {
    it("closes the active session and maps the API Z-Report", async () => {
      const { apiFetch } = await import("@/lib/api/client");
      (apiFetch as ReturnType<typeof vi.fn>)
        .mockResolvedValueOnce(apiSession)
        .mockResolvedValueOnce([
          {
            id: "cashbox-1",
            name: "Caja A",
            total: "1000.00",
            updated_at: "2026-12-01T10:00:00Z",
          },
        ])
        .mockResolvedValueOnce({
          session_id: "session-1",
          total_sales: "800.00",
          total_discounts: "0.00",
          total_returns: "0.00",
          net_total: "800.00",
          order_count: 2,
          return_count: 0,
          payment_methods: { Efectivo: "500.00", Tarjeta: "300.00" },
          expected_final_balance: "1500.00",
          declared_final_balance: "1800.00",
          difference: "300.00",
        });

      const result = await closeSession(1800);

      expect(result.success).toBe(true);
      expect((result as { zReport?: { totalSales: number } }).zReport?.totalSales).toBe(
        800,
      );
      expect((result as { session?: { status: string } }).session?.status).toBe(
        "CLOSED",
      );
      expect(apiFetch).toHaveBeenCalledWith("/cash-sessions/session-1/close", {
        method: "POST",
        json: { final_balance: 1800 },
      });
    });

    it("returns an error when there is no active session", async () => {
      const { apiFetch, ApiRequestError } = await import("@/lib/api/client");
      (apiFetch as ReturnType<typeof vi.fn>).mockRejectedValue(
        new (ApiRequestError as new (
          status: number,
          code: string,
          message: string,
        ) => Error)(404, "NOT_FOUND", "No hay sesión"),
      );

      const result = await closeSession(1000);

      expect((result as { error?: string }).error).toBe(
        "No hay ninguna sesión abierta.",
      );
      expect(apiFetch).toHaveBeenCalledTimes(1);
    });
  });
});

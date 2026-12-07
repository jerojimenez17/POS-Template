import { describe, expect, it } from "vitest";
import { validateBranchStockAllocations } from "@/lib/branch-stock";

describe("branch stock initial allocation", () => {
  const branches = ["branch-a", "branch-b"];

  it("accepts one explicit quantity per active branch when the total matches", () => {
    expect(validateBranchStockAllocations(10, branches, [
      { branchId: "branch-a", quantity: 6 },
      { branchId: "branch-b", quantity: 4 },
    ])).toEqual({
      success: true,
      allocations: [
        { branchId: "branch-a", quantity: 6 },
        { branchId: "branch-b", quantity: 4 },
      ],
      total: 10,
    });
  });

  it("rejects duplicated, missing, foreign, negative, and non-finite quantities", () => {
    expect(validateBranchStockAllocations(10, branches, [
      { branchId: "branch-a", quantity: 4 },
      { branchId: "branch-a", quantity: 6 },
    ]).success).toBe(false);
    expect(validateBranchStockAllocations(10, branches, [
      { branchId: "branch-a", quantity: 10 },
    ]).success).toBe(false);
    expect(validateBranchStockAllocations(10, branches, [
      { branchId: "branch-a", quantity: 5 },
      { branchId: "foreign", quantity: 5 },
    ]).success).toBe(false);
    expect(validateBranchStockAllocations(10, branches, [
      { branchId: "branch-a", quantity: -1 },
      { branchId: "branch-b", quantity: 11 },
    ]).success).toBe(false);
    expect(validateBranchStockAllocations(10, branches, [
      { branchId: "branch-a", quantity: Number.NaN },
      { branchId: "branch-b", quantity: 10 },
    ]).success).toBe(false);
  });

  it("does not duplicate the existing total across branches", () => {
    const result = validateBranchStockAllocations(10, branches, [
      { branchId: "branch-a", quantity: 10 },
      { branchId: "branch-b", quantity: 10 },
    ]);

    expect(result.success).toBe(false);
    if (!result.success) expect(result.error).toContain("debe ser igual");
  });
});

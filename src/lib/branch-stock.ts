export interface BranchStockAllocation {
  branchId: string;
  quantity: number;
}

export type BranchStockAllocationResult =
  | { success: true; allocations: BranchStockAllocation[]; total: number }
  | { success: false; error: string };

const STOCK_TOTAL_TOLERANCE = 0.0001;

export const validateBranchStockAllocations = (
  businessTotal: number,
  activeBranchIds: string[],
  allocations: BranchStockAllocation[],
): BranchStockAllocationResult => {
  if (!Number.isFinite(businessTotal) || businessTotal < 0) {
    return { success: false, error: "El stock total del negocio no es válido." };
  }
  if (activeBranchIds.length === 0) {
    return { success: false, error: "Crea una sucursal activa antes de distribuir el stock." };
  }
  if (new Set(activeBranchIds).size !== activeBranchIds.length) {
    return { success: false, error: "La lista de sucursales contiene duplicados." };
  }
  if (allocations.some((allocation) => !allocation.branchId.trim()
    || !Number.isFinite(allocation.quantity) || allocation.quantity < 0)) {
    return { success: false, error: "Cada cantidad por sucursal debe ser un número igual o mayor a cero." };
  }

  const allocationByBranch = new Map<string, number>();
  for (const allocation of allocations) {
    if (allocationByBranch.has(allocation.branchId)) {
      return { success: false, error: "Asigna una sola cantidad a cada sucursal." };
    }
    allocationByBranch.set(allocation.branchId, allocation.quantity);
  }

  if (allocationByBranch.size !== activeBranchIds.length
    || activeBranchIds.some((branchId) => !allocationByBranch.has(branchId))
    || [...allocationByBranch.keys()].some((branchId) => !activeBranchIds.includes(branchId))) {
    return { success: false, error: "La asignación debe incluir exactamente las sucursales activas del negocio." };
  }

  const orderedAllocations = activeBranchIds.map((branchId) => ({
    branchId,
    quantity: allocationByBranch.get(branchId) ?? 0,
  }));
  const total = orderedAllocations.reduce((sum, allocation) => sum + allocation.quantity, 0);
  if (Math.abs(total - businessTotal) > STOCK_TOTAL_TOLERANCE) {
    return { success: false, error: "La suma del stock por sucursal debe ser igual al total actual del negocio." };
  }

  return { success: true, allocations: orderedAllocations, total };
};

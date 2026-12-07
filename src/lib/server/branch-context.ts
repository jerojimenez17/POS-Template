import { UserRole, type PrismaClient } from "@prisma/client";
import { db } from "@/lib/db";
import { type BranchActor, type BranchOption, type BranchScope, type BranchContextView } from "@/types/branch-context";

export const resolveBranchScope = async (actor: BranchActor): Promise<BranchScope> => {
  const featureModel = (db as unknown as {
    businessFeatures?: Pick<PrismaClient["businessFeatures"], "findUnique">;
  }).businessFeatures;
  if (!featureModel) {
    return { featureEnabled: false, scope: "legacy", branchId: null, branchName: null };
  }

  const features = await featureModel.findUnique({
    where: { businessId: actor.businessId },
    select: { hasBranches: true },
  });

  if (features?.hasBranches !== true) {
    return { featureEnabled: false, scope: "legacy", branchId: null, branchName: null };
  }

  const user = await db.user.findFirst({
    where: { id: actor.userId, businessId: actor.businessId },
    select: {
      role: true,
      branchId: true,
      branch: { select: { id: true, name: true, businessId: true, isActive: true } },
      selectedBranchId: true,
      selectedBranch: { select: { id: true, name: true, businessId: true, isActive: true } },
    },
  });
  if (!user) return { featureEnabled: true, scope: "unassigned", branchId: null, branchName: null };

  if (user.role === UserRole.USER) {
    const branch = user.branch;
    if (!user?.branchId || !branch || !branch.isActive || branch.businessId !== actor.businessId) {
      return { featureEnabled: true, scope: "unassigned", branchId: null, branchName: null };
    }
    return { featureEnabled: true, scope: "branch", branchId: branch.id, branchName: branch.name };
  }

  if (user.role === UserRole.ADMIN) {
    const branch = user?.selectedBranch;
    if (!user?.selectedBranchId || !branch || !branch.isActive || branch.businessId !== actor.businessId) {
      return { featureEnabled: true, scope: "all", branchId: null, branchName: null };
    }
    return { featureEnabled: true, scope: "branch", branchId: branch.id, branchName: branch.name };
  }

  return { featureEnabled: true, scope: "unassigned", branchId: null, branchName: null };
};

export const toBranchContextView = (
  scope: BranchScope,
  branches: BranchOption[] = [],
  role?: string,
): BranchContextView => ({
  featureEnabled: scope.featureEnabled,
  scope: scope.scope,
  selectedBranchId: scope.branchId,
  selectedBranchName: scope.branchName,
  branches,
  canSelect: scope.featureEnabled && role === UserRole.ADMIN,
});

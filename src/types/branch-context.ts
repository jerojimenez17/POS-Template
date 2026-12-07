export const ALL_BRANCHES_VALUE = "__all_branches__";

export interface BranchActor {
  userId: string;
  businessId: string;
  role: string;
}

export interface BranchOption {
  id: string;
  name: string;
}

export type BranchScope =
  | { featureEnabled: false; scope: "legacy"; branchId: null; branchName: null }
  | { featureEnabled: true; scope: "all"; branchId: null; branchName: null }
  | { featureEnabled: true; scope: "branch"; branchId: string; branchName: string }
  | { featureEnabled: true; scope: "unassigned"; branchId: null; branchName: null };

export interface BranchContextView {
  featureEnabled: boolean;
  scope: BranchScope["scope"];
  selectedBranchId: string | null;
  selectedBranchName: string | null;
  branches: BranchOption[];
  canSelect: boolean;
}

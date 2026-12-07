"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { useSession } from "next-auth/react";
import { getBranchContextAction, setActiveBranchAction } from "@/actions/branches";
import type { BranchContextView } from "@/types/branch-context";

interface BranchContextValue extends BranchContextView {
  isLoading: boolean;
  isChanging: boolean;
  refresh: () => Promise<void>;
  setActiveBranch: (branchValue: string) => Promise<{ success: boolean; error?: string }>;
}

interface BranchContextState {
  identity: string | null;
  context: BranchContextView;
  isLoading: boolean;
}

const EMPTY_CONTEXT: BranchContextView = {
  featureEnabled: false,
  scope: "legacy",
  selectedBranchId: null,
  selectedBranchName: null,
  branches: [],
  canSelect: false,
};

const DEFAULT_BRANCH_CONTEXT: BranchContextValue = {
  ...EMPTY_CONTEXT,
  isLoading: false,
  isChanging: false,
  refresh: () => Promise.resolve(),
  setActiveBranch: async () => ({ success: false, error: "El contexto de sucursales no está disponible." }),
};

const BranchContext = createContext<BranchContextValue>(DEFAULT_BRANCH_CONTEXT);

export function BranchContextProvider({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  const { data: session } = useSession();
  const [state, setState] = useState<BranchContextState>({
    identity: null,
    context: EMPTY_CONTEXT,
    isLoading: false,
  });
  const [isChanging, setIsChanging] = useState(false);
  const identity = session?.user?.id && session.user.businessId
    ? `${session.user.id}:${session.user.businessId}:${session.expires}`
    : null;
  const stateMatchesIdentity = state.identity === identity;
  const context = stateMatchesIdentity ? state.context : EMPTY_CONTEXT;
  const isLoading = identity !== null && (!stateMatchesIdentity || state.isLoading);

  const refresh = useCallback(async () => {
    if (!identity) {
      setState({ identity: null, context: EMPTY_CONTEXT, isLoading: false });
      return;
    }
    setState((current) => ({
      identity,
      context: current.identity === identity ? current.context : EMPTY_CONTEXT,
      isLoading: true,
    }));
    try {
      const nextContext = await getBranchContextAction();
      setState({ identity, context: nextContext, isLoading: false });
    } catch {
      setState({ identity, context: EMPTY_CONTEXT, isLoading: false });
    }
  }, [identity]);

  useEffect(() => {
    let active = true;
    if (!identity) return () => { active = false; };
    void getBranchContextAction()
      .then((nextContext) => {
        if (active) setState({ identity, context: nextContext, isLoading: false });
      })
      .catch(() => {
        if (active) setState({ identity, context: EMPTY_CONTEXT, isLoading: false });
      });

    return () => {
      active = false;
    };
  }, [identity]);

  const setActiveBranch = useCallback(async (branchValue: string) => {
    setIsChanging(true);
    try {
      const result = await setActiveBranchAction(branchValue);
      if (result.success) {
        setState({ identity, context: result.data, isLoading: false });
        router.refresh();
        return { success: true };
      }
      return { success: false, error: result.error };
    } catch {
      return { success: false, error: "No se pudo cambiar la sucursal activa." };
    } finally {
      setIsChanging(false);
    }
  }, [identity, router]);

  const value = useMemo<BranchContextValue>(() => ({
    ...context,
    isLoading,
    isChanging,
    refresh,
    setActiveBranch,
  }), [context, isChanging, isLoading, refresh, setActiveBranch]);

  return <BranchContext.Provider value={value}>{children}</BranchContext.Provider>;
}

export const useBranchContext = () => {
  return useContext(BranchContext);
};

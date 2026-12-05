import { createContext, useContext, useLayoutEffect } from 'react';
import type { WorkspaceExitControls, WorkspaceExitHandler } from './useWorkspaceExit.type';

export const WorkspaceExitContext = createContext<WorkspaceExitControls | null>(null);

export function useWorkspaceExitGuard(guard: WorkspaceExitHandler) {
  const register = useContext(WorkspaceExitContext)?.register;
  useLayoutEffect(() => {
    register?.(guard);
    return () => register?.(null);
  }, [guard, register]);
}

const runImmediately: WorkspaceExitHandler = action => action();

export function useWorkspaceExit() {
  return useContext(WorkspaceExitContext)?.run ?? runImmediately;
}

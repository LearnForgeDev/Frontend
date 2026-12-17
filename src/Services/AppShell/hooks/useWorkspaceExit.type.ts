export type WorkspaceExitHandler = (action: () => void) => void;

export interface WorkspaceExitControls {
  run: WorkspaceExitHandler;
  register: (guard: WorkspaceExitHandler | null) => void;
}

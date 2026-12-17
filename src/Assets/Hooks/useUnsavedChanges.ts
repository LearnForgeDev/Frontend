import { createContext, useContext, useLayoutEffect } from 'react';

export function createNavigationGuard() {
  let traversalGuard: ((retry: () => void) => void) | undefined;
  const blockers = new Set<() => void>();
  const confirm = () => !blockers.size || window.confirm('Есть несохранённые изменения. Уйти со страницы без сохранения?');
  return {
    confirm,
    registerTraversal(guard: (retry: () => void) => void) {
      traversalGuard = guard;
      return () => {
        if (traversalGuard === guard) {
          traversalGuard = undefined;
        }
      };
    },
    confirmTraversal(retry: () => void) {
      if (!confirm()) {
        return false;
      }
      if (!traversalGuard) {
        return true;
      }
      traversalGuard(retry);
      return false;
    },
    confirmAndRelease() {
      if (!confirm()) {
        return false;
      }
      blockers.forEach(remove => remove());
      return true;
    },
    register() {
      const warn = (event: BeforeUnloadEvent) => {
        event.preventDefault();
        event.returnValue = true;
      };
      const remove = () => {
        window.removeEventListener('beforeunload', warn);
        blockers.delete(remove);
      };
      blockers.add(remove);
      window.addEventListener('beforeunload', warn);
      return remove;
    },
  };
}

export const NavigationGuardContext = createContext(createNavigationGuard());

export function useUnsavedChanges(dirty: boolean) {
  const guard = useContext(NavigationGuardContext);
  useLayoutEffect(() => dirty ? guard.register() : undefined, [dirty, guard]);
}

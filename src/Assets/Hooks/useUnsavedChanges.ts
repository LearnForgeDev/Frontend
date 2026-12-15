import { createContext, useContext, useLayoutEffect } from 'react';

export function createNavigationGuard() {
  const blockers = new Set<() => void>();
  const confirm = () => !blockers.size || window.confirm('Есть несохранённые изменения. Уйти со страницы без сохранения?');
  return {
    confirm,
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

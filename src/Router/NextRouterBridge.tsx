import { useLayoutEffect, useMemo, useState, useSyncExternalStore, type ReactNode } from 'react';
import { createPath, parsePath, Router, type Navigator, type To } from 'react-router-dom';
import { useRouter } from 'next/router';
import { createNavigationGuard, NavigationGuardContext } from '@/Assets/Hooks/useUnsavedChanges';

function getHistorySnapshot(): unknown {
  return window.history.state;
}

function getServerHistorySnapshot(): null {
  return null;
}

function getNavigation(history: unknown) {
  const options = history && typeof history === 'object' && 'options' in history ? history.options : null;
  return {
    state: options && typeof options === 'object' && 'learnForgeState' in options ? options.learnForgeState : null,
    index: options && typeof options === 'object' && 'learnForgeIndex' in options && typeof options.learnForgeIndex === 'number'
      ? options.learnForgeIndex : 0,
  };
}

function createHref(to: To) {
  return typeof to === 'string' ? to : createPath(to);
}

export default function NextRouterBridge({ children, initialPath }: { children: ReactNode; initialPath: string }) {
  const router = useRouter();
  const [guard] = useState(createNavigationGuard);
  const subscribe = useMemo(() => (onChange: () => void) => {
    router.events.on('routeChangeComplete', onChange);
    router.events.on('hashChangeComplete', onChange);
    window.addEventListener('popstate', onChange);
    return () => {
      router.events.off('routeChangeComplete', onChange);
      router.events.off('hashChangeComplete', onChange);
      window.removeEventListener('popstate', onChange);
    };
  }, [router.events]);
  const path = useSyncExternalStore(subscribe, () => router.asPath, () => initialPath);
  const history = useSyncExternalStore(subscribe, getHistorySnapshot, getServerHistorySnapshot);
  const { state, index } = getNavigation(history);
  useLayoutEffect(() => {
    const onPopState = (event: PopStateEvent) => {
      if (window.location.pathname + window.location.search === path.split('#')[0]) {
        return;
      }
      const delta = index - getNavigation(event.state).index;
      const destination = window.location.href;
      if (guard.confirmTraversal(() => {
        if (delta) {
          window.history.go(-delta);
        } else {
          window.location.assign(destination);
        }
      })) {
        return;
      }
      event.stopImmediatePropagation();
      if (delta) {
        window.history.go(delta);
      } else {
        window.history.replaceState(history, '', path);
      }
    };
    window.addEventListener('popstate', onPopState, true);
    return () => window.removeEventListener('popstate', onPopState, true);
  }, [guard, history, index, path]);
  const navigator = useMemo<Navigator>(() => {
    const navigate = (method: 'push' | 'replace', to: To, state: unknown) => {
      const href = createHref(to);
      if (href.split('#')[0] !== router.asPath.split('#')[0] && !guard.confirm()) {
        return;
      }
      const current = getNavigation(getHistorySnapshot()).index;
      const learnForgeIndex = method === 'push' && href !== router.asPath ? current + 1 : current;
      const navigation = { learnForgeState: state, learnForgeIndex, scroll: false, shallow: true };
      void router[method](href, undefined, navigation);
    };
    return {
      createHref,
      go: delta => window.history.go(delta),
      push: (to, state) => navigate('push', to, state),
      replace: (to, state) => navigate('replace', to, state),
    };
  }, [guard, router]);
  const key = history && typeof history === 'object' && 'key' in history && typeof history.key === 'string'
    ? history.key
    : 'default';

  return <NavigationGuardContext.Provider value={guard}>
    <Router location={{ ...parsePath(path), state, key }} navigator={navigator}>{children}</Router>
  </NavigationGuardContext.Provider>;
}

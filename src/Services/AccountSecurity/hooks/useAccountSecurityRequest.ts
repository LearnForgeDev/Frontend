import { useEffect, useRef, useState } from 'react';
import { getAccountSecurityProblem } from '../accountSecurity.errors';

export function useAccountSecurityRequest() {
  const active = useRef(true);
  const running = useRef<AbortController | null>(null);
  const [isPending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    active.current = true;
    return () => {
      active.current = false;
      running.current?.abort();
    };
  }, []);

  async function run<Result>(
    operation: (isActive: () => boolean, signal: AbortSignal) => Promise<Result>,
    onFailure?: (problem: ReturnType<typeof getAccountSecurityProblem>) => void,
  ) {
    if (!active.current || running.current) {
      return undefined;
    }
    const controller = new AbortController();
    running.current = controller;
    const isActive = () => active.current && !controller.signal.aborted;
    setPending(true);
    setError(null);
    try {
      const result = await operation(isActive, controller.signal);
      return isActive() ? result : undefined;
    } catch (error) {
      if (isActive()) {
        const problem = getAccountSecurityProblem(error);
        setError(problem.message);
        onFailure?.(problem);
      }
      return undefined;
    } finally {
      running.current = null;
      if (active.current) {
        setPending(false);
      }
    }
  }

  return { isPending, error, setError, run };
}

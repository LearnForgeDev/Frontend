import { createContext, useContext, useLayoutEffect } from 'react';
import type { PageHeader } from './useHeader.type';

export const HeaderContext = createContext<((header: PageHeader | null | undefined) => void) | null>(null);

export function useHeader(header: PageHeader | null) {
  const setHeader = useContext(HeaderContext);
  useLayoutEffect(() => {
    setHeader?.(header);
  });
  useLayoutEffect(() => () => setHeader?.(undefined), [setHeader]);
}

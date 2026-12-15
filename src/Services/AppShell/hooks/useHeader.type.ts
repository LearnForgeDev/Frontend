import type { ReactNode } from 'react';

export type PageHeader = {
  title: ReactNode;
  back?: { label: string; onClick: () => void };
  actions?: ReactNode;
  padded?: boolean;
};

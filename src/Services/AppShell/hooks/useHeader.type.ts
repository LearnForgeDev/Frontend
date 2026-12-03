import type { ReactNode } from 'react';

export type PageHeader = {
  title: string;
  back?: { label: string; onClick: () => void };
  actions?: ReactNode;
  padded?: boolean;
};

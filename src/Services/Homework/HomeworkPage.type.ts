import type { useHomework } from './hooks/useHomework';

export type CatalogueLayout = 'list' | 'cards' | 'calendar';

export interface HomeworkCatalogueProps {
  view: Pick<ReturnType<typeof useHomework>, 'schoolPublicId' | 'userPublicId' | 'homeworks' | 'status' | 'error' | 'refresh'>;
  canTeach: boolean;
}

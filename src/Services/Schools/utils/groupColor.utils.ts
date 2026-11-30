import type { GroupColor, ManagedStudentGroup } from '@/Endpoints/students/students.contract.type';

export const GROUP_COLORS = {
  blue: { label: 'Синий', value: 'var(--app-primary)' },
  sage: { label: 'Зелёный', value: 'var(--secondary)' },
  ochre: { label: 'Охра', value: 'var(--app-warning)' },
  red: { label: 'Красный', value: 'var(--app-danger)' },
  slate: { label: 'Серый', value: 'var(--app-text-muted)' },
} satisfies Record<GroupColor, { label: string; value: string }>;

export const GROUP_COLOR_KEYS = Object.keys(GROUP_COLORS) as GroupColor[];
export const WITHOUT_GROUP = 'ungrouped';

export function groupColor(group: ManagedStudentGroup): GroupColor {
  const firstByte = Number.parseInt(group.publicId.slice(0, 2), 16) || 0;
  return group.color ?? GROUP_COLOR_KEYS[firstByte % GROUP_COLOR_KEYS.length];
}

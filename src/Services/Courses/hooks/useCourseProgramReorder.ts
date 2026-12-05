import { useLayoutEffect, useRef } from 'react';
import type { CourseBlock } from '../Courses.type';

const REORDER_DURATION_MS = 210;

function getBlockElements(list: HTMLOListElement | null) {
  return Array.from(list?.querySelectorAll<HTMLLIElement>(':scope > [data-block-id]') ?? []);
}

export function useCourseProgramReorder(blocks: CourseBlock[]) {
  const listRef = useRef<HTMLOListElement>(null);
  const oldPositions = useRef<Map<string, number> | null>(null);
  const animations = useRef<Animation[]>([]);
  const focusedButton = useRef<HTMLButtonElement | null>(null);
  const capturePositions = () => {
    const activeElement = document.activeElement;
    focusedButton.current = activeElement instanceof HTMLButtonElement && listRef.current?.contains(activeElement)
      ? activeElement : null;
    oldPositions.current = new Map(
      getBlockElements(listRef.current).map(row => [row.dataset.blockId ?? '', row.getBoundingClientRect().top]),
    );
  };
  useLayoutEffect(() => {
    const positions = oldPositions.current;
    if (!positions) {
      return;
    }
    oldPositions.current = null;
    const previousFocus = focusedButton.current;
    focusedButton.current = null;
    if (previousFocus?.isConnected) {
      const target = previousFocus.disabled
        ? previousFocus.closest('li')?.querySelector<HTMLButtonElement>('[data-reorder-handle]')
        : previousFocus;
      target?.focus({ preventScroll: true });
    }
    animations.current.forEach(animation => animation.cancel());
    animations.current = [];
    if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) {
      return;
    }
    const rows = getBlockElements(listRef.current).flatMap(row => {
      const previousTop = positions.get(row.dataset.blockId ?? '');
      if (previousTop === undefined || typeof row.animate !== 'function') {
        return [];
      }
      const offset = previousTop - row.getBoundingClientRect().top;
      return offset ? [{ row, offset }] : [];
    });
    animations.current = rows.map(({ row, offset }) => row.animate(
      [{ transform: `translateY(${offset}px)` }, { transform: 'translateY(0)' }],
      { duration: REORDER_DURATION_MS, easing: 'cubic-bezier(0.2, 0.75, 0.3, 1)' },
    ));
  }, [blocks]);
  useLayoutEffect(() => () => {
    animations.current.forEach(animation => animation.cancel());
  }, []);
  return { listRef, capturePositions };
}

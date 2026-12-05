import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import { makeCourse } from '../../utils/course.fixtures';
import { toCourseDetail } from '../../utils/courseMapping';
import CourseEditorModal from './CourseEditorModal';

const read = vi.fn();
vi.mock('../../hooks/useCourses', () => ({
  useCourses: () => ({
    read,
    resources: [],
    state: { requests: {}, options: { students: [], groups: [] }, operations: {} },
    homework: { status: 'ready' },
  }),
}));

afterEach(cleanup);

it('keeps unsaved settings on Escape and closes only after confirming discard', async () => {
  const onClose = vi.fn();
  render(<CourseEditorModal schoolPublicId="school" course={toCourseDetail(makeCourse())} onClose={onClose} onSaved={vi.fn()} />);
  const title = screen.getByRole('textbox', { name: /Название курса/ });
  fireEvent.change(title, { target: { value: 'Новый заголовок' } });
  fireEvent.click(screen.getByRole('button', { name: 'закрыть' }));

  const confirmation = screen.getByRole('dialog', { name: 'Закрыть без сохранения?' });
  const continueButton = within(confirmation).getByRole('button', { name: 'Продолжить' });
  expect(document.activeElement).toBe(continueButton);
  fireEvent.keyDown(continueButton, { key: 'Escape' });

  await screen.findByRole('textbox', { name: /Название курса/ });
  expect(title).toHaveProperty('value', 'Новый заголовок');
  expect(onClose).not.toHaveBeenCalled();

  fireEvent.click(screen.getByRole('button', { name: 'Отмена' }));
  const reopened = screen.getByRole('dialog', { name: 'Закрыть без сохранения?' });
  fireEvent.click(within(reopened).getByRole('button', { name: 'Не сохранять' }));
  expect(onClose).toHaveBeenCalledOnce();
});

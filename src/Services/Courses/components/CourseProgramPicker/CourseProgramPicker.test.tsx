import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import CourseProgramPicker from './CourseProgramPicker';

afterEach(cleanup);

it('prevents Enter in resource search from submitting the course form', () => {
  render(<form><CourseProgramPicker resources={[]} disabled={false} onAdd={vi.fn()} onClose={vi.fn()} /></form>);
  const search = screen.getByRole('searchbox', { name: 'Поиск статей' });
  expect(fireEvent.keyDown(search, { key: 'Enter' })).toBe(false);
  expect(fireEvent.keyDown(search, { key: 'Escape' })).toBe(true);
});

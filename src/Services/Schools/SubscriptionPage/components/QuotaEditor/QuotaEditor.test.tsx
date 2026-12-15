import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { useState } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import type { SelectedLimits, SubscriptionPlan } from '@/Endpoints/Subscriptions/subscriptions.type';
import QuotaEditor from './QuotaEditor';

const INITIAL_LIMITS = { students: 31, moderators: 1, storageGb: 5 };
const MINIMUM = { students: 23, moderators: 0, storageGb: 1 };
const PLAN: SubscriptionPlan = {
  code: 'custom',
  name: 'Конструктор',
  currency: 'RUB',
  periodMonths: 1,
  basePrice: 0,
  students: { minimum: 1, maximum: 1000, step: 2, default: 31, pricePerStep: 2000 },
  moderators: { minimum: 0, maximum: 100, step: 1, default: 1, pricePerStep: 5000 },
  storageGb: { minimum: 0, maximum: 500, step: 1, default: 5, pricePerStep: 1000 },
  defaults: { ...INITIAL_LIMITS, storageBytes: 5_000_000_000 },
};

afterEach(cleanup);

describe('Quota editor', () => {
  it('keeps slider, keyboard, typed input and minus above the aligned usage floor', () => {
    const changed = vi.fn<(next: SelectedLimits) => void>();

    function Editor() {
      const [selection, setSelection] = useState<SelectedLimits>(INITIAL_LIMITS);
      return (
        <QuotaEditor
          plan={PLAN}
          limits={{ students: 5, moderators: 0, storageGb: 1, storageBytes: 1_000_000_000 }}
          usage={{ students: 22, moderators: 0, storageBytes: 650_000_000, reservedBytes: 90_000_000 }}
          minimum={MINIMUM}
          selection={selection}
          onChange={next => {
            changed(next);
            setSelection(next);
          }}
          disabled={false}
        />
      );
    }

    render(<Editor />);
    expect(screen.getByText('Только владелец')).toBeDefined();
    const slider = screen.getByRole('slider', { name: 'Ученики, изменить лимит' });
    const input = screen.getByRole('spinbutton', { name: 'Ученики, новый лимит' });
    const minus = screen.getByRole('button', { name: 'Уменьшить лимит: ученики' });
    fireEvent.change(slider, { target: { value: '0' } });
    expect(changed).toHaveBeenLastCalledWith({ ...INITIAL_LIMITS, students: 23 });
    expect(minus).toHaveProperty('disabled', true);
    expect(screen.getByText('Минимум 23. Занято мест: 22.')).toBeDefined();

    fireEvent.keyDown(slider, { key: 'ArrowRight' });
    expect(input).toHaveProperty('value', '25');
    fireEvent.change(input, { target: { value: '2' } });
    expect(changed).toHaveBeenLastCalledWith({ ...INITIAL_LIMITS, students: 25 });
    fireEvent.blur(input);
    expect(input).toHaveProperty('value', '23');

    fireEvent.keyDown(slider, { key: 'ArrowLeft' });
    expect(input).toHaveProperty('value', '23');
    fireEvent.keyDown(slider, { key: 'End' });
    expect(input).toHaveProperty('value', '999');
    expect(changed.mock.calls.every(([value]) => value.students >= 23)).toBe(true);
  });
});

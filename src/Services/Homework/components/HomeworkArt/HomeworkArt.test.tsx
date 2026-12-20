import { cleanup, render } from '@testing-library/react';
import { afterEach, expect, it } from 'vitest';
import { HomeworkArt } from './HomeworkArt';

afterEach(cleanup);

it.each([
  ['КВАДРАТНЫЕ УРАВНЕНИЯ', 'parabola'],
  ['Объём пирамиды', 'pyramid'],
  ['Теория вероятностей', 'dice'],
  ['Тригонометрические функции', 'wave'],
  ['Доли и проценты', 'pie'],
  ['Сечения многогранников', 'cube'],
  ['Пирамиды Египта', 'notebook'],
  ['Куба и Карибский бассейн', 'notebook'],
  ['Работа над ошибками', 'notebook'],
])('selects a decorative illustration for «%s»', (title, image) => {
  const { container } = render(<HomeworkArt title={title} />);
  const illustration = container.querySelector('img');
  expect(illustration?.getAttribute('src')).toBe(`/homework/${image}.svg`);
  expect(illustration?.alt).toBe('');
});

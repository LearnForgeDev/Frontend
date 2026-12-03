import { expect, it } from 'vitest';
import { rosterRows } from './roster.utils';
import { groupColor, WITHOUT_GROUP } from './groupColor.utils';

it('matches search and any selected group while keeping unknown membership separate', () => {
  const people = ['Алиса', 'Борис', 'Вика'].map((name, i) => ({ publicId: String(i), name, email: name + '@example.org' }));
  const groups = [{ publicId: 'aa', name: '7А', memberPublicIds: ['0'] }, { publicId: 'bb', name: '8А', memberPublicIds: ['1'] }];
  expect(rosterRows(people, groups, '', ['aa', 'bb']).map(row => row.name)).toEqual(['Алиса', 'Борис']);
  expect(rosterRows(people, groups, 'ВИ', [WITHOUT_GROUP]).map(row => row.name)).toEqual(['Вика']);
  expect(rosterRows(people, undefined, '', [WITHOUT_GROUP])).toEqual([]);
  expect(groupColor(groups[0])).toBe(groupColor({ ...groups[0], name: 'Другое название' }));
  expect(groupColor({ ...groups[0], color: 'red' })).toBe('red');
});

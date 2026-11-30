import type { ManagedStudentGroup, StudentDto } from '@/Endpoints/students/students.contract.type';
import { getStudentDisplayName, getStudentPublicId } from '../StudentsPage/Components/StudentsTable.utils';
import { WITHOUT_GROUP } from './groupColor.utils';

export function rosterRows(students: StudentDto[], groups: ManagedStudentGroup[] | undefined, search: string, filters: string[]) {
  const memberships = new Map<string, ManagedStudentGroup[]>();
  for (const group of groups ?? []) {
    for (const id of group.memberPublicIds) {
      const current = memberships.get(id) ?? [];
      current.push(group);
      memberships.set(id, current);
    }
  }
  const query = search.trim().toLocaleLowerCase('ru');
  return students.map(student => {
    const name = getStudentDisplayName(student);
    const id = getStudentPublicId(student);
    const assigned = groups && id ? memberships.get(id) ?? [] : undefined;
    return { student, id, name, assigned };
  }).filter(({ student, name, assigned }) =>
    (!query || [name, student.email].some(value => value?.toLocaleLowerCase('ru').includes(query))) &&
    (!filters.length || (assigned && (assigned.length
      ? assigned.some(group => filters.includes(group.publicId)) : filters.includes(WITHOUT_GROUP)))));
}

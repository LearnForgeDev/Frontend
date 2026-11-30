import { act, cleanup, renderHook } from '@testing-library/react';
import type { PropsWithChildren } from 'react';
import { MemoryRouter, useLocation } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { UserSchoolInfo } from '@/Endpoints/schools/schools.contract.type';
import { useGlobalContext } from '@/Storage/useGlobalContext/useGlobalContext';
import { resolveSchoolSelection } from '../schools.selection';
import { useSchoolSelection } from './useSchoolSelection';

const mocks = vi.hoisted(() => ({ schools: vi.fn() }));
vi.mock('./useMySchools', () => ({ useMySchools: mocks.schools }));
const teacher: UserSchoolInfo = { schoolPublicId: 'teacher-school', schoolName: 'Школа преподавателя', roles: ['Teacher'] };
const student: UserSchoolInfo = { schoolPublicId: 'student-school', schoolName: 'Школа ученика', roles: ['Student'] };

function renderSelection(path: string) {
  const wrapper = ({ children }: PropsWithChildren) => <MemoryRouter initialEntries={[path]}>{children}</MemoryRouter>;
  return renderHook(() => ({ selection: useSchoolSelection(), location: useLocation() }), { wrapper });
}

beforeEach(() => {
  vi.resetAllMocks();
  mocks.schools.mockReturnValue({ data: [teacher, student] });
  useGlobalContext.getState().auth.setUser({
    userPublicId: 'user', userName: 'Пользователь', jwtToken: 'token', refreshToken: 'refresh', exp: 0, userRoles: [],
    activeSchoolPublicId: student.schoolPublicId,
  });
});

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  useGlobalContext.getState().auth.logout();
  localStorage.clear();
});

describe('Confirmed school selection and document navigation', () => {
  it('retains the confirmed school across account and detail routes', () => {
    const profile = renderSelection('/app/profile');
    expect(profile.result.current.selection.school).toEqual(student);
    profile.unmount();
    const lesson = renderSelection('/app/lessons/4');
    expect(lesson.result.current.selection.school).toEqual(student);
    expect(localStorage.getItem('learnforge.school.user')).toBe(student.schoolPublicId);
    expect(JSON.parse(localStorage.getItem('user_identity')!)).not.toHaveProperty('activeSchoolPublicId');
  });

  it('persists a different confirmed school before assigning a full-document URL', () => {
    useGlobalContext.getState().auth.setActiveSchoolPublicId(teacher.schoolPublicId);
    const { result } = renderSelection('/app/lessons');
    const browserWindow = window;
    const assign = vi.fn(() => expect(useGlobalContext.getState().auth.user?.activeSchoolPublicId).toBe(student.schoolPublicId));
    act(() => {
      vi.stubGlobal('window', { location: { assign } });
      result.current.selection.selectSchool(student);
      vi.stubGlobal('window', browserWindow);
    });
    expect(assign).toHaveBeenCalledWith('/app/today');
    expect(result.current.location.pathname).toBe('/app/lessons');
  });

  it('switches in memory when the browser refuses to persist the selection', () => {
    useGlobalContext.getState().auth.setActiveSchoolPublicId(teacher.schoolPublicId);
    const storage = vi.spyOn(Object.getPrototypeOf(localStorage) as Storage, 'setItem').mockImplementation(() => {
      throw new Error('Storage unavailable');
    });
    const { result } = renderSelection('/app/lessons');
    try {
      act(() => result.current.selection.selectSchool(student));
      expect(result.current.location.pathname).toBe('/app/today');
      expect(result.current.selection.schoolPublicId).toBe(student.schoolPublicId);
    } finally {
      storage.mockRestore();
    }
  });

  it('keeps same-school entry inside the app and rejects forged or roleless membership', () => {
    useGlobalContext.getState().auth.setActiveSchoolPublicId(teacher.schoolPublicId);
    const { result } = renderSelection('/app/lessons');
    act(() => result.current.selection.selectSchool({ ...teacher, schoolPublicId: 'forged' }));
    expect(result.current.location.pathname).toBe('/app/lessons');
    act(() => result.current.selection.selectSchool(teacher));
    expect(result.current.location.pathname).toBe('/app/today');
    const roleless = { ...teacher, roles: [] };
    mocks.schools.mockReturnValue({ data: [roleless] });
    const denied = renderSelection('/app/profile');
    act(() => denied.result.current.selection.selectSchool(roleless));
    expect(denied.result.current.selection.school).toBeUndefined();
    expect(denied.result.current.location.pathname).toBe('/app/profile');
    expect(resolveSchoolSelection({ schools: [] })).toBeUndefined();
  });
});

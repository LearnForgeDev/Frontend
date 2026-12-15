import { act, cleanup, renderHook } from '@testing-library/react';
import type { PropsWithChildren } from 'react';
import { MemoryRouter, useLocation } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { useUnsavedChanges } from '@/Assets/Hooks/useUnsavedChanges';
import type { UserSchoolInfo } from '@/Endpoints/schools/schools.contract.type';
import { useGlobalContext } from '@/Storage/useGlobalContext/useGlobalContext';
import { resolveSchoolSelection } from '../schools.selection';
import { useSchoolSelection } from './useSchoolSelection';

const mocks = vi.hoisted(() => ({ schools: vi.fn() }));
vi.mock('./useMySchools', () => ({ useMySchools: mocks.schools }));
const teacher: UserSchoolInfo = { schoolPublicId: 'teacher-school', schoolName: 'Школа преподавателя', roles: ['Teacher'] };
const student: UserSchoolInfo = { schoolPublicId: 'student-school', schoolName: 'Школа ученика', roles: ['Student'] };

function renderSelection(path: string, dirty = false) {
  const wrapper = ({ children }: PropsWithChildren) => <MemoryRouter initialEntries={[path]}>{children}</MemoryRouter>;
  return renderHook(() => {
    useUnsavedChanges(dirty);
    return { selection: useSchoolSelection(), location: useLocation() };
  }, { wrapper });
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

  it('confirms once before persisting a different school and assigning a full-document URL', () => {
    useGlobalContext.getState().auth.setActiveSchoolPublicId(teacher.schoolPublicId);
    const { result } = renderSelection('/app/homework/new', true);
    const browserWindow = window;
    const confirm = vi.fn(() => {
      expect(localStorage.getItem('learnforge.school.user')).toBe(teacher.schoolPublicId);
      return true;
    });
    const assign = vi.fn(() => {
      expect(useGlobalContext.getState().auth.user?.activeSchoolPublicId).toBe(student.schoolPublicId);
      expect(localStorage.getItem('learnforge.school.user')).toBe(student.schoolPublicId);
      expect(browserWindow.dispatchEvent(new Event('beforeunload', { cancelable: true }))).toBe(true);
    });
    act(() => {
      vi.stubGlobal('window', { location: { assign }, confirm, removeEventListener: browserWindow.removeEventListener.bind(browserWindow) });
      result.current.selection.selectSchool(student);
      vi.stubGlobal('window', browserWindow);
    });
    expect(confirm).toHaveBeenCalledOnce();
    expect(assign).toHaveBeenCalledWith('/app/today');
    expect(result.current.location.pathname).toBe('/app/homework/new');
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

  it('preserves the current editor when reselecting a school and rejects forged or roleless membership', () => {
    useGlobalContext.getState().auth.setActiveSchoolPublicId(teacher.schoolPublicId);
    const { result } = renderSelection('/app/homework/assignment/edit?share=link#question');
    const location = result.current.location;
    act(() => result.current.selection.selectSchool({ ...teacher, schoolPublicId: 'forged' }));
    expect(result.current.location).toBe(location);
    act(() => result.current.selection.selectSchool(teacher));
    expect(result.current.location).toBe(location);
    const roleless = { ...teacher, roles: [] };
    mocks.schools.mockReturnValue({ data: [roleless] });
    const denied = renderSelection('/app/profile');
    act(() => denied.result.current.selection.selectSchool(roleless));
    expect(denied.result.current.selection.school).toBeUndefined();
    expect(denied.result.current.location.pathname).toBe('/app/profile');
    expect(resolveSchoolSelection({ schools: [] })).toBeUndefined();
  });
});

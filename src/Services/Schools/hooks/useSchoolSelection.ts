import { useContext } from 'react';
import { useNavigate } from 'react-router-dom';
import { NavigationGuardContext } from '@/Assets/Hooks/useUnsavedChanges';
import type { UserSchoolInfo } from '@/Endpoints/schools/schools.contract.type';
import { getSchoolCapabilities } from '@/Services/AppShell/utils/getSchoolCapabilities';
import { useGlobalContext } from '@/Storage/useGlobalContext/useGlobalContext';
import { readStoredSchool } from '../schools.storage';
import { resolveSchoolSelection } from '../schools.selection';
import { useMySchools } from './useMySchools';

export function useSchoolSelection() {
  const user = useGlobalContext(state => state.auth.user);
  const setActiveSchoolPublicId = useGlobalContext(state => state.auth.setActiveSchoolPublicId);
  const schoolsQuery = useMySchools();
  const navigate = useNavigate();
  const guard = useContext(NavigationGuardContext);
  const school = resolveSchoolSelection({ schools: schoolsQuery.data ?? [], activeSchoolPublicId: user?.activeSchoolPublicId });

  const rememberCurrentSchool = () => {
    if (school) {
      setActiveSchoolPublicId(school.schoolPublicId);
    }
  };

  const selectSchool = (selectedSchool: UserSchoolInfo, { openCurrent = false } = {}) => {
    const confirmedSchool = schoolsQuery.data?.find(item => item.schoolPublicId === selectedSchool.schoolPublicId);
    if (!confirmedSchool || !getSchoolCapabilities(confirmedSchool.roles).canAccessSchool) {
      return;
    }
    const switching = confirmedSchool.schoolPublicId !== school?.schoolPublicId;
    if (!switching && !openCurrent) {
      return;
    }
    if (switching && !guard.confirmAndRelease()) {
      return;
    }
    setActiveSchoolPublicId(confirmedSchool.schoolPublicId);
    const path = '/app/today';
    if (user && switching && readStoredSchool(user.userPublicId) === confirmedSchool.schoolPublicId) {
      window.location.assign(path);
      return;
    }
    navigate(path);
  };

  return { school, schoolPublicId: school?.schoolPublicId, schoolsQuery, rememberCurrentSchool, selectSchool };
}

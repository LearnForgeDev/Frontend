import type { UserIdentity } from '@/Assets/Types/commonTypes';
import type { User } from './useGlobalContext';
import { schoolStorageKey } from '@/Services/Schools/schools.storage';
import { USER_STORAGE_KEY } from '../UserContext/UserContext.const';

export const persistActiveSchool = (user: User): void => {
  if (user.activeSchoolPublicId) {
    localStorage.setItem(schoolStorageKey(user.userPublicId), user.activeSchoolPublicId);
  }
};

export const persistUserIdentity = (identity: UserIdentity): void => {
  const session = { ...identity };
  delete session.activeSchoolPublicId;
  localStorage.setItem(USER_STORAGE_KEY, JSON.stringify(session));
};

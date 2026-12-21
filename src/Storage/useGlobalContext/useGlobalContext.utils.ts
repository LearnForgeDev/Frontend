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

export function readStoredSessionOwner(): string | null {
  try {
    const snapshot = localStorage.getItem(USER_STORAGE_KEY);
    const identity: unknown = snapshot ? JSON.parse(snapshot) : null;
    if (identity && typeof identity === 'object' && 'userPublicId' in identity && typeof identity.userPublicId === 'string') {
      return identity.userPublicId;
    }
  } catch {
    return null;
  }
  return null;
}

export function discardStoredSession(expectedSnapshot: string | null): void {
  try {
    if (expectedSnapshot !== null && localStorage.getItem(USER_STORAGE_KEY) === expectedSnapshot) {
      localStorage.removeItem(USER_STORAGE_KEY);
    }
  } catch {
    return;
  }
}

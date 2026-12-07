import type { User, GlobalState } from './useGlobalContext.type';
export type { User, GlobalState } from './useGlobalContext.type';
import { create } from 'zustand';
import { readStoredSchool } from '@/Services/Schools/schools.storage';
import type { UserIdentity } from '@/Assets/Types/commonTypes.ts';
import { persistActiveSchool, persistUserIdentity, readStoredSessionOwner } from './useGlobalContext.utils';
import { USER_STORAGE_KEY } from '../UserContext/UserContext.const';
import { getJwtExpiry } from '@/Endpoints/auth/utils';

import { createDebugger, DebugSeverity } from '@/Assets/debugUtils';
const logger = createDebugger('useGlobalContext');

export const useGlobalContext = create<GlobalState>((set, get) => ({
    auth: {
        user: null,
        isAuthenticated: false,
        jwtExpiresAt: null,
        setActiveSchoolPublicId: (schoolPublicId: string) =>
            set((state) => {
                if (!state.auth.user || state.auth.user.activeSchoolPublicId === schoolPublicId) {
                  return state;
                }
                const newUser: User = { ...state.auth.user, activeSchoolPublicId: schoolPublicId };

                try {
                    persistActiveSchool(newUser);
                } catch {
                    logger.logEventForDebug(DebugSeverity.DANGER, 'Failed to persist user to localStorage');
                }

                return {
                    auth: {
                        ...state.auth,
                        user: newUser,
                    },
                };
            }),
        setUser: (res: UserIdentity) =>
            set((state) => {
                const currentUser = state.auth.user;
                const sameAccount = currentUser?.userPublicId === res.userPublicId;
                const activeSchoolPublicId = sameAccount
                    ? currentUser.activeSchoolPublicId
                    : readStoredSchool(res.userPublicId) ?? res.activeSchoolPublicId;

                const user: User = {
                    userPublicId: res.userPublicId,
                    userName: res.userName,
                    roles: res.userRoles,
                    activeSchoolPublicId,
                    email: res.email,
                    phone: res.phone,
                };

                try {
                    if (!sameAccount) {
                        persistActiveSchool(user);
                    }
                    persistUserIdentity(res);
                } catch {
                    // ignore storage errors
                }

                return {
                    auth: {
                        ...state.auth,
                        user,
                        isAuthenticated: true,
                        jwtExpiresAt: getJwtExpiry(res.jwtToken),
                    },
                };
            }),
        clearLocalSession: () =>
            set((state) => {
                if (!state.auth.isAuthenticated) {
                    return state;
                }
                return {
                    auth: {
                        ...state.auth,
                        user: null,
                        isAuthenticated: false,
                        jwtExpiresAt: null,
                    },
                };
            }),
        logout: () => {
            const auth = get().auth;
            const owner = readStoredSessionOwner();
            try {
                if (auth.user && (!owner || owner === auth.user.userPublicId)) {
                    localStorage.removeItem(USER_STORAGE_KEY);
                }
            } catch {
                return;
            } finally {
                auth.clearLocalSession();
            }
        },
    },
}));

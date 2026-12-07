import { useEffect, type ReactNode } from 'react';

import { useRestoreSession } from '@/Services/Auth/hooks/useRestoreSession/useRestoreSession';

import { UserContext } from '@/Services/Auth/UserContext.context';
import { useGlobalContext } from '../useGlobalContext/useGlobalContext';
import { readStoredSessionOwner } from '../useGlobalContext/useGlobalContext.utils';
import { USER_STORAGE_KEY } from './UserContext.const';

export function UserProvider({ children }: { children: ReactNode }) {
    const { user, setUser, clearUser, isPending, isError, retry } = useRestoreSession();
    useEffect(() => {
        const syncSession = (event: StorageEvent) => {
            if (event.storageArea !== localStorage || (event.key !== USER_STORAGE_KEY && event.key !== null)) {
                return;
            }
            const auth = useGlobalContext.getState().auth;
            if (auth.user && readStoredSessionOwner() !== auth.user.userPublicId) {
                auth.clearLocalSession();
            }
        };
        window.addEventListener('storage', syncSession);
        return () => window.removeEventListener('storage', syncSession);
    }, []);

    return <UserContext.Provider value={{ user, setUser, clearUser, isRestoring: isPending, isRestoreError: isError, retryRestore: retry }}>{children}</UserContext.Provider>;
}

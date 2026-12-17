import { readStoredSessionOwner } from '@/Storage/useGlobalContext/useGlobalContext.utils';
import { isAxiosError } from 'axios';
import { HTTP_STATUS } from '../factory/factory.const';
import { REFRESH_RETRY_COUNT } from './auth.const';
import { getRefreshRetryDelay, normalizeRestoredSession } from './utils';
import { createUnauthenticatedError } from '../factory/factory.utils';
import { createApiClient, createQueryFn, createQueryFnWithRefresh } from '../factory/factory';
import type {
    LoginParams,
    RegisterParams,
    RequestSchoolParams,
    RefreshTokenParams,
    InviteParams,
    JoinSchoolByInviteParams,
    SchoolInvitePreviewDto,
    SchoolRequestStatusDto
} from './auth.contract.type';
import type { UserIdentity } from "@/Assets/Types/commonTypes.ts";

export * from './auth.contract.type';

const apiClient = createApiClient({ staleTime: 0 });
const queryFn = createQueryFn();
const protectedQueryFn = createQueryFnWithRefresh();

export const authEndpoints = {
    async register(dto: RegisterParams): Promise<UserIdentity> {
        const queryKey = ['/api/ApiAuth/reg'];

        const response = await apiClient.fetchQuery({
            queryKey,
            queryFn: () => queryFn.post<UserIdentity>(queryKey[0], dto)
        });

        const user = normalizeRestoredSession(response.data);
        if (!user) {
          throw createUnauthenticatedError();
        }
        return user;
    },

    async login(dto: LoginParams): Promise<UserIdentity> {
        const queryKey = ['/api/ApiAuth/login'];
        const response = await apiClient.fetchQuery({
            queryKey,
            queryFn: () => queryFn.post<UserIdentity>(queryKey[0], dto)
        });

        const user = normalizeRestoredSession(response.data);
        if (!user) {
          throw createUnauthenticatedError();
        }
        return user;
    },

    async refreshToken(dto?: RefreshTokenParams): Promise<UserIdentity> {
        const path = '/api/ApiAuth/refreshToken';
        const response = await apiClient.fetchQuery({
            queryKey: [path, dto?.refreshToken],
            networkMode: 'always',
            queryFn: ({ signal }) => queryFn.post<UserIdentity>(path, dto || {}, { signal }),
            retry: (failureCount, error) => failureCount < REFRESH_RETRY_COUNT
                && isAxiosError(error) && error.response?.status === HTTP_STATUS.TOO_MANY_REQUESTS,
            retryDelay: (_attempt, error) => getRefreshRetryDelay(error),
        });
        return response.data;
    },

    async createSchool(dto: RequestSchoolParams): Promise<SchoolRequestStatusDto> {
        const queryKey = ['/api/ApiAuth/create-school'];
        const response = await apiClient.fetchQuery({
            queryKey: [...queryKey, dto],
            queryFn: () => protectedQueryFn.post<SchoolRequestStatusDto>(queryKey[0], dto)
        });
        return response.data;
    },

    async requestSchool(dto: RequestSchoolParams, requestOwner?: string, rememberRequest?: (id: string) => void): Promise<SchoolRequestStatusDto> {
        const client = createQueryFnWithRefresh({
            requestOwner,
            onStaleSuccess: receipt => {
                if (receipt && typeof receipt === 'object' && 'requestPublicId' in receipt && typeof receipt.requestPublicId === 'string') {
                    rememberRequest?.(receipt.requestPublicId);
                }
            },
        });
        const response = await client.post<SchoolRequestStatusDto>('/api/ApiAuth/request-school', dto);
        return response.data;
    },

    async getSchoolRequestStatus(publicId: string): Promise<SchoolRequestStatusDto> {
        const queryKey = [`/api/ApiAuth/request-school/${publicId}/status`];
        const response = await apiClient.fetchQuery({
            queryKey,
            queryFn: () => protectedQueryFn.get<SchoolRequestStatusDto>(queryKey[0])
        });
        return response.data;
    },

    async getAllSchoolRequests(): Promise<SchoolRequestStatusDto[]> {
        const queryKey = ['/api/ApiAuth/request-school/all'];
        const response = await apiClient.fetchQuery({
            queryKey,
            queryFn: () => protectedQueryFn.get<SchoolRequestStatusDto[]>(queryKey[0])
        });
        return response.data;
    },

    async previewInvite(dto: JoinSchoolByInviteParams): Promise<SchoolInvitePreviewDto> {
        const response = await protectedQueryFn.post<SchoolInvitePreviewDto>('/api/ApiAuth/invites/preview', dto);
        return response.data;
    },

    async joinSchool(dto: JoinSchoolByInviteParams): Promise<UserIdentity> {
        const requestOwner = readStoredSessionOwner();
        if (!requestOwner) {
            throw createUnauthenticatedError();
        }
        const client = createQueryFnWithRefresh({ invalidateSessionOnRepeated401: false, bearerOnly: true, requestOwner });
        const response = await client.post<UserIdentity>('/api/ApiAuth/join-school', dto);
        const user = normalizeRestoredSession(response.data);
        if (!user || user.userPublicId !== requestOwner || readStoredSessionOwner() !== requestOwner) {
          throw createUnauthenticatedError();
        }
        return user;
    },

    async invite(dto: InviteParams): Promise<unknown> {
        const queryKey = ['/api/ApiAuth/invite'];
        const response = await apiClient.fetchQuery({
            queryKey: [...queryKey, dto],
            queryFn: () => protectedQueryFn.post(queryKey[0], dto)
        });
        return response.data;
    }
};

import { createQueryFn, createQueryFnWithRefresh } from '@/Endpoints/factory/factory';
import type {
  AccountAction, AccountMethods, EmailChallenge, EmailCompletion, EmailStart, MethodAvailability,
  OAuthCompletion, OAuthProvider, OAuthStart, SignedIn,
} from './accountSecurity.type';

const API_PATH = '/api/ApiAuth';
const ACCOUNT_HEADER = 'X-LearnForge-Account';
const request = createQueryFn();
const sessionRequest = createQueryFnWithRefresh({ invalidateSessionOnRepeated401: false });

function actionPath(actionId: string) {
  return API_PATH + '/methods/actions/' + encodeURIComponent(actionId);
}

export const accountSecurity = {
  async getAvailability(signal: AbortSignal) {
    return (await request.get<MethodAvailability>(API_PATH + '/methods/available', { signal })).data;
  },

  async getMethods(accountId: string, signal: AbortSignal) {
    const headers = { [ACCOUNT_HEADER]: accountId };
    return (await sessionRequest.get<AccountMethods>(API_PATH + '/methods', { signal, headers })).data;
  },

  async createAction(accountId: string, action: AccountAction) {
    const headers = { [ACCOUNT_HEADER]: accountId };
    const { data } = await sessionRequest.post<{ actionId: string }>(API_PATH + '/methods/actions', action, { headers });
    return data.actionId;
  },

  async confirmPassword(actionId: string, password: string) {
    await sessionRequest.post<void>(actionPath(actionId) + '/password', { password });
  },

  async setPassword(accountId: string, actionId: string, password: string, confirmPassword: string) {
    const headers = { [ACCOUNT_HEADER]: accountId };
    const body = { password, confirmPassword };
    return (await sessionRequest.put<AccountMethods>(actionPath(actionId) + '/password', body, { headers })).data;
  },

  async removeMethod(actionId: string) {
    return (await sessionRequest.delete<AccountMethods>(actionPath(actionId))).data;
  },

  async startOAuth(provider: OAuthProvider, input: OAuthStart) {
    const client = input.intent === 'signIn' ? request : sessionRequest;
    return (await client.post<{ authorizationUrl: string; flowId: string }>(API_PATH + '/oauth/' + provider + '/start', input)).data;
  },

  async completeOAuth(flowId: string, scope: 'guest' | 'profile', signal?: AbortSignal) {
    const client = scope === 'profile' ? sessionRequest : request;
    const config = scope === 'guest' ? { signal } : undefined;
    return (await client.post<OAuthCompletion>(API_PATH + '/oauth/complete', { flowId }, config)).data;
  },

  async signUp(flowId: string, name: string, signal: AbortSignal) {
    return (await request.post<SignedIn>(API_PATH + '/oauth/signup', { flowId, name }, { signal })).data;
  },

  async startEmail(input: EmailStart) {
    const client = input.purpose === 'signIn' ? request : sessionRequest;
    return (await client.post<EmailChallenge>(API_PATH + '/email/start', input)).data;
  },

  async verifyEmail(challengeId: string, code: string, purpose: EmailStart['purpose'], signal?: AbortSignal) {
    const client = purpose === 'signIn' ? request : sessionRequest;
    const config = purpose === 'signIn' ? { signal } : undefined;
    return (await client.post<EmailCompletion>(API_PATH + '/email/verify', { challengeId, code }, config)).data;
  },
};

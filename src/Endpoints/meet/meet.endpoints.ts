import { createApiClient, createQueryFnWithRefresh } from '../factory/factory';
import type {
  CreateJitsiTokenRequest,
  JitsiTokenResponse,
  JitsiPresenceRequest,
  JitsiRoom,
  ScreenShareRequestModel,
  ScreenShareResponse,
  ModerateScreenShareRequestModel,
  EndJitsiRoomRequest,
  SaveWhiteboardArchivePointerRequest,
  WhiteboardArchiveResponse
} from './meet.contract.type';

const apiClient = createApiClient({ staleTime: 0 });
const queryFn = createQueryFnWithRefresh();

export const meetEndpoints = {
  async getMeetToken(dto: CreateJitsiTokenRequest) {
    return (await queryFn.post<JitsiTokenResponse>('/api/ApiMeet/token', dto)).data;
  },

  async getRoomStatus(schoolPublicId: string, room: string, conferenceId: string, signal?: AbortSignal) {
    const params = { schoolPublicId, room, conferenceId };
    const { data } = await queryFn.get<{ status: 'live' | 'waiting' | 'replaced' | 'ended' }>('/api/ApiMeet/rooms/status', { params, signal });
    if (!['live', 'waiting', 'replaced', 'ended'].includes(data.status)) {
      throw new Error('Invalid meeting status');
    }
    return data.status;
  },

  async setPresence(dto: JitsiPresenceRequest) {
    await queryFn.post<void>('/api/ApiMeet/rooms/presence', dto);
  },

  async requestScreenShare(dto: ScreenShareRequestModel) {
    return (await queryFn.post<ScreenShareResponse>('/api/ApiMeet/screen-share/request', dto)).data;
  },

  async approveScreenShare(dto: ModerateScreenShareRequestModel) {
    return (await queryFn.post<ScreenShareResponse>('/api/ApiMeet/screen-share/approve', dto)).data;
  },

  async rejectScreenShare(dto: ModerateScreenShareRequestModel) {
    return (await queryFn.post<ScreenShareResponse>('/api/ApiMeet/screen-share/reject', dto)).data;
  },

  async getScreenShareStatus(schoolPublicId: string, room: string, conferenceId: string, participantUserPublicId: string, signal?: AbortSignal) {
    const params = { schoolPublicId, room, conferenceId, participantUserPublicId };
    return (await queryFn.get<ScreenShareResponse>('/api/ApiMeet/screen-share/status', { params, signal })).data;
  },

  async getScreenShareRequests(schoolPublicId: string, room: string, conferenceId: string, signal?: AbortSignal) {
    const params = { schoolPublicId, room, conferenceId };
    return (await queryFn.get<ScreenShareResponse[]>('/api/ApiMeet/screen-share/requests', { params, signal })).data;
  },

  async endRoom(dto: EndJitsiRoomRequest) {
    return (await queryFn.post<JitsiRoom>('/api/ApiMeet/rooms/end', dto)).data;
  },

  async archiveWhiteboardPointer(dto: SaveWhiteboardArchivePointerRequest): Promise<WhiteboardArchiveResponse> {
    const queryKey = ['/api/ApiMeet/whiteboard/archive-pointer'];
    const response = await apiClient.fetchQuery({
      queryKey: [...queryKey, dto],
      queryFn: () => queryFn.post<WhiteboardArchiveResponse>(queryKey[0], dto),
    });
    return response.data;
  },

  async getLatestWhiteboard(schoolPublicId: string, room: string): Promise<unknown> {
    const queryKey = [`/api/ApiMeet/whiteboard/latest?schoolPublicId=${schoolPublicId}&room=${room}`];
    const response = await apiClient.fetchQuery({
      queryKey,
      queryFn: () => queryFn.get(queryKey[0]),
    });
    return response.data;
  }
};

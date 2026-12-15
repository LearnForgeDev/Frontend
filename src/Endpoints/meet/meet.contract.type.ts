export interface CreateJitsiTokenRequest {
  schoolPublicId: string;
  room: string;
}

export interface JitsiPermissions {
  moderator: boolean;
  canCreateRoom: boolean;
  canManageRoom: boolean;
  canMuteParticipants: boolean;
  canDisableParticipantVideo: boolean;
  canKickParticipants: boolean;
  canApproveScreenSharing: boolean;
  canShareScreen: boolean;
  canRequestScreenShare: boolean;
}

export interface JitsiTokenResponse {
  room: string;
  roomUrl: string;
  token: string;
  expiresAt: string;
  permissions: JitsiPermissions;
  presenceId: string | null;
}

export interface JitsiPresenceRequest extends EndJitsiRoomRequest {
  present: boolean;
}

export interface ScreenShareRequestModel extends CreateJitsiTokenRequest {
  conferenceId: string;
}

export interface ModerateScreenShareRequestModel extends EndJitsiRoomRequest {
  participantUserPublicId: string;
  requestedAt: string;
}

export interface ScreenShareResponse extends CreateJitsiTokenRequest {
  participantUserPublicId: string;
  status: 'None' | 'Pending' | 'Approved' | 'Rejected';
  canShareScreen: boolean;
  canRequestScreenShare: boolean;
  requestedAt: string;
  updatedAt: string;
  moderatedByUserPublicId: string | null;
}

export interface EndJitsiRoomRequest extends CreateJitsiTokenRequest {
  presenceId: string;
}

export interface JitsiRoom extends CreateJitsiTokenRequest {
  createdByUserPublicId: string;
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
  endedAt: string | null;
  participantUserPublicIds: string[];
}

export interface SaveWhiteboardArchivePointerRequest {
  schoolPublicId: string;
  room: string;
  whiteboardUrl?: string;
}

export interface WhiteboardArchiveResponse {
  success: boolean;
}

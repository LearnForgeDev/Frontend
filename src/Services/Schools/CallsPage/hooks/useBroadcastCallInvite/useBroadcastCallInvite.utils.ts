import type { MemberDto } from '@/Endpoints/schools/schools.contract.type';
import {
  CALL_INVITE_LINK_LABEL,
  CALL_INVITE_MESSAGE_PREFIX,
} from './useBroadcastCallInvite.const';

export function createCallInviteMessage(title: string | null, inviteUrl: string): string {
  const inviteTitle = title ? `${CALL_INVITE_MESSAGE_PREFIX}: ${title}` : CALL_INVITE_MESSAGE_PREFIX;

  return `${inviteTitle}\n${CALL_INVITE_LINK_LABEL}: ${inviteUrl}`;
}

export function getCallInviteRecipients(members: MemberDto[], currentUserPublicId?: string): MemberDto[] {
  return members.filter((member) => member.userPublicId && member.userPublicId !== currentUserPublicId);
}

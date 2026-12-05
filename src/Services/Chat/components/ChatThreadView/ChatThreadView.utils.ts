import type { ChatCallInvite, ChatMessageTextPart } from '@/Services/Chat/Chat.type';
import type { ChatConnectionStatus } from '@/Assets/Hooks/useSignalR/chatHub';
import type { ChipProps } from '@mui/material/Chip';
import { CALL_INVITE_LINK_LABEL, CALL_INVITE_MESSAGE_PREFIX } from '@/Services/Schools/CallsPage/hooks/useBroadcastCallInvite/useBroadcastCallInvite.const';
import { CHAT_CALL_INVITE_LABEL, CHAT_CALL_INVITE_MESSAGE_PREFIX } from '../../hooks/useCreateChatCallInvite/useCreateChatCallInvite.const';

const URL_PATTERN = /(https?:\/\/[^\s]+)/g;
const IMAGE_FILE_EXTENSIONS = ['jpg', 'jpeg', 'png', 'gif', 'webp', 'svg'];
const CALL_INVITE_FORMATS = [
  [CALL_INVITE_MESSAGE_PREFIX, CALL_INVITE_LINK_LABEL],
  [CHAT_CALL_INVITE_MESSAGE_PREFIX, CHAT_CALL_INVITE_LABEL],
] as const;

export function formatChatMessageTime(dateStr: string): string {
  if (!dateStr) {
    return '';
  }

  const date = new Date(dateStr);

  if (Number.isNaN(date.getTime())) {
    return '';
  }

  const now = new Date();
  const isToday =
    date.getDate() === now.getDate() &&
    date.getMonth() === now.getMonth() &&
    date.getFullYear() === now.getFullYear();

  if (isToday) {
    return date.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
  }

  return `${date.toLocaleDateString([], { day: '2-digit', month: '2-digit' })} ${date.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}`;
}

export function isImageFile(fileName?: string): boolean {
  if (!fileName) {
    return false;
  }

  const extension = fileName.split('.').pop()?.toLowerCase();

  return IMAGE_FILE_EXTENSIONS.includes(extension || '');
}

export function splitChatMessageText(text: string): ChatMessageTextPart[] {
  const parts: ChatMessageTextPart[] = [];
  let lastIndex = 0;

  text.replace(URL_PATTERN, (url, _match, offset: number) => {
    if (offset > lastIndex) {
      parts.push({ type: 'text', value: text.slice(lastIndex, offset) });
    }

    parts.push({ type: 'link', value: url });
    lastIndex = offset + url.length;

    return url;
  });

  if (lastIndex < text.length) {
    parts.push({ type: 'text', value: text.slice(lastIndex) });
  }

  return parts;
}

export function parseChatCallInvite(text: string): ChatCallInvite | null {
  const lines = text.trim().split('\n');
  const linkLine = lines.pop()?.trim();
  const heading = lines.join('\n').trim();
  const format = CALL_INVITE_FORMATS.find(([prefix]) => heading === prefix || heading.startsWith(`${prefix}:`));
  if (!format || !linkLine?.startsWith(`${format[1]}:`)) {
    return null;
  }
  const rawUrl = linkLine.slice(format[1].length + 1).trim();
  if (!rawUrl || /\s/.test(rawUrl)) {
    return null;
  }
  try {
    const url = new URL(rawUrl);
    if (url.origin !== globalThis.location?.origin || url.username || url.password) {
      return null;
    }
    const isSharedCall = url.pathname === '/app/calls' && Boolean(url.searchParams.get('share')?.trim());
    const isLegacyCall = /^\/app\/schools\/[^/]+\/calls$/.test(url.pathname);
    if ((!isSharedCall && !isLegacyCall) || !url.searchParams.get('room')?.trim()) {
      return null;
    }
    return { title: heading.slice(format[0].length + 1).trim() || format[0], url: url.href };
  } catch {
    return null;
  }
}

export function getChatStatusColor(status: ChatConnectionStatus): ChipProps['color'] {
  switch (status) {
    case 'connected':
      return 'success';
    case 'connecting':
    case 'reconnecting':
      return 'warning';
    case 'disconnected':
      return 'error';
    default:
      return 'default';
  }
}

export function getChatStatusLabel(status: ChatConnectionStatus): string {
  switch (status) {
    case 'connected':
      return 'На связи';
    case 'connecting':
      return 'Подключение';
    case 'reconnecting':
      return 'Переподключение';
    case 'disconnected':
      return 'Нет связи';
    default:
      return 'Неизвестно';
  }
}

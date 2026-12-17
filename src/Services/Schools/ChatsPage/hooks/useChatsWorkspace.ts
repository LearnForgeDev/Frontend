export type { ChatsWorkspaceState } from './useChatsWorkspace.type';
import { useState } from 'react';
import { useToast } from '@/Storage/useToastStore';
import { useMediaQuery, useTheme } from '@mui/material';
import type { ChatThread, ChatType } from '@/Services/Chat/Chat.type';
import type { MemberDto } from '@/Endpoints/schools/schools.contract.type';
import { useChats } from './useChats';
import { useRequestedDirectChat } from './useRequestedDirectChat';
import { isChatGroupNameValid } from '../validation/chatGroup';

export function useChatsWorkspace(schoolPublicId: string) {
  const chats = useChats(schoolPublicId);
  const isMobile = useMediaQuery(useTheme().breakpoints.down('md'));
  const toast = useToast();
  const [selectedTab, setTab] = useState<ChatType>('branch');
  const [branchId, setBranchId] = useState<string | null>(null);
  const [dialog, setDialog] = useState<ChatType | null>(null);
  const [groupName, setGroupName] = useState('');
  const [groupDesc, setGroupDesc] = useState('');
  const [selectedMember, setSelectedMember] = useState<MemberDto | null>(null);
  const direct = useRequestedDirectChat(chats.direct.threads);
  const activeTab = direct.recipient ? 'direct' : selectedTab;
  const activeThread = direct.recipient ? direct.thread ?? null : chats.branchThreads.find(item => item.id === branchId) ?? null;
  const closeThread = () => {
    setTab(activeTab);
    setBranchId(null);
    direct.selectRecipient(null);
  };
  const setActiveTab = (tab: ChatType) => {
    if (tab !== activeTab) {
      closeThread();
      setTab(tab);
    }
  };
  const openThread = (thread: ChatThread) => {
    setTab(thread.type);
    setBranchId(thread.type === 'branch' ? thread.id : null);
    direct.selectRecipient(thread.type === 'direct' ? thread.id : null);
  };
  const currentThreads = activeTab === 'branch' ? chats.branchThreads : chats.direct.threads;
  const currentList = activeTab === 'branch' ? chats : chats.direct;

  const createGroup = async () => {
    if (!isChatGroupNameValid(groupName) || chats.isCreatingBranch) {
      return;
    }
    try {
      const branch = await chats.createBranch({ name: groupName.trim(), description: groupDesc.trim() });
      setTab('branch');
      setBranchId(branch.publicId);
      direct.selectRecipient(null);
      setGroupName('');
      setGroupDesc('');
      setDialog(null);
      toast.success('Групповой чат создан');
    } catch {
      toast.error('Не удалось создать групповой чат. Попробуйте ещё раз.');
    }
  };
  const createDirect = () => {
    const thread = chats.direct.threads.find(item => item.id === selectedMember?.userPublicId);
    if (!thread) {
      return;
    }
    openThread(thread);
    setSelectedMember(null);
    setDialog(null);
  };

  return {
    activeTab, setActiveTab, activeThread, currentThreads, openThread,
    isMobile,
    isLoading: currentList.isLoading, isError: currentList.isError, refetch: currentList.refetch,
    members: chats.direct.members, isMembersLoading: chats.direct.isLoading,
    isCreatingBranch: chats.isCreatingBranch,
    dialog, openDialog: () => setDialog(activeTab), closeDialog: () => setDialog(null),
    groupName, setGroupName, groupDesc, setGroupDesc, selectedMember, setSelectedMember,
    canCreateGroup: isChatGroupNameValid(groupName) && !chats.isCreatingBranch,
    createGroup, createDirect, closeThread,
  };
}

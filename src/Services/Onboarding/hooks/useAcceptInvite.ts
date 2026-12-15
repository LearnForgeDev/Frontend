import { schoolQuotaMessage } from '@/Assets/schoolQuota.errors';
import type { FormEvent } from 'react';
import { useNavigate } from 'react-router-dom';
import { useJoinSchool } from './useJoinSchool';
import { useToast } from '@/Storage/useToastStore';
import { useGlobalContext } from '@/Storage/useGlobalContext/useGlobalContext';

export function useAcceptInvite(inviteToken: string, schoolPublicId: string) {
  const navigate = useNavigate();
  const joinSchool = useJoinSchool();
  const toast = useToast();
  const submit = (event: FormEvent) => {
    event.preventDefault();
    if (!inviteToken || !schoolPublicId || joinSchool.isPending) {
      return;
    }
    joinSchool.mutate({ inviteToken, schoolPublicId }, {
      onSuccess: ({ school }) => {
        if (school) {
          useGlobalContext.getState().auth.setActiveSchoolPublicId(school.schoolPublicId);
        }
        navigate(school ? '/app/today' : '/app/schools', { replace: true });
      },
      onError: error => toast.error(schoolQuotaMessage(error) ?? 'Не удалось вступить. Ссылка могла истечь или исчерпать лимит.'),
    });
  };
  return { ...joinSchool, submit };
}

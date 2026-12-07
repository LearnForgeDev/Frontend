import type { SchoolInvite, UpdateInvite } from '@/Endpoints/invites/invites.contract.type';

export type Props = {
  invite: SchoolInvite;
  pending: boolean;
  onSave: (input: UpdateInvite) => Promise<void>;
  onDelete: () => void;
  onRotate: () => void;
};

export type EditorProps = Props & {
  onClose: () => void;
};

import type { MemberDto } from '../schools/schools.contract.type';

export interface StudentDto {
  publicId?: string;
  userPublicId?: string;
  name?: string;
  userName?: string;
  fullName?: string;
  displayName?: string;
  studentName?: string;
  user?: {
    name?: string;
    userName?: string;
    fullName?: string;
  };
  email?: string;
  groupNames?: string[];
  [key: string]: unknown;
}

export interface SimpleStudentDto {
  publicId?: string;
  userPublicId?: string;
  name?: string;
  userName?: string;
  fullName?: string;
  displayName?: string;
  studentName?: string;
  user?: {
    name?: string;
    userName?: string;
    fullName?: string;
  };
}

export interface StudentGroupDto {
  id: number;
  name: string;
  description?: string;
}

export type GroupColor = 'blue' | 'sage' | 'ochre' | 'red' | 'slate';

export type ManagedStudentGroup = {
  color?: GroupColor | null;
  publicId: string;
  name: string;
  memberPublicIds: string[];
};

export type StudentGroupDirectory = {
  groups: ManagedStudentGroup[];
  members: MemberDto[];
};

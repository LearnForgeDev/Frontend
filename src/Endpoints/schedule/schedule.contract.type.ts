import type { AttendeeRole, CreateScheduleEventInput } from '@/Services/Scheduling/Scheduling.type';

export interface AttendeeDto {
  userPublicId: string;
  displayName: string;
  role: AttendeeRole;
  avatarUrl: string | null;
}

export interface ScheduleRange {
  fromUtc: string;
  toUtc: string;
  includeAllNonRecurring?: boolean;
  descending?: boolean;
}

export interface ScheduleEventDto {
  id: string;
  schoolPublicId: string;
  isRecurring: boolean;
  seriesId: string | null;
  title: string;
  description: string | null;
  startUtc: string;
  endUtc: string;
  room: string;
  hostUserPublicId: string;
  attendees: AttendeeDto[];
}

export type CreateScheduleEventModel = CreateScheduleEventInput;

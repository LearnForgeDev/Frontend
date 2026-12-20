import type { ScheduleEventDto } from './schedule.contract.type';
export type { AttendeeDto, ScheduleEventDto, CreateScheduleEventModel } from './schedule.contract.type';
import type { ScheduleEvent, Attendee } from '@/Services/Scheduling/Scheduling.type';

export function scheduleEventDtoToEvent(dto: ScheduleEventDto): ScheduleEvent {
  return {
    id: dto.id,
    title: dto.title,
    description: dto.description,
    start: dto.startUtc,
    end: dto.endUtc,
    room: dto.room,
    hostUserPublicId: dto.hostUserPublicId,
    attendees: dto.attendees.map(
      (a): Attendee => ({
        userPublicId: a.userPublicId,
        displayName: a.displayName,
        role: a.role,
        avatarUrl: a.avatarUrl,
      }),
    ),
  };
}

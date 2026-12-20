import { createQueryFnWithRefresh } from '../factory/factory';

import type { ScheduleEventDto, ScheduleRange, CreateScheduleEventModel } from './schedule.contract.type';

const queryFn = createQueryFnWithRefresh();

export const scheduleEndpoints = {
  async listEvents(schoolPublicId: string, range: ScheduleRange): Promise<ScheduleEventDto[]> {
    const path = `/api/ApiSchedule/${schoolPublicId}/events`;
    const response = await queryFn.get<ScheduleEventDto[]>(path, { params: range });
    return response.data;
  },

  async getEvent(schoolPublicId: string, eventId: string): Promise<ScheduleEventDto | null> {
    const path = `/api/ApiSchedule/${schoolPublicId}/events/${encodeURIComponent(eventId)}`;
    const response = await queryFn.get<ScheduleEventDto>(path, {
      validateStatus: status => status === 200 || status === 404,
    });
    if (response.status !== 200 || response.data.schoolPublicId !== schoolPublicId || response.data.id !== eventId) {
      return null;
    }
    return response.data;
  },

  async createEvent(schoolPublicId: string, dto: CreateScheduleEventModel): Promise<ScheduleEventDto> {
    const response = await queryFn.post<ScheduleEventDto>(`/api/ApiSchedule/${schoolPublicId}/events`, dto);
    return response.data;
  },

  async updateEvent(schoolPublicId: string, eventId: string, dto: CreateScheduleEventModel): Promise<ScheduleEventDto> {
    const response = await queryFn.patch<ScheduleEventDto>(`/api/ApiSchedule/${schoolPublicId}/events/${encodeURIComponent(eventId)}`, dto);
    return response.data;
  },

  async deleteEvent(schoolPublicId: string, eventId: string): Promise<void> {
    await queryFn.delete<void>(`/api/ApiSchedule/${schoolPublicId}/events/${encodeURIComponent(eventId)}`);
  },
};

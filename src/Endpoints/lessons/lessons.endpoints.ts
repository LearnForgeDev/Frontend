import { createApiClient, createQueryFnWithRefresh } from '../factory/factory';
import type { Lesson } from '@/Services/Lessons/components/FileManager/FileManager.type';
import type { CreateLessonRequest, UpdateLessonRequest } from './types';

const apiClient = createApiClient({});
const queryFn = createQueryFnWithRefresh();

export const lessonsEndpoints = {
  async uploadCover(schoolPublicId: string, lessonId: string, file: File) {
    const form = new FormData();
    form.append('file', file);
    const { data } = await queryFn.post<{ publicId: string }>(`/api/ApiLessons/${schoolPublicId}/${encodeURIComponent(lessonId)}/covers`, form);
    return data;
  },

  async getCover(schoolPublicId: string, lessonId: string, coverId: string, signal?: AbortSignal) {
    const { data } = await queryFn.get<Blob>(`/api/ApiLessons/${schoolPublicId}/${encodeURIComponent(lessonId)}/covers/${encodeURIComponent(coverId)}`, {
      responseType: 'blob', signal,
    });
    return data;
  },

  async getLessons(schoolPublicId: string): Promise<Lesson[]> {
    const queryKey = [`/api/ApiLessons/${schoolPublicId}/all`];
    const response = await apiClient.fetchQuery({
      queryKey,
      queryFn: () => queryFn.get<Lesson[]>(queryKey[0]),
    });
    return response.data;
  },

  async getLessonById(schoolPublicId: string, lessonId: string): Promise<Lesson> {
    const queryKey = [`/api/ApiLessons/${schoolPublicId}/${lessonId}`];
    const response = await apiClient.fetchQuery({
      queryKey,
      queryFn: () => queryFn.get<Lesson>(queryKey[0]),
    });
    return response.data;
  },

  async createLesson(schoolPublicId: string, body: CreateLessonRequest): Promise<Lesson> {
    const queryKey = [`/api/ApiLessons/${schoolPublicId}`];
    const response = await apiClient.fetchQuery({
      queryKey: [...queryKey, body],
      queryFn: () => queryFn.post<Lesson>(queryKey[0], body),
    });
    return response.data;
  },

  async updateLesson(schoolPublicId: string, lessonId: string, body: UpdateLessonRequest): Promise<Lesson> {
    const response = await queryFn.put<Lesson>(`/api/ApiLessons/${schoolPublicId}/${lessonId}`, body);
    return response.data;
  },

  async deleteLesson(schoolPublicId: string, lessonId: string): Promise<void> {
    const queryKey = [`/api/ApiLessons/${schoolPublicId}/${lessonId}`];
    const response = await apiClient.fetchQuery({
      queryKey,
      queryFn: () => queryFn.delete<void>(queryKey[0]),
    });
    return response.data;
  },
};

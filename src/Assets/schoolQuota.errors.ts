import { isAxiosError } from 'axios';
import { HTTP_STATUS } from '@/Endpoints/factory/factory.const';

function schoolConflict(error: unknown) {
  if (isAxiosError<{ code?: string; quota?: string }>(error) && error.response?.status === HTTP_STATUS.CONFLICT) {
    return error.response.data;
  }
  return undefined;
}

function needsNewReservation(code?: string) {
  return code === 'upload_reservation_expired' || code === 'upload_size_exceeds_reservation';
}

export async function uploadWithReservation<T>(upload: () => Promise<T>): Promise<T> {
  try {
    return await upload();
  } catch (error) {
    if (!needsNewReservation(schoolConflict(error)?.code)) {
      throw error;
    }
    return upload();
  }
}

export function schoolQuotaMessage(error: unknown) {
  const conflict = schoolConflict(error);
  if (needsNewReservation(conflict?.code)) {
    return 'Не удалось зарезервировать место на диске школы. Загрузите файл ещё раз.';
  }
  if (conflict?.code !== 'school_quota_exceeded') {
    return undefined;
  }
  switch (conflict.quota) {
    case 'students':
      return 'В школе нет свободных мест для учеников. Попросите владельца школы увеличить лимит.';
    case 'moderators':
      return 'В школе нет свободных мест для учителей. Попросите владельца школы увеличить лимит.';
    case 'storageBytes':
      return 'На диске школы недостаточно места. Освободите место или попросите владельца школы увеличить лимит.';
    default:
      return undefined;
  }
}

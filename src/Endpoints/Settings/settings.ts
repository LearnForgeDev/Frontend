import { createQueryFnWithRefresh } from '../factory/factory';
import type { CallSettings } from './settings.type';

const client = createQueryFnWithRefresh();
const SETTINGS_PATH = '/api/ApiMeet/settings';

function checkedSettings(settings: CallSettings, schoolPublicId: string) {
  if (settings?.schoolPublicId !== schoolPublicId || typeof settings.allowGifs !== 'boolean') {
    throw new Error('Invalid school call settings');
  }
  return settings;
}

export async function getCallSettings(schoolPublicId: string) {
  const response = await client.get<CallSettings>(SETTINGS_PATH, { params: { schoolPublicId } });
  return checkedSettings(response.data, schoolPublicId);
}

export async function saveCallSettings(settings: CallSettings) {
  const response = await client.put<CallSettings>(SETTINGS_PATH, settings);
  return checkedSettings(response.data, settings.schoolPublicId);
}

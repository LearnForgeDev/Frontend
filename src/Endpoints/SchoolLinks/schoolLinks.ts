import { createQueryFnWithRefresh } from '../factory/factory';
import type { SchoolResourceLink } from './schoolLinks.type';

const client = createQueryFnWithRefresh();
const linksPath = '/api/ApiSchoolLinks';

export async function createSchoolLink(schoolPublicId: string, target: string) {
  return (await client.post<SchoolResourceLink>(linksPath, { schoolPublicId, target })).data;
}

export async function resolveSchoolLink(id: string) {
  return (await client.get<SchoolResourceLink>(`${linksPath}/${encodeURIComponent(id)}`)).data;
}

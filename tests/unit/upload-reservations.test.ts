import { beforeEach, expect, it, vi } from 'vitest';
import { schoolQuotaMessage } from '@/Assets/schoolQuota.errors';
import { filesEndpoints } from '@/Endpoints/files/files.endpoints';

const post = vi.hoisted(() => vi.fn());
vi.mock('@/Endpoints/factory/factory', () => ({
  createApiClient: () => ({}),
  createQueryFnWithRefresh: () => ({ post }),
}));
vi.mock('@/Endpoints/files/md5.utils', () => ({ calculateContentMd5Base64: async () => 'checksum' }));

const file = new File(['image'], 'image.png', { type: 'image/png' });
const first = { data: { uploadUrl: 'first', storageKey: 'old' } };
const second = { data: { uploadUrl: 'second', storageKey: 'new' } };
const metadata = { fileName: file.name, sizeBytes: file.size, mimeType: file.type };
const presign = { ...metadata, contentMd5: 'checksum', bucketType: 'files' };
const base = '/api/ApiFiles/school/direct-upload/';

function refused(code: string, status = 409) {
  return { isAxiosError: true, response: { status, data: { code, quota: 'storageBytes' } } };
}

beforeEach(() => {
  post.mockReset();
  vi.spyOn(filesEndpoints, 'uploadFileDirect').mockResolvedValue(undefined);
});

it.each(['upload_reservation_expired', 'upload_size_exceeds_reservation'])('obtains a new URL and repeats the transfer on %s', async code => {
  post.mockResolvedValueOnce(first).mockRejectedValueOnce(refused(code))
    .mockResolvedValueOnce(second).mockResolvedValueOnce({ data: { publicId: 'published' } });
  await expect(filesEndpoints.uploadFileDirectPipeline('school', file)).resolves.toEqual({ publicId: 'published' });
  expect(post.mock.calls).toEqual([
    [base + 'presign', presign],
    [base + 'complete', { ...metadata, storageKey: 'old' }],
    [base + 'presign', presign],
    [base + 'complete', { ...metadata, storageKey: 'new' }],
  ]);
  expect(vi.mocked(filesEndpoints.uploadFileDirect).mock.calls).toEqual([
    ['first', file, file.type, 'checksum', undefined, undefined],
    ['second', file, file.type, 'checksum', undefined, undefined],
  ]);
});

it('stops after one new reservation and offers manual retry', async () => {
  const expiry = refused('upload_reservation_expired');
  post.mockResolvedValueOnce(first).mockRejectedValueOnce(expiry)
    .mockResolvedValueOnce(second).mockRejectedValueOnce(expiry);
  await expect(filesEndpoints.uploadFileDirectPipeline('school', file)).rejects.toBe(expiry);
  expect(post).toHaveBeenCalledTimes(4);
  expect(schoolQuotaMessage(expiry)).toContain('Загрузите файл ещё раз');
});

it('honors cancellation before requesting another reservation', async () => {
  const controller = new AbortController();
  post.mockResolvedValueOnce(first).mockImplementationOnce(async () => {
    controller.abort();
    throw refused('upload_reservation_expired');
  });
  const result = filesEndpoints.uploadFileDirectPipeline('school', file, file.name, 'files', [], [], undefined, controller.signal);
  await expect(result).rejects.toMatchObject({ name: 'AbortError' });
  expect(post).toHaveBeenCalledTimes(2);
});

it.each([refused('school_quota_exceeded'), refused('other_conflict'), refused('upload_reservation_expired', 400), new Error('offline')])('does not repeat ambiguous or unrelated failed writes', async error => {
  post.mockResolvedValueOnce(first).mockRejectedValueOnce(error);
  await expect(filesEndpoints.uploadFileDirectPipeline('school', file)).rejects.toBe(error);
  expect(post).toHaveBeenCalledTimes(2);
  expect(filesEndpoints.uploadFileDirect).toHaveBeenCalledOnce();
});

it('keeps unrelated conflicts and invalid sizes on their usual error paths', () => {
  expect(schoolQuotaMessage(refused('other_conflict'))).toBeUndefined();
  expect(schoolQuotaMessage(refused('school_quota_exceeded', 400))).toBeUndefined();
});

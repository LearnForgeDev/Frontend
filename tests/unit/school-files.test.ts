import { createElement } from 'react';
import type { ReactNode } from 'react';
import { act, cleanup, fireEvent, render, renderHook, screen, waitFor, within } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { AxiosError } from 'axios';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import ApplicationProvider from '@/Assets/Components/ApplicationProvider/ApplicationProvider';
import type { ApiFile } from '@/Endpoints';
import { REQUEST_ERROR_MESSAGES } from '@/Endpoints/factory/factory.const';
import { useGlobalNotificationStore } from '@/Storage/globalNotificationStore';
import { useFiles } from '@/Services/Schools/FilesPage/hooks/useFiles';
import FilesList from '@/Services/Schools/FilesPage/components/FilesList';
import FilesWorkspace from '@/Services/Schools/FilesPage/components/FilesWorkspace';

const mocks = vi.hoisted(() => ({ listFiles: vi.fn(), deleteFile: vi.fn(), uploadFileDirectPipeline: vi.fn() }));
vi.mock('@/Endpoints', () => ({ filesEndpoints: mocks }));
const quota = vi.hoisted(() => ({ get: vi.fn(), owner: false }));
vi.mock('@/Endpoints/Subscriptions/subscriptions', () => ({ getSubscription: quota.get }));
vi.mock('@/Services/AppShell/hooks/useCurrentSchool', () => ({
  useCurrentSchool: () => ({ school: { schoolPublicId: 'school' }, capabilities: { canManageSchool: quota.owner } }),
}));

function denied() {
  const error = new AxiosError('forbidden');
  error.status = 403;
  return error;
}

function makeScope() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false, gcTime: 0 } } });
  const wrapper = ({ children }: { children: ReactNode }) => createElement(QueryClientProvider, { client }, createElement(ApplicationProvider, { children }));
  return { client, wrapper };
}

function renderList(state: Pick<ReturnType<typeof useFiles>, 'files' | 'isLoading' | 'isError' | 'isSuccess' | 'errorMessage' | 'retryFiles'>) {
  return render(createElement(FilesList, {
    ...state, isLibraryEmpty: state.isSuccess && state.files.length === 0, search: '', filterType: 'all',
    viewMode: 'grid', handleOpenPreview: vi.fn(),
    handleDownloadFile: vi.fn(), setDeleteConfirmFile: vi.fn(),
  }));
}

beforeEach(() => {
  quota.owner = false;
  quota.get.mockReset();
  mocks.listFiles.mockReset();
});
afterEach(() => cleanup());

it('loads storage independently and refreshes the remaining space after upload and deletion', async () => {
  quota.owner = true;
  const limits = { storageBytes: 1_000_000_000 };
  const usage = { storageBytes: 750_000_000, reservedBytes: 50_000_000 };
  quota.get.mockResolvedValueOnce({ error: { code: 'failed' } })
    .mockResolvedValueOnce({ data: { limits, usage } })
    .mockResolvedValueOnce({ data: { limits, usage: { ...usage, storageBytes: 960_000_000 } } })
    .mockResolvedValue({ data: { limits, usage: { storageBytes: 0, reservedBytes: 0 } } });
  mocks.listFiles.mockResolvedValue([{ publicId: 'old', fileName: 'lesson.txt', sizeBytes: 12, uploadedAt: '2026-12-05' }]);
  mocks.uploadFileDirectPipeline.mockResolvedValue({});
  const { wrapper } = makeScope();
  render(createElement(FilesWorkspace, { schoolPublicId: 'school' }), { wrapper });
  await screen.findByText('lesson.txt');
  fireEvent.click(await screen.findByRole('button', { name: 'Обновить лимит' }));
  const disk = await screen.findByRole('meter', { name: 'Диск школы' });
  expect(disk.getAttribute('aria-valuenow')).toBe('80');
  expect(disk.getAttribute('aria-valuetext')).toBe('800 МБ из 1 ГБ. Свободно 200 МБ');
  fireEvent.click(screen.getByRole('button', { name: 'Как учитывается место на диске' }));
  const details = screen.getByRole('dialog', { name: 'Место на диске школы' });
  expect(within(details).getByText('750 МБ')).toBeTruthy();
  expect(within(details).getByText('50 МБ')).toBeTruthy();
  expect(within(details).getByText('200 МБ')).toBeTruthy();
  fireEvent.keyDown(details, { key: 'Escape' });
  await waitFor(() => expect(details.isConnected).toBe(false));
  expect(quota.get).toHaveBeenCalledWith('school', expect.anything());
  fireEvent.drop(screen.getByTestId('files-dropzone'), { dataTransfer: { files: [new File(['data'], 'new.txt')] } });
  await waitFor(() => expect(disk.getAttribute('aria-valuenow')).toBe('100'));
  expect(disk.getAttribute('aria-valuetext')).toBe('1,01 ГБ из 1 ГБ. Свободно 0 Б');
  fireEvent.click(screen.getByTestId('file-delete'));
  fireEvent.click(screen.getByTestId('file-delete-confirm'));
  await waitFor(() => expect(disk.getAttribute('aria-valuenow')).toBe('0'));
  expect(disk.getAttribute('aria-valuetext')).toBe('0 Б из 1 ГБ. Свободно 1 ГБ');
});

it('keeps sub-percent school disk usage visible without rounding it to zero', async () => {
  quota.owner = true;
  const limits = { storageBytes: 5_000_000_000 };
  const usage = { storageBytes: 1_880_000, reservedBytes: 0 };
  quota.get.mockResolvedValue({ data: { limits, usage } });
  mocks.listFiles.mockResolvedValue([]);
  const { wrapper } = makeScope();
  render(createElement(FilesWorkspace, { schoolPublicId: 'school' }), { wrapper });
  const disk = await screen.findByRole('meter', { name: 'Диск школы' });
  expect(disk.getAttribute('aria-valuenow')).toBe('0.0376');
  expect(disk.getAttribute('aria-valuetext')).toBe('1,88 МБ из 5 ГБ. Свободно ≈ 5 ГБ');
  expect(screen.getByText('1,88 МБ')).toBeTruthy();
});

it('keeps the subscription private when the user cannot manage the school', async () => {
  mocks.listFiles.mockResolvedValue([]);
  const { wrapper } = makeScope();
  render(createElement(FilesWorkspace, { schoolPublicId: 'school' }), { wrapper });
  await screen.findByText('Файлы не найдены');
  expect(screen.getByText(/Лимит диска можно уточнить/)).toBeTruthy();
  expect(screen.queryByRole('meter')).toBeNull();
  expect(quota.get).not.toHaveBeenCalled();
});

function renderUploads(firstError: Error) {
  mocks.listFiles.mockResolvedValue([]);
  mocks.uploadFileDirectPipeline.mockRejectedValueOnce(firstError).mockResolvedValue({});
  const { wrapper } = makeScope();
  render(createElement(FilesWorkspace, { schoolPublicId: 'school' }), { wrapper });
}

it.each([
  { id: 'files-input', error: new Error('offline'), status: 'Не удалось загрузить файл.' },
  { id: 'files-camera-input', error: new DOMException('Cancelled', 'AbortError'), status: 'Загрузка отменена' },
])('allows retrying the same file on $id without reloading', async ({ id, error, status }) => {
  renderUploads(error);
  const input = screen.getByTestId<HTMLInputElement>(id);
  const photo = new File(['image'], 'photo.png', { type: 'image/png' });
  for (const outcome of [status, 'Загружено']) {
    Object.defineProperty(input, 'value', { value: photo.name, writable: true });
    fireEvent.change(input, { target: { files: [photo] } });
    expect(input.value).toBe('');
    await screen.findByText(outcome);
  }
  expect(mocks.uploadFileDirectPipeline).toHaveBeenCalledTimes(2);
  expect(mocks.uploadFileDirectPipeline.mock.calls[1][1]).toBe(photo);
});

it.each(['picker', 'drop'])('keeps the remaining %s files after the first upload is cancelled', async source => {
  renderUploads(new DOMException('Cancelled', 'AbortError'));
  const first = new File(['a'], 'first.txt');
  const second = new File(['b'], 'second.txt');
  const selection = [first, second];
  if (source === 'picker') {
    const input = screen.getByTestId<HTMLInputElement>('files-input');
    expect(input.multiple).toBe(true);
    fireEvent.change(input, { target: { files: selection } });
  } else {
    fireEvent.drop(screen.getByTestId('files-dropzone'), { dataTransfer: { files: selection } });
  }
  selection.length = 0;
  await screen.findByText('Загрузка отменена');
  await screen.findByText('Загружено');
  expect(mocks.uploadFileDirectPipeline.mock.calls[0][1]).toBe(first);
  expect(mocks.uploadFileDirectPipeline.mock.calls[1][1]).toBe(second);
});

it('does not show a disabled cached failure or report an idle list as empty', async () => {
  const { client, wrapper } = makeScope();
  await client.fetchQuery({ queryKey: ['files', '', 'files'], queryFn: async () => {
    throw denied();
  } }).catch(() => undefined);
  const { result } = renderHook(() => useFiles(''), { wrapper });
  expect(mocks.listFiles).not.toHaveBeenCalled();
  expect(result.current.isError).toBe(false);
  expect(result.current.isSuccess).toBe(false);
  renderList(result.current);
  expect(screen.queryByRole('alert')).toBeNull();
  expect(screen.queryByText('Файлы не найдены')).toBeNull();
});

it('reports denied access separately from connection failure and retries the same scope explicitly', async () => {
  mocks.listFiles.mockRejectedValueOnce(denied()).mockResolvedValueOnce([]);
  const { wrapper } = makeScope();
  const { result } = renderHook(() => useFiles('school', 'files'), { wrapper });
  await waitFor(() => expect(result.current.isError).toBe(true));
  expect(result.current.errorMessage).toBe(REQUEST_ERROR_MESSAGES.forbidden);
  const view = renderList(result.current);
  expect(screen.getByRole('alert').textContent).toContain(REQUEST_ERROR_MESSAGES.forbidden);
  expect(screen.queryByText(/Проверьте соединение/)).toBeNull();
  fireEvent.click(screen.getByRole('button', { name: 'Повторить' }));
  await waitFor(() => expect(result.current.isSuccess).toBe(true));
  expect(mocks.listFiles.mock.calls).toEqual([['school', 'files'], ['school', 'files']]);
  view.unmount();
  renderList(result.current);
  expect(screen.queryByRole('alert')).toBeNull();
  expect(screen.getByText('Файлы не найдены')).toBeTruthy();
});

it('suggests uploading when the school has no files, even with an active search', async () => {
  mocks.listFiles.mockResolvedValueOnce([]);
  const { wrapper } = makeScope();
  render(createElement(FilesWorkspace, { schoolPublicId: 'school' }), { wrapper });
  await screen.findByText('Файлы не найдены');
  fireEvent.change(screen.getByPlaceholderText('Поиск файлов...'), { target: { value: 'урок' } });
  expect(screen.getByText('В школе пока нет файлов. Нажмите «Загрузить файл», чтобы добавить первый.')).toBeTruthy();
});

it('suggests changing the active filters when they hide existing files', async () => {
  const file: ApiFile = {
    publicId: 'file-1', fileName: 'Урок.pdf', sizeBytes: 12, uploadedAt: '2026-12-05T12:00:00Z', storageKey: 'lesson',
  };
  mocks.listFiles.mockResolvedValueOnce([file]);
  const { wrapper } = makeScope();
  render(createElement(FilesWorkspace, { schoolPublicId: 'school' }), { wrapper });
  await screen.findByText(file.fileName);
  const search = screen.getByPlaceholderText('Поиск файлов...');
  const type = screen.getByRole('combobox', { name: 'Тип файла' });

  fireEvent.mouseDown(type);
  fireEvent.click(screen.getByRole('option', { name: 'Изображения' }));
  expect(screen.getByText('Выберите другой тип файла или «Все форматы».')).toBeTruthy();
  expect(screen.queryByText(/Загрузите файлы|Загрузить файл/)).toBeNull();

  fireEvent.change(search, { target: { value: 'урок' } });
  expect(screen.getByText('Измените поисковый запрос или выберите «Все форматы».')).toBeTruthy();
  fireEvent.mouseDown(type);
  fireEvent.click(screen.getByRole('option', { name: 'Все форматы' }));
  expect(screen.getByText(file.fileName)).toBeTruthy();

  fireEvent.change(search, { target: { value: 'задача' } });
  expect(screen.getByText('Попробуйте изменить поисковый запрос.')).toBeTruthy();
});

it('reports an actual transport failure only after the request fails', async () => {
  let reject: (error: AxiosError) => void = () => undefined;
  mocks.listFiles.mockImplementation(() => new Promise((_resolve, fail) => {
    reject = fail;
  }));
  const { wrapper } = makeScope();
  const { result } = renderHook(() => useFiles('school'), { wrapper });
  expect(result.current.isLoading).toBe(true);
  expect(result.current.errorMessage).toBeNull();
  renderList(result.current);
  expect(screen.getByRole('status', { name: 'Загружаем файлы' })).toBeTruthy();
  expect(screen.queryByRole('alert')).toBeNull();
  await act(async () => reject(new AxiosError('Network Error', 'ERR_NETWORK')));
  await waitFor(() => expect(result.current.isError).toBe(true));
  expect(result.current.errorMessage).toBe(REQUEST_ERROR_MESSAGES.unavailable);
});

it('shows loading instead of a cached error while a real retry is pending', async () => {
  const { wrapper } = makeScope();
  mocks.listFiles.mockRejectedValueOnce(denied());
  const first = renderHook(() => useFiles('school'), { wrapper });
  await waitFor(() => expect(first.result.current.isError).toBe(true));
  let resolve: (files: ApiFile[]) => void = () => undefined;
  mocks.listFiles.mockImplementation(() => new Promise<ApiFile[]>(done => {
    resolve = done;
  }));
  act(() => first.result.current.retryFiles());
  await waitFor(() => expect(first.result.current.isLoading).toBe(true));
  expect(first.result.current.isError).toBe(false);
  expect(first.result.current.errorMessage).toBeNull();
  await act(async () => resolve([]));
  await waitFor(() => expect(first.result.current.isSuccess).toBe(true));
});

it('keeps existing files usable and gives a storage action after a rejected upload', async () => {
  const { wrapper } = makeScope();
  const data = { code: 'school_quota_exceeded', quota: 'storageBytes' };
  mocks.listFiles.mockResolvedValue([{ publicId: 'old', fileName: 'lesson.txt', sizeBytes: 12, uploadedAt: '2026-12-05T12:00:00Z' }]);
  mocks.uploadFileDirectPipeline.mockRejectedValueOnce({ isAxiosError: true, response: { status: 409, data } });
  render(createElement(FilesWorkspace, { schoolPublicId: 'school' }), { wrapper });
  await screen.findByText('lesson.txt');
  fireEvent.drop(screen.getByTestId('files-dropzone'), { dataTransfer: { files: [new File(['data'], 'failed.txt')] } });
  const reason = await screen.findByText(/диске школы.*увеличить лимит/);
  expect(useGlobalNotificationStore.getState().notifications.at(-1)?.subtitle).toBe(reason.textContent);
  expect(within(screen.getByTestId('file-old')).getByTestId('file-download')).toBeTruthy();
  expect(mocks.uploadFileDirectPipeline).toHaveBeenCalledOnce();
  useGlobalNotificationStore.getState().clearNotifications();
});

it('retains the right filename during cancel and Escape, even after reopening during exit', () => {
  vi.useFakeTimers();
  try {
    const { client, wrapper } = makeScope();
    const files: ApiFile[] = ['первый.txt', 'второй.txt'].map((fileName, index) => ({
      publicId: `file-${index}`, fileName, sizeBytes: 12, uploadedAt: '2026-12-05T12:00:00Z', storageKey: fileName,
    }));
    client.setQueryData(['files', 'school', 'files'], files);
    render(createElement(FilesWorkspace, { schoolPublicId: 'school' }), { wrapper });
    const first = within(screen.getByTestId(`file-${files[0].publicId}`)).getByTestId('file-delete');
    const second = within(screen.getByTestId(`file-${files[1].publicId}`)).getByTestId('file-delete');
    first.focus();
    fireEvent.click(first);
    const dialog = screen.getByRole('dialog', { name: 'Удаление файла' });
    act(() => {
      vi.runOnlyPendingTimers();
    });

    fireEvent.click(within(dialog).getByTestId('file-delete-cancel'));
    expect(dialog.isConnected).toBe(true);
    expect(within(dialog).getByText(files[0].fileName)).toBeTruthy();
    expect(document.activeElement).toBe(first);
    second.focus();
    fireEvent.click(second);
    expect(within(dialog).getByText(files[1].fileName)).toBeTruthy();
    expect(within(dialog).queryByText(files[0].fileName)).toBeNull();
    act(() => {
      vi.runOnlyPendingTimers();
    });

    fireEvent.keyDown(dialog, { key: 'Escape' });
    expect(dialog.isConnected).toBe(true);
    expect(within(dialog).getByText(files[1].fileName)).toBeTruthy();
    act(() => {
      vi.runOnlyPendingTimers();
    });
    expect(dialog.isConnected).toBe(false);
    expect(document.activeElement).toBe(second);
    expect(mocks.deleteFile).not.toHaveBeenCalled();
  } finally {
    vi.useRealTimers();
  }
});

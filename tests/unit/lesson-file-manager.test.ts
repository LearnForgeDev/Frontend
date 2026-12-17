vi.mock('@/Services/Schools/hooks/useSchoolId', () => ({ useSchoolId: () => 'school' }));
import { useGlobalContext } from '@/Storage/useGlobalContext/useGlobalContext';
import { makeIdentity } from '@/Services/Auth/sessionRefresh.testSupport';
import { createElement } from 'react';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import type { Lesson } from '@/Services/Lessons/components/FileManager/FileManager.type';
import { LessonsProvider } from '@/Services/Lessons/components/LessonsProvider/LessonsProvider';
import { useLessonsContext } from '@/Storage/LessonsContext/LessonsContext';
import FileManager from '@/Services/Lessons/components/FileManager/FileManager';

const endpoints = vi.hoisted(() => ({ getLessons: vi.fn(), createLesson: vi.fn(), deleteLesson: vi.fn(), upload: vi.fn(), deleteFile: vi.fn(), listFiles: vi.fn(), notify: vi.fn() }));
vi.mock('@/Endpoints', () => ({
  lessonsEndpoints: endpoints,
  filesEndpoints: { ...endpoints, uploadFileMultipart: endpoints.upload },
}));
vi.mock('@/Assets/Hooks/useNotification/useNotification', () => ({ useNotification: () => ({ createNotification: endpoints.notify }) }));
const clients = new Set<QueryClient>();
let lessons: Lesson[];

function ContextState() {
  const { selectedItemId, search, view } = useLessonsContext();
  return createElement('output', { 'data-testid': 'lesson-state' }, JSON.stringify({ selectedItemId, search, view }));
}

function renderManager() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false, gcTime: 0 } } });
  clients.add(client);
  const onOpenLesson = vi.fn();
  render(createElement(QueryClientProvider, { client }, createElement(MemoryRouter, { initialEntries: ['/app/lessons'] },
    createElement(Routes, null, createElement(Route, {
      path: '/app/lessons',
      element: createElement(LessonsProvider, null, createElement(ContextState), createElement(FileManager, { onOpenLesson })),
    })),
  )));
  return { onOpenLesson };
}

function managerRoot(): HTMLElement {
  const root = screen.getByRole('grid', { name: 'Список файлов' }).parentElement;
  if (!root) {
    throw new Error('The lesson manager root is missing');
  }
  return root;
}

beforeEach(() => {
  vi.resetAllMocks();
  useGlobalContext.getState().auth.setUser({ ...makeIdentity(), activeSchoolPublicId: 'school' });
  lessons = [
    { id: 'algebra', publicId: 'algebra', title: 'Алгебра' },
    { id: 'geometry', publicId: 'geometry', title: 'Геометрия' },
  ];
  endpoints.getLessons.mockImplementation(async () => lessons);
  endpoints.deleteLesson.mockImplementation(async (_school: string, id: string) => {
    lessons = lessons.filter(lesson => lesson.id !== id);
  });
  endpoints.upload.mockResolvedValue({ publicId: 'uploaded' });
  endpoints.createLesson.mockResolvedValue({ id: 'created', publicId: 'created', title: 'Новая статья' });
});

afterEach(() => {
  cleanup();
  sessionStorage.clear();
  useGlobalContext.getState().auth.logout();
  clients.forEach(client => client.clear());
  clients.clear();
});

it('keeps keyboard selection, opening and deletion scoped to the active school', async () => {
  const callbacks = renderManager();
  await screen.findByRole('button', { name: 'Статья: Алгебра' });
  const root = managerRoot();
  fireEvent.keyDown(root, { key: 'ArrowRight' });
  expect(screen.getByTestId('lesson-state').textContent).toContain('algebra');
  fireEvent.keyDown(root, { key: 'ArrowDown' });
  expect(screen.getByTestId('lesson-state').textContent).toContain('algebra');
  fireEvent.keyDown(root, { key: 'ArrowRight' });
  expect(screen.getByTestId('lesson-state').textContent).toContain('geometry');
  fireEvent.keyDown(root, { key: 'Enter' });
  expect(callbacks.onOpenLesson).toHaveBeenCalledWith('geometry', 'Геометрия');
  fireEvent.keyDown(root, { key: 'Delete' });
  expect(screen.getByText('Удалить элемент?')).toBeTruthy();
  fireEvent.click(screen.getByRole('button', { name: /^Удалить$/ }));
  await waitFor(() => expect(endpoints.deleteLesson).toHaveBeenCalledWith('school', 'geometry'));
  await waitFor(() => expect(screen.queryByRole('button', { name: 'Статья: Геометрия' })).toBeNull());
  expect(screen.getByTestId('lesson-state').textContent).toContain('"selectedItemId":null');
});

it('debounces search, clears it with Escape and preserves opening in list view', async () => {
  const callbacks = renderManager();
  await screen.findByRole('button', { name: 'Статья: Алгебра' });
  fireEvent.change(screen.getByPlaceholderText('Поиск статей...'), { target: { value: 'АЛГ' } });
  await waitFor(() => expect(screen.queryByRole('button', { name: 'Статья: Геометрия' })).toBeNull());
  expect(screen.getByTestId('lesson-state').textContent).toContain('АЛГ');
  fireEvent.keyDown(managerRoot(), { key: 'Escape' });
  await screen.findByRole('button', { name: 'Статья: Геометрия' });
  expect(screen.getByPlaceholderText('Поиск статей...')).toHaveProperty('value', '');
  fireEvent.click(screen.getByRole('button', { name: /^Список$/ }));
  fireEvent.doubleClick(screen.getByRole('button', { name: 'Статья: Алгебра, статус: черновик' }));
  expect(callbacks.onOpenLesson).toHaveBeenCalledWith('algebra', 'Алгебра');
  fireEvent.click(screen.getByRole('button', { name: 'Сортировка по возрастанию' }));
  expect(screen.getByRole('button', { name: 'Сортировка по убыванию' })).toBeTruthy();
});

it('uploads supported dropped files sequentially and refreshes only after their completion', async () => {
  renderManager();
  await screen.findByRole('button', { name: 'Статья: Алгебра' });
  const image = new File(['image'], 'image.PNG', { type: 'image/png' });
  const document = new File(['document'], 'lesson.docx');
  fireEvent.drop(managerRoot(), { dataTransfer: { files: [image, new File(['ignored'], 'program.exe'), document] } });
  await waitFor(() => expect(endpoints.upload).toHaveBeenCalledTimes(2));
  expect(endpoints.upload).toHaveBeenNthCalledWith(1, 'school', image, undefined, undefined, 'lessons');
  expect(endpoints.upload).toHaveBeenNthCalledWith(2, 'school', document, undefined, undefined, 'lessons');
  await waitFor(() => expect(endpoints.getLessons).toHaveBeenCalledTimes(2));
  expect(screen.queryByText('Загрузка файлов...')).toBeNull();
  fireEvent.drop(managerRoot(), { dataTransfer: { files: [] } });
  expect(endpoints.upload).toHaveBeenCalledTimes(2);
});

it('recovers a failed list through retry and leaves failed uploads out of the confirmed list', async () => {
  endpoints.getLessons.mockRejectedValueOnce(new Error('offline'));
  renderManager();
  await screen.findByRole('alert');
  fireEvent.click(screen.getByRole('button', { name: 'Повторить' }));
  await screen.findByRole('button', { name: 'Статья: Алгебра' });
  endpoints.upload.mockRejectedValueOnce(new Error('storage failed'));
  fireEvent.drop(managerRoot(), { dataTransfer: { files: [new File(['data'], 'failed.pdf')] } });
  await waitFor(() => expect(endpoints.upload).toHaveBeenCalledOnce());
  await waitFor(() => expect(screen.queryByText('Загрузка файлов...')).toBeNull());
  expect(endpoints.getLessons).toHaveBeenCalledTimes(2);
  expect(screen.getByRole('button', { name: 'Статья: Алгебра' })).toBeTruthy();
});

it('creates a lesson only after its initial document is uploaded and opens the server identity', async () => {
  const callbacks = renderManager();
  await screen.findByRole('button', { name: 'Статья: Алгебра' });
  fireEvent.click(screen.getByRole('button', { name: 'Создать новую статью' }));
  await waitFor(() => expect(callbacks.onOpenLesson).toHaveBeenCalledWith('created', 'Новая статья'));
  expect(endpoints.createLesson).toHaveBeenCalledWith('school', { title: 'Новая статья', description: '', lessonJsonFilePublicId: 'uploaded' });
  expect(endpoints.upload.mock.invocationCallOrder[0]).toBeLessThan(endpoints.createLesson.mock.invocationCallOrder[0] ?? 0);
  expect(endpoints.notify).toHaveBeenCalledWith('Статья успешно создана', undefined, 'success');
});

it('removes only a fresh rejected article upload and lets the next attempt start cleanly', async () => {
  const callbacks = renderManager();
  await screen.findByRole('button', { name: 'Статья: Алгебра' });
  endpoints.createLesson.mockRejectedValueOnce({ isAxiosError: true, response: { status: 400 } });
  const button = screen.getByRole('button', { name: 'Создать новую статью' });
  fireEvent.click(button);
  fireEvent.click(button);
  await waitFor(() => expect(endpoints.notify).toHaveBeenCalledOnce());
  expect(endpoints.deleteFile).toHaveBeenCalledWith('school', 'uploaded');
  expect(endpoints.upload).toHaveBeenCalledOnce();
  fireEvent.click(button);
  await waitFor(() => expect(callbacks.onOpenLesson).toHaveBeenCalledOnce());
  expect(endpoints.upload).toHaveBeenCalledTimes(2);
});

it('recovers the committed article by file ID after losing the create response', async () => {
  const callbacks = renderManager();
  await screen.findByRole('button', { name: 'Статья: Алгебра' });
  endpoints.createLesson.mockRejectedValueOnce(new Error('timeout'));
  const button = screen.getByRole('button', { name: 'Создать новую статью' });
  fireEvent.click(button);
  await waitFor(() => expect(endpoints.notify).toHaveBeenCalledOnce());
  lessons = [...lessons, { id: 'existing', publicId: 'existing', title: 'Статья',
    lessonJsonFile: { publicId: 'uploaded', fileName: 'lesson', storageKey: 'key' } }];
  fireEvent.click(button);
  await waitFor(() => expect(callbacks.onOpenLesson).toHaveBeenCalledWith('existing', 'Статья'));
  expect(endpoints.upload).toHaveBeenCalledOnce();
  expect(endpoints.createLesson).toHaveBeenCalledOnce();
  expect(endpoints.deleteFile).not.toHaveBeenCalled();
});

it('reuses an unclaimed document only after a successful check and explicit confirmation', async () => {
  const callbacks = renderManager();
  await screen.findByRole('button', { name: 'Статья: Алгебра' });
  endpoints.createLesson.mockRejectedValueOnce({ isAxiosError: true, response: { status: 400 } });
  endpoints.deleteFile.mockRejectedValueOnce(new Error('offline'));
  vi.spyOn(Storage.prototype, 'setItem').mockImplementationOnce(() => {
    throw new Error('Storage full');
  });
  const button = screen.getByRole('button', { name: 'Создать новую статью' });
  fireEvent.click(button);
  await waitFor(() => expect(endpoints.notify).toHaveBeenCalledOnce());
  const file: File = endpoints.upload.mock.calls[0][1];
  endpoints.listFiles.mockRejectedValueOnce(new Error('offline'))
    .mockResolvedValue([{ publicId: 'uploaded', fileName: file.name, sizeBytes: file.size }]);
  fireEvent.click(button);
  await waitFor(() => expect(endpoints.notify).toHaveBeenCalledTimes(2));
  const confirm = vi.spyOn(window, 'confirm').mockReturnValueOnce(false).mockReturnValue(true);
  fireEvent.click(button);
  await waitFor(() => expect(confirm).toHaveBeenCalledOnce());
  expect(endpoints.createLesson).toHaveBeenCalledOnce();
  fireEvent.click(button);
  await waitFor(() => expect(callbacks.onOpenLesson).toHaveBeenCalledOnce());
  expect(endpoints.upload).toHaveBeenCalledOnce();
  expect(endpoints.createLesson).toHaveBeenCalledTimes(2);
  expect(endpoints.deleteFile).toHaveBeenCalledOnce();
});

it('replaces a missing upload and never deletes after an uncertain response', async () => {
  const callbacks = renderManager();
  await screen.findByRole('button', { name: 'Статья: Алгебра' });
  endpoints.createLesson.mockRejectedValueOnce({ isAxiosError: true, response: { status: 500 } });
  endpoints.listFiles.mockResolvedValueOnce([]);
  const button = screen.getByRole('button', { name: 'Создать новую статью' });
  fireEvent.click(button);
  await waitFor(() => expect(endpoints.notify).toHaveBeenCalledOnce());
  endpoints.upload.mockResolvedValueOnce({ publicId: 'replacement' });
  fireEvent.click(button);
  await waitFor(() => expect(callbacks.onOpenLesson).toHaveBeenCalledOnce());
  expect(endpoints.createLesson).toHaveBeenLastCalledWith('school', expect.objectContaining({ lessonJsonFilePublicId: 'replacement' }));
  expect(endpoints.deleteFile).not.toHaveBeenCalled();
});

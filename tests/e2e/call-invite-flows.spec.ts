import { randomUUID } from 'node:crypto';
import type { JitsiMeetExternalAPIOptions } from '../../src/Services/Schools/CallsPage/CallsPage.type';
import { test, expect } from './fixtures';
import { SCHOOL_ID, SCHOOL_PATH } from './core.const';

test('CALL-07: недоступный клиент конференции показывает ошибку и допускает повтор', async ({ actors }) => {
  const { page } = await actors('teacher');
  const room = randomUUID();
  const token = page.waitForResponse(response => response.url().endsWith('/api/ApiMeet/token') && response.request().method() === 'POST');
  await page.goto(`${SCHOOL_PATH}/calls?room=${room}`);
  expect((await token).ok()).toBe(true);
  await expect(page.getByText('Не удалось войти в звонок', { exact: true })).toBeVisible();
  await expect(page.getByTestId('call-invite-open')).toHaveCount(0);
  const retried = page.waitForResponse(response => response.url().endsWith('/api/ApiMeet/token') && response.request().method() === 'POST');
  await page.getByTestId('call-retry').click();
  expect((await retried).ok()).toBe(true);
  await expect(page.getByText('Не удалось войти в звонок', { exact: true })).toBeVisible();
  await page.getByTestId('call-close').click();
  await expect(page.getByText('Звонок не выбран', { exact: true })).toBeVisible();
});

test('CALL-09: приглашение до входа преподавателя оставляет ученика в ожидании', async ({ actors }) => {
  const teacher = await actors('teacher');
  const student = await actors('student');
  const room = randomUUID();
  const request = { schoolPublicId: SCHOOL_ID, room };
  const teacherToken = await teacher.page.request.post('/api/ApiMeet/token', { data: request });
  expect(teacherToken.ok()).toBe(true);
  const admission = student.page.waitForResponse(response => response.url().endsWith('/api/ApiMeet/token'));
  await student.page.goto(`${SCHOOL_PATH}/calls?room=${room}`);
  expect((await admission).status()).toBe(409);
  await expect(student.page.getByText('Ждём преподавателя', { exact: true })).toBeVisible();
  await expect(student.page.locator('iframe')).toHaveCount(0);
  await expect(student.page.getByRole('button', { name: 'Открыть быстрый чат' })).toHaveCount(0);
  await student.page.getByRole('button', { name: 'Прекратить ожидание' }).click();
  await expect(student.page.getByText('Звонок не выбран', { exact: true })).toBeVisible();
});

function installConferenceStub() {
  let joins = 0;
  Object.defineProperty(window, 'JitsiMeetExternalAPI', {
    value: class {
      constructor(_domain: string, { parentNode, jwt, configOverwrite }: JitsiMeetExternalAPIOptions) {
        const payload = jwt.split('.')[1].replace(/-/g, '+').replace(/_/g, '/');
        parentNode.dataset.joinCount = String(++joins);
        parentNode.dataset.screenSharing = JSON.parse(atob(payload)).context.features['screen-sharing'];
        parentNode.dataset.toolbarOverride = String('toolbarButtons' in configOverwrite);
      }

      addEventListener(event: string, listener: (event: { id: string }) => void) {
        if (event === 'videoConferenceJoined') {
          listener({ id: 'local' });
        }
      }

      executeCommand = () => undefined;
      dispose = () => undefined;
    },
  });
}

test('CALL-10: student reconnects with permission in a fresh Jitsi token after teacher approval', async ({ actors }) => {
  const teacher = await actors('teacher');
  const student = await actors('student');
  await teacher.page.addInitScript(installConferenceStub);
  await student.page.addInitScript(installConferenceStub);
  const room = randomUUID();
  const path = `${SCHOOL_PATH}/calls?room=${room}`;
  const joined = teacher.page.waitForResponse(response => response.url().endsWith('/api/ApiMeet/rooms/presence'));
  await teacher.page.goto(path);
  const presence = await joined;
  expect(presence.status()).toBe(204);
  const { presenceId } = presence.request().postDataJSON();
  teacher.cleanup.push(async () => {
    const ended = await teacher.page.request.post('/api/ApiMeet/rooms/end', { data: { schoolPublicId: SCHOOL_ID, room, presenceId } });
    expect(ended.ok()).toBe(true);
  });
  const hostClient = teacher.page.locator('[data-screen-sharing]');
  await expect(hostClient).toHaveAttribute('data-screen-sharing', 'true');
  await expect(hostClient).toHaveAttribute('data-toolbar-override', 'false');

  await student.page.goto(path);
  const client = student.page.locator('[data-screen-sharing]');
  await expect(client).toHaveAttribute('data-screen-sharing', 'false');
  await expect(client).toHaveAttribute('data-toolbar-override', 'false');
  await student.page.getByRole('button', { name: 'Запросить показ экрана' }).click();
  await teacher.page.getByRole('button', { name: 'Разрешить', exact: true }).click();
  const reconnect = student.page.getByRole('button', { name: 'Переподключиться' });
  await expect(reconnect).toBeVisible();
  await expect(client).toHaveAttribute('data-screen-sharing', 'false');
  await expect(client).toHaveAttribute('data-join-count', '1');
  await reconnect.click();
  await expect(client).toHaveAttribute('data-screen-sharing', 'true');
  await expect(client).toHaveAttribute('data-toolbar-override', 'false');
  await expect(reconnect).toHaveCount(0);
  await expect(client).toHaveAttribute('data-join-count', '2');
  await expect(teacher.page).toHaveURL(/[?&]share=[^&]+/);
  await expect(hostClient).toHaveAttribute('data-join-count', '1');
});

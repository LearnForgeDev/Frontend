import type { Page } from '@playwright/test';

export async function chooseScheduleView(page: Page, name: string) {
  const view = page.getByRole('combobox', { name: 'Вид расписания' });
  const group = page.getByRole('group', { name: 'Вид расписания' });
  await view.or(group).waitFor();
  if (await view.isVisible()) {
    await view.click();
    await page.getByRole('option', { name, exact: true }).click();
  } else {
    await group.getByRole('button', { name, exact: true }).click();
  }
}

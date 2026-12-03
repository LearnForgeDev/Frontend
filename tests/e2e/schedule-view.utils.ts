import type { Page } from '@playwright/test';

export async function chooseScheduleView(page: Page, name: string) {
  const view = page.getByRole('combobox', { name: 'Вид расписания' });
  if (await view.count()) {
    await view.click();
    await page.getByRole('option', { name, exact: true }).click();
  } else {
    await page.getByRole('group', { name: 'Вид расписания' }).getByRole('button', { name, exact: true }).click();
  }
}

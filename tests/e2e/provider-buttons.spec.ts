import { expect, test } from './fixtures';

test('Яндекс ID и VK ID сохраняют фирменное оформление при смене ширины', { tag: '@public' }, async ({ page }) => {
  const available = { signIn: true, enroll: true };
  await page.route('**/api/ApiAuth/methods/available', (route) => route.fulfill({
    json: { yandex: available, vk: available, email: { signIn: false, enroll: false } },
  }));
  for (const mode of ['login', 'register']) {
    await page.setViewportSize({ width: 1280, height: 900 });
    await page.goto('/auth/' + mode);
    const purpose = mode === 'login' ? '' : ' для регистрации';
    const yandex = page.getByRole('button', { name: 'Войти с Яндекс ID' + purpose, exact: true });
    const vk = page.getByRole('button', { name: 'Войти с VK ID' + purpose, exact: true });
    await expect(yandex).toHaveCSS('background-color', 'rgb(0, 0, 0)');
    await expect(vk).toHaveCSS('background-color', 'rgb(0, 119, 255)');
    await expect(yandex).toHaveCSS('height', '44px');
    await expect(vk).toHaveCSS('height', '44px');
    for (const width of [1280, 360]) {
      await page.setViewportSize({ width, height: 900 });
      const stacked = width === 360;
      await expect(vk).toHaveText(stacked ? 'Войти с VK ID' : 'VK ID', { useInnerText: true });
      const first = await yandex.boundingBox();
      const second = await vk.boundingBox();
      if (!first || !second) {
        throw new Error('Both provider buttons must be visible');
      }
      expect(first.width).toBeCloseTo(second.width);
      expect(second.y - first.y).toBeCloseTo(stacked ? 56 : 0);
      for (const [button, pseudo, expected] of [[yandex, null, stacked ? 172 : 110], [vk, '::before', 24]] as const) {
        const naturalWidth = await button.evaluate(async (element, selector) => {
          const image = new Image();
          image.src = getComputedStyle(element, selector).backgroundImage.slice(5, -2);
          await image.decode();
          return image.naturalWidth;
        }, pseudo);
        expect(naturalWidth).toBe(expected);
      }
    }
  }
});

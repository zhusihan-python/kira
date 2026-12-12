import { expect, test } from '@playwright/test';

test('筛选“产品实践”只展示 MindForge，“全部”恢复五项', async ({ page }) => {
  await page.goto('/projects/');
  const items = page.locator('[data-category]');
  const emptyNote = page.locator('[data-empty-note]');

  await expect(items).toHaveCount(5);
  for (const item of await items.all()) {
    await expect(item).toBeVisible();
  }
  await expect(emptyNote).toBeHidden();

  await page.getByRole('button', { name: '产品实践' }).click();
  await expect(page.getByRole('button', { name: '产品实践' })).toHaveAttribute('aria-pressed', 'true');
  await expect(page.getByRole('button', { name: '全部' })).toHaveAttribute('aria-pressed', 'false');

  const visible = items.filter({ visible: true });
  await expect(visible).toHaveCount(1);
  await expect(page.locator('[data-category="产品实践"] h3')).toContainText('MindForge');
  // 有结果时空态必须真正隐藏（不在可访问树中），而不是仅视觉隐藏。
  await expect(emptyNote).toBeHidden();
  await expect(emptyNote).not.toHaveAttribute('class', /visually-hidden/);

  await page.getByRole('button', { name: '全部' }).click();
  await expect(items.filter({ visible: true })).toHaveCount(5);
  await expect(emptyNote).toBeHidden();
});

test('Sonic 课程从项目卡片进入，项目与两篇实践记录互通', async ({ page }) => {
  await page.goto('/');
  await expect(page.locator('.hero a[href="/sonic/"]')).toHaveCount(0);
  await page.locator('.card a[href="/sonic/"]').click();
  await expect(page.locator('.overline')).toContainText('1.1');
  await page.goto('/projects/');
  await page.getByRole('button', { name: '测试平台' }).click();
  const card = page.locator('.card').filter({ hasText: 'Sonic 云测试平台' });
  await expect(card.locator('a[href="/sonic/"]')).toBeVisible();
  await card.getByText('实践记录 →').click();
  await expect(page).toHaveURL(/\/projects\/sonic\/#notes$/);
  await expect(page.locator('.project-hero a[href="/sonic/"]')).toBeVisible();
  for (const slug of ['sonic-device-testing', 'sonic-macos-deploy']) {
    await page.locator(`article a[href="/notes/${slug}/"]`).click();
    await page.locator('header .meta-row a[href="/projects/sonic/"]').click();
    await expect(page.locator('h1')).toHaveText('Sonic 云测试平台');
  }
});

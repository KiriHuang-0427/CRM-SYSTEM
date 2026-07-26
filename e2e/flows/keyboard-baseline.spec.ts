/**
 * SOP-RESP-001 步骤3 键盘基线（BLOCK-005 关闭证据）
 *
 * 背景：RUN-20260717-002/005 中浏览器控制层无法可靠派发 Tab/Enter，
 * 本 spec 使用 Playwright 真实键盘事件（page.keyboard.press）补齐证据：
 *   1. Tab 键可将焦点依次移入侧栏导航按钮（可见焦点、顺序合理）
 *   2. Enter 键可激活导航按钮并触发路由跳转
 *   3. 速记弹窗：键盘打开 → Esc 关闭 → 不产生意外提交
 *
 * 只读验证：不创建/修改任何业务数据。
 */
import { test, expect, type Page } from '@playwright/test'

const NAV_LABELS = ['仪表盘', '客户管理', '商机推进', '竞品分析', 'AI 教练', '周报', 'AI 中枢']

/** 获取当前聚焦元素的文本内容 */
async function focusedText(page: Page): Promise<string> {
  return page.evaluate(() => (document.activeElement?.textContent || '').trim())
}

test.describe('SOP-RESP-001 键盘基线（真实键盘事件）', () => {
  test.use({ viewport: { width: 1440, height: 900 } })

  test.beforeEach(async ({ page }) => {
    await page.goto('/')
    // 等首屏渲染完成（侧栏出现）
    await expect(page.locator('#app-sidebar')).toBeVisible()
  })

  test('Tab 键可依次聚焦七个主导航按钮，顺序与视觉一致', async ({ page }) => {
    // 从 body 开始，用真实 Tab 键遍历，收集焦点途经的按钮文本
    await page.locator('body').click({ position: { x: 5, y: 5 } })
    const visited: string[] = []
    for (let i = 0; i < 25 && visited.length < NAV_LABELS.length + 2; i++) {
      await page.keyboard.press('Tab')
      const text = await focusedText(page)
      if (text) visited.push(text)
    }
    // 七个导航按钮必须全部在 Tab 路径中出现，且相对顺序正确
    const navIndices = NAV_LABELS.map(label => visited.findIndex(t => t.includes(label)))
    for (let i = 0; i < NAV_LABELS.length; i++) {
      expect(navIndices[i], `导航「${NAV_LABELS[i]}」应可通过 Tab 聚焦，实际路径：${visited.join(' → ')}`).toBeGreaterThanOrEqual(0)
    }
    const sorted = [...navIndices].sort((a, b) => a - b)
    expect(navIndices, 'Tab 焦点顺序应与侧栏视觉顺序一致').toEqual(sorted)
  })

  test('Enter 键激活导航按钮并跳转路由', async ({ page }) => {
    // Tab 到「客户管理」按钮
    await page.locator('body').click({ position: { x: 5, y: 5 } })
    for (let i = 0; i < 25; i++) {
      await page.keyboard.press('Tab')
      if ((await focusedText(page)).includes('客户管理')) break
    }
    expect(await focusedText(page)).toContain('客户管理')

    // 真实 Enter 激活
    await page.keyboard.press('Enter')
    await expect(page).toHaveURL(/customers/)
    // active 样式跟随
    const activeBtn = page.locator('#app-sidebar .sidebar-item.active')
    await expect(activeBtn).toContainText('客户管理')
  })

  test('速记弹窗：键盘打开 → Esc 关闭 → 焦点不丢失、无意外提交', async ({ page, request }) => {
    // 记录操作前笔记数量（验证无意外提交）
    const beforeRes = await request.get('http://localhost:3001/api/notes')
    const beforeCount = (await beforeRes.json())?.data?.length ?? 0

    // Tab 到「速记」按钮并用 Enter 打开
    await page.locator('body').click({ position: { x: 5, y: 5 } })
    for (let i = 0; i < 30; i++) {
      await page.keyboard.press('Tab')
      if ((await focusedText(page)) === '速记') break
    }
    expect(await focusedText(page)).toBe('速记')
    await page.keyboard.press('Enter')

    // 弹窗出现且为可访问 dialog
    const dialog = page.getByRole('dialog')
    await expect(dialog).toBeVisible()

    // Esc 关闭
    await page.keyboard.press('Escape')
    await expect(dialog).not.toBeVisible()

    // 焦点仍在页面文档内（不落入 body 之外的黑洞）
    const hasFocus = await page.evaluate(() => document.activeElement !== null && document.activeElement.tagName !== 'IFRAME')
    expect(hasFocus).toBe(true)

    // 无意外提交：笔记数量不变
    const afterRes = await request.get('http://localhost:3001/api/notes')
    const afterCount = (await afterRes.json())?.data?.length ?? 0
    expect(afterCount).toBe(beforeCount)
  })

  test('速记弹窗内 Tab 焦点保持在弹窗内（焦点陷阱）', async ({ page }) => {
    // 打开速记弹窗
    await page.locator('#app-sidebar').getByText('速记').click()
    const dialog = page.getByRole('dialog')
    await expect(dialog).toBeVisible()

    // 连续 Tab 15 次，焦点必须始终留在弹窗内
    for (let i = 0; i < 15; i++) {
      await page.keyboard.press('Tab')
      const inDialog = await page.evaluate(() => {
        const dlg = document.querySelector('[role="dialog"]')
        return !!dlg && dlg.contains(document.activeElement)
      })
      expect(inDialog, `第 ${i + 1} 次 Tab 后焦点应仍在速记弹窗内`).toBe(true)
    }

    // Esc 收尾，不留弹窗
    await page.keyboard.press('Escape')
    await expect(dialog).not.toBeVisible()
  })
})

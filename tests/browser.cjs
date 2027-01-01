const { chromium } = require('playwright')
const assert = require('node:assert/strict')
const addr = process.env.BASE || 'http://127.0.0.1:5173/'
;(async () => {
  const browser = await chromium.launch({
    executablePath: process.env.CHROMIUM_PATH,
    args: ['--enable-unsafe-swiftshader'],
  })
  try {
    const page = await browser.newPage({ viewport: { width: 1360, height: 915 } })
    page.setDefaultTimeout(12000)
    const errors = []
    page.on('pageerror', (e) => {
      errors.push(e.message)
      console.log(e)
    })
    page.on('response', (r) => {
      if (r.status() >= 400) errors.push(r.status() + ':' + r.url())
    })
    await page.goto(addr, { waitUntil: 'networkidle' })
    await page.waitForSelector('canvas.webgl:visible')
    const point = () => page.locator('#line0 g').getAttribute('transform')
    const pt = await point()
    assert.ok(pt && pt.startsWith('translate('))
    await page.click('#tag0')
    await page.waitForSelector('.tip')
    await page.click('[title="关闭标注"]')
    await page.click('[role="switch"]')
    assert.equal(await page.locator('#tag1').isVisible(), false)
    await page.click('[role="switch"]')
    const area = await page.locator('.board').boundingBox()
    await page.mouse.move(area.x + area.width / 2, area.y + area.height / 2)
    await page.mouse.down()
    await page.mouse.move(area.x + area.width / 2 + 65, area.y + area.height / 2 + 15, { steps: 2 })
    await page.mouse.up()
    await page.waitForTimeout(200)
    assert.notEqual(pt, await point())
    await page.click('[title="重置视角"]')
    await page.waitForTimeout(250)
    assert.equal(pt, await point())
    await page.click('[title="全屏查看"]')
    await page.waitForSelector('.large')
    await page.keyboard.press('Escape')
    await page.waitForSelector('.large', { state: 'hidden' })
    await page.click('.play')
    await page.waitForFunction(() => document.querySelector('.timeline input').valueAsNumber > 0.2)
    await page.click('.play')
    await page.locator('.timeline input').press('End')
    await page.waitForSelector('text=放置完成')
    await page.click('.speed')
    assert.equal(await page.locator('.speed').innerText(), '1.5×')
    await page.click('[title="记笔记"]')
    await page.fill('textarea', '动作空间 测试')
    await page.click('.save button')
    await page.click('[title="收藏本节"]')
    await page.click('footer button')
    await page.click('footer a:last-child')
    await page.goBack()
    await page.reload({ waitUntil: 'networkidle' })
    assert.equal(await page.locator('.progress b').textContent(), '1')
    await page.click('header a[href="#notes"]')
    await page.waitForSelector('text=动作空间 测试')
    await page.click('header a[href="#tasks"]')
    await page.selectOption('select', 'composite_unseen')
    assert.equal(await page.locator('tbody tr').count(), 16)
    await page.fill('.filter input', '面包篮')
    assert.equal(await page.locator('tbody tr').count(), 1)
    await page.fill('.filter input', 'bread basket')
    assert.equal(await page.locator('tbody tr').count(), 1)
    await page.click('header a[href="#terms"]')
    await page.fill('input[placeholder*=中英文术语]', 'policy')
    await page.waitForSelector('.entries a:nth-child(2)')
    assert.ok((await page.locator('.entries a').count()) >= 2)
    await page.keyboard.press('Control+k')
    await page.fill('dialog input', '齐次变换矩阵')
    await page.keyboard.press('Enter')
    await page.waitForSelector('.mathplot')
    await page.locator('.range input').first().press('Home')
    console.log('3D, notes, search, tasks, terms, quiz progress OK')
    await page.goto(addr + '#lesson/19')
    await page.waitForSelector('.rc-jumps button:enabled', { timeout: 30000 })
    assert.equal(await page.locator('.rc-projection').count(), 0)
    await page.click('.rc-jumps button:last-child')
    await page.waitForSelector('.rc-flags strong.yes')
    await page.click('.rc-tabs button:last-child')
    await page.waitForSelector('.rc-flags strong:not(.yes)')
    assert.equal(await page.inputValue('.rc-timeline input'), '179')
    await page.click('.rc-views button:nth-child(2)')
    await page.click('.rc-tools [title="全屏查看"]')
    await page.waitForSelector('.rc-large')
    await page.keyboard.press('Escape')
    await page.waitForSelector('.rc-large', { state: 'hidden' })
    await page.locator('.rc-timeline select').selectOption('0.5')
    await page.click('.rc-play')
    await page.waitForFunction(
      () =>
        Number(document.querySelector('.rc-timeline input').value) < 179 &&
        Number(document.querySelector('.rc-timeline input').value) > 0,
    )
    await page.click('.rc-play')
    await page.locator('.rc-head input').setInputFiles('public/cabinet/1003.rcp')
    await page.waitForSelector('.rc-head option[value=local]', { state: 'attached' })
    assert.equal(await page.inputValue('.rc-timeline input'), '0')
    await page.goto(addr + '#lesson/21')
    await page.waitForSelector('.rc-cases button')
    assert.equal(await page.locator('.rc-cases button').count(), 50)
    await page.click('.rc-cases [aria-label="起点 1048"]')
    await page.click('.rc-detail a')
    await page.waitForSelector('.rc-jumps button:enabled', { timeout: 30000 })
    assert.equal(await page.inputValue('.rc-head select'), '1048')
    console.log('MuJoCo replay, paired controls, local import and case links OK')
    for (const width of [1440, 1024, 901, 720, 390, 320]) {
      await page.setViewportSize({ width, height: 850 })
      for (let id = 2; id <= 21; id++) {
        await page.evaluate((id) => {
          location.hash = 'lesson/' + id
        }, id)
        await page.waitForFunction(
          (id) =>
            document.querySelector('.leaves a[aria-current]')?.getAttribute('href') === '#lesson/' + id,
          id,
        )
        if (id >= 20) await page.waitForSelector(id === 20 ? '.rc-training' : '.rc-results')
        const data = await page.evaluate(() => [
          document.body.scrollWidth,
          document.querySelector('h1')?.innerText,
          document.querySelectorAll('.quiz button').length,
          document.querySelector('.lab')?.textContent?.slice(0, 10),
        ])
        if (data[0] > width || data[2] !== 3 || !data[3]) errors.push([width, id, data])
        if (width === 1440) {
          await page.locator('.quiz button').first().click()
          await page.waitForSelector('.quiz [role=status]')
        }
      }
      console.log('checked lessons', width)
    }
    await page.click('.menu')
    await page.click('.rail nav a[href="#terms"]')
    await page.waitForSelector('input[placeholder*=中英文术语]')
    assert.equal(await page.locator('.rail').isVisible(), false)
    const fallback = await browser.newPage({ viewport: { width: 390, height: 844 } })
    await fallback.addInitScript(() => {
      const get = HTMLCanvasElement.prototype.getContext
      HTMLCanvasElement.prototype.getContext = function (n, ...r) {
        return n === 'webgl2' ? null : get.call(this, n, ...r)
      }
    })
    await fallback.goto(addr, { waitUntil: 'networkidle' })
    await fallback.locator('.timeline input').press('End')
    await fallback.waitForSelector('text=放置完成')
    assert.equal(await fallback.locator('canvas.offline').isVisible(), true)
    const hasImage = await fallback
      .locator('canvas.offline')
      .evaluate((c) => c.getContext('2d').getImageData(720, 480, 1, 1).data[3] === 255)
    assert.ok(hasImage)
    await fallback.goto(addr + '#lesson/19')
    await fallback.waitForSelector('.rc-projection')
    await fallback.locator('.rc-timeline input').press('End')
    await fallback.waitForSelector('.rc-flags strong.yes')
    console.log('checked fallback', errors)
    assert.deepEqual(errors, [])
  } finally {
    await browser.close()
  }
})().catch((e) => {
  console.error(e)
  process.exit(1)
})

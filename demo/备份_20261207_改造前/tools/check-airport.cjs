const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { pathToFileURL } = require('node:url');
const { chromium } = require(process.env.QZ_PLAYWRIGHT || 'playwright');
const xlsx = require('../assets/vendor/xlsx.full.min.js');

const root = path.resolve(__dirname, '..');
const template = path.join(root, 'assets', '空港旅检数据填报模板.xlsx');
const index = pathToFileURL(path.join(root, 'index.html')).href;

function upload(kind = 'valid') {
  const book = xlsx.read(fs.readFileSync(template));
  const fill = (name, rows) => xlsx.utils.sheet_add_aoa(book.Sheets[name], rows, { origin: 'A2' });
  fill('统计信息', [['2026-11', '2026-11-30']]);
  if (kind !== 'empty') {
    fill('总体数据概览', [['航班数', 120, 100], ['旅客人数', 1980, 0], ['案件数', 0, 5]]);
    const months = Array.from({ length: 12 }, (_, i) => i + 1);
    fill('旅客月度数据', kind === 'sparse' ? [[2025, 2, 120, 0], [2026, 1, 140, 100], [2026, 3, 160, 120]] : [
      ...months.map(month => [2024, month, 10, 20]),
      ...months.map(month => [2025, month, 20, 30]),
      ...months.slice(0, 11).map(month => [2026, month, month === 11 ? 1100 : 30, month === 11 ? null : 40]),
      ...(kind === 'duplicate' ? [[2026, 11, 1, 2]] : []),
    ]);
    if (kind === 'legacy') {
      const index = book.SheetNames.indexOf('旅客月度数据');
      book.SheetNames[index] = '旅客月度同比';
      book.Sheets.旅客月度同比 = book.Sheets.旅客月度数据;
      delete book.Sheets.旅客月度数据;
    }
    fill('航线来源', [['<泰国>', 70], ['日本', 50]]);
    fill('风险态势分析', [['征税票数', 15, '票'], ['截留物资', 2.5, '千克']]);
    fill('设备运行情况', [['<红外设备>', '在线'], ['查验设备', '停用']]);
    fill('当日现场数据', [['航班数', 3], ['旅客人数', null], ['托运行李数', 169]]);
  }
  return {
    name: 'air-check.xlsx', mimeType: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    buffer: Buffer.from(xlsx.write(book, { type: 'array', bookType: 'xlsx' })),
  };
}

async function main() {
  const browser = await chromium.launch({ executablePath: process.env.QZ_CHROME, headless: true });
  try {
    const context = await browser.newContext({ viewport: { width: 1920, height: 1080 }, acceptDownloads: true });
    const page = await context.newPage();
    page.setDefaultTimeout(6000);
    const errors = [], failed = [], network = [];
    page.on('pageerror', error => errors.push(String(error)));
    page.on('requestfailed', request => {
      if (request.url() === pathToFileURL(template).href && request.failure()?.errorText === 'net::ERR_ABORTED') return;
      failed.push([request.url(), request.failure()?.errorText]);
    });
    page.on('request', request => { if (/^https?:/.test(request.url())) network.push(request.url()); });
    await context.setOffline(true);
    await page.goto(index);
    assert.equal(await page.locator('.port').count(), 3);
    await page.locator('a.port[href="#air"]').click();
    console.log('Navigation:', page.url(), errors);
    await page.locator('.detail.air').waitFor();
    await page.locator('.air-figure img').evaluate(img => img.decode());
    assert.equal(await page.locator('.air-source').innerText(), '演示数据');
    assert.equal(await page.locator('.air-plot').count(), 1);
    const chartOption = () => page.locator('.air-plot').evaluate(el => echarts.getInstanceByDom(el).getOption());
    assert.equal((await chartOption()).xAxis[0].data.length, 10);
    assert.equal((await chartOption()).series.length, 2);
    assert.ok(await page.locator('.air-business-icon img').count() >= 8);
    assert.equal(await page.locator('.air-business-icon img').evaluateAll(images => images.every(img => img.complete && img.naturalWidth > 0)), true);
    assert.ok(await page.locator('.air-donut').evaluate(el => echarts.getInstanceByDom(el).getOption().series[0].emphasis.scale));
    assert.equal(await page.locator('.air-scene .section-title, .air-scene figcaption').count(), 0);
    assert.doesNotMatch(await page.locator('.detail.air').innerText(), /自定义分析|卫生检疫|风险预警/);
    for (const [width, height] of [[1920, 1080], [3840, 2160], [1280, 800]]) {
      await page.setViewportSize({ width, height });
      await page.evaluate(() => new Promise(requestAnimationFrame));
      const result = await page.evaluate(() => {
        const b = document.querySelector('#screen').getBoundingClientRect();
        const overflow = [...document.querySelectorAll('.air-panel,.air-scene,.air-toolbar')]
          .filter(el => el.clientHeight < el.scrollHeight || el.clientWidth < el.scrollWidth)
          .map(el => el.querySelector('h2')?.textContent || el.className);
        return { width: b.width, height: b.height, x: b.x, y: b.y, overflow };
      });
      console.log(`Layout ${width}×${height}`, result);
      assert(Math.abs(result.width - width) < 2);
      assert.deepEqual(result.overflow, []);
    }
    await page.setViewportSize({ width: 1920, height: 1080 });
    await page.waitForTimeout(500);
    const pie = await page.locator('.air-donut').boundingBox();
    await page.mouse.move(pie.x + pie.width * .72, pie.y + pie.height * .23);
    await page.locator('.air-donut').getByText(/架次 · .*%/).waitFor();
    await page.mouse.move(5, 5);
    await page.locator('[data-route-index="0"]').hover();
    await page.locator('.air-donut').getByText(/架次 · .*%/).waitFor();
    await page.mouse.move(5, 5);
    if (process.env.QZ_AIR_SCREENSHOT) await page.screenshot({ path: process.env.QZ_AIR_SCREENSHOT });
    const [download] = await Promise.all([
      page.waitForEvent('download'), page.getByRole('link', { name: '下载 Excel 模板' }).click(),
    ]);
    assert.equal(download.suggestedFilename(), path.basename(template));
    assert.deepEqual(fs.readFileSync(await download.path()), fs.readFileSync(template));

    await page.getByRole('button', { name: '导入 Excel' }).click();
    const dialog = page.getByRole('dialog');
    const input = dialog.locator('input');
    const submit = dialog.getByRole('button', { name: '导入并更新' });
    for (const [file, error] of [[template, '统计信息'], [upload('empty'), '至少填写'], [upload('duplicate'), '重复']]) {
      await input.setInputFiles(file);
      await submit.click();
      await dialog.getByRole('alert').filter({ hasText: error }).waitFor();
      assert.equal(await page.locator('.air-source').innerText(), '演示数据');
    }
    await input.setInputFiles(upload('legacy'));
    await submit.click();
    await dialog.waitFor({ state: 'hidden' }).catch(async error => {
      throw new Error(`${error.message}\n${await dialog.getByRole('alert').textContent()}`);
    });
    assert.equal(await page.locator('.air-source').innerText(), '本机导入数据');
    assert.match(await page.locator('.air-stats').innerText(), /120[\s\S]*↑20%[\s\S]*1,980[\s\S]*同比 —[\s\S]*↓100%/);
    assert.match(await page.locator('.air-risk').innerText(), /案件数\s*0\s*件[\s\S]*15\s*票[\s\S]*2.5\s*千克/);
    assert.match(await page.locator('.air-route-list').innerText(), /<泰国>[\s\S]*58.3%/);
    assert.match(await page.locator('.air-device-list').innerText(), /<红外设备>[\s\S]*停用/);
    assert.match(await page.locator('.air-daily').innerText(), /托运行李数\s*169/);
    assert.match(await page.locator('.air-period-detail').innerText(), /30 → 1,100[\s\S]*40 → —/);
    assert.deepEqual((await chartOption()).xAxis[0].data, Array.from({length: 11}, (_, i) => `${i + 1}月`));
    await page.locator('[data-air-period]').selectOption('1');
    assert.match(await page.locator('.air-period-detail').innerText(), /2025 年 12 月 → 2026 年 1 月/);
    assert.match(await page.locator('.air-period-detail').innerText(), /20 → 30[\s\S]*50%[\s\S]*30 → 40/);
    assert.deepEqual(await page.locator('[data-air-year] option').evaluateAll(options => options.map(option => option.value)), ['2026', '2025', '2024']);
    await page.locator('[data-air-mode="year"]').click();
    assert.deepEqual((await chartOption()).xAxis[0].data, ['2024', '2025', '2026*']);
    assert.match(await page.locator('.air-period-detail').innerText(), /累计至 11 月[\s\S]*220 → 1,400[\s\S]*330 → —/);
    await page.locator('[data-air-year]').selectOption('2025');
    assert.match(await page.locator('.air-period-detail').innerText(), /全年累计[\s\S]*120 → 240[\s\S]*240 → 360/);
    await page.locator('[data-air-year]').selectOption('2024');
    assert.match(await page.locator('.air-period-detail').innerText(), /— → 120[\s\S]*— → 240/);
    await page.locator('[data-air-mode="month"]').click();
    await page.locator('[data-air-period]').selectOption('12');
    await page.locator('[data-air-year]').selectOption('2026');
    assert.equal(await page.locator('[data-air-period]').inputValue(), '11');
    await page.reload();
    assert.equal(await page.locator('.air-source').innerText(), '本机导入数据');
    await page.getByRole('button', { name: '导入 Excel' }).click();
    await input.setInputFiles(upload('sparse'));
    await submit.click();
    await dialog.waitFor({state: 'hidden'});
    assert.deepEqual((await chartOption()).xAxis[0].data, ['1月','3月']);
    assert.deepEqual((await chartOption()).series[0].data, [140,160]);
    assert.match(await page.locator('.air-period-detail').innerText(), /2 月 → 2026 年 3 月/);
    assert.match(await page.locator('.air-period-detail').innerText(), /— → 160/);
    await page.locator('[data-air-mode="year"]').click();
    assert.deepEqual((await chartOption()).xAxis[0].data, ['2025*','2026*']);
    assert.deepEqual((await chartOption()).series[0].data, [120,300]);
    assert.deepEqual((await chartOption()).series[1].data, [0,220]);
    for (const [topic, selector] of [['land', '.flow-scene'], ['petro', '.petro-stage'], ['air', '.detail.air']]) {
      await page.locator('#back').click();
      await page.locator(`a.port[href="#${topic}"]`).click();
      await page.locator(selector).waitFor();
    }
    assert.equal(await page.locator('.air-source').innerText(), '本机导入数据');
    assert.deepEqual(errors, []);
    assert.deepEqual(failed, []);
    assert.deepEqual(network, []);
    console.log('Passed: offline layout, download, Excel validation and import, calculations, browser storage, and topic navigation.');
  } finally {
    await browser.close();
  }
}

main().catch(error => { console.error(error); process.exitCode = 1; });

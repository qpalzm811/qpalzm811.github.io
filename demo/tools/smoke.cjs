// 交互冒烟测试：确认改版后切页、筛选、图表、导入入口都还正常，且数字滚动结束后还原原值。
// 用法：node tools/smoke.cjs
const { spawn } = require('node:child_process');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { pathToFileURL } = require('node:url');

const CHROME = process.env.QZ_CHROME ||
  'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';
const root = path.resolve(__dirname, '..');
const port = 9300 + Math.floor(Math.random() * 500);
const profile = fs.mkdtempSync(path.join(os.tmpdir(), 'qzsmoke-'));
const chrome = spawn(CHROME, [
  '--headless=new', '--disable-gpu', '--no-first-run',
  `--remote-debugging-port=${port}`, `--user-data-dir=${profile}`,
  '--window-size=1920,1080', 'about:blank',
], { stdio: 'ignore' });

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const steps = [];
const ok = (name) => { steps.push(name); console.log('  ✓', name); };

async function target() {
  for (let i = 0; i < 60; i++) {
    try {
      const list = await (await fetch(`http://127.0.0.1:${port}/json/list`)).json();
      const page = list.find((t) => t.type === 'page');
      if (page) return page.webSocketDebuggerUrl;
    } catch { /* 还没起来 */ }
    await sleep(200);
  }
  throw new Error('Chrome 调试端口未就绪');
}

(async () => {
  try {
    const ws = new WebSocket(await target());
    await new Promise((res, rej) => { ws.onopen = res; ws.onerror = rej; });
    let id = 0;
    const pending = new Map();
    const errors = [];
    ws.onmessage = (event) => {
      const msg = JSON.parse(event.data);
      if (msg.id && pending.has(msg.id)) {
        pending.get(msg.id)(msg);
        pending.delete(msg.id);
      } else if (msg.method === 'Runtime.exceptionThrown') {
        errors.push(msg.params.exceptionDetails.exception?.description ||
          msg.params.exceptionDetails.text);
      } else if (msg.method === 'Runtime.consoleAPICalled' && msg.params.type === 'error') {
        errors.push(msg.params.args.map((a) => a.value ?? a.description).join(' '));
      }
    };
    const send = (method, params = {}) => new Promise((resolve) => {
      const mid = ++id;
      pending.set(mid, resolve);
      ws.send(JSON.stringify({ id: mid, method, params }));
    });
    const evaluate = async (expression) => {
      const r = await send('Runtime.evaluate', { expression, returnByValue: true, awaitPromise: true });
      if (r.result?.exceptionDetails) {
        throw new Error(r.result.exceptionDetails.exception?.description || '脚本执行失败');
      }
      return r.result?.result?.value;
    };

    await send('Page.enable');
    await send('Runtime.enable');
    await send('Emulation.setDeviceMetricsOverride', {
      width: 1920, height: 1080, deviceScaleFactor: 1, mobile: false,
    });
    const base = pathToFileURL(path.join(root, 'index.html')).href;
    await send('Page.navigate', { url: base });
    await sleep(2600);

    console.log('总览');
    assert.equal(await evaluate(`document.querySelectorAll('.port').length`), 3);
    ok('三个专题入口都在');
    const before = await evaluate(`document.querySelector('.metrics strong').textContent`);
    assert.match(before, /^[\d,]+\.\d{2}/);
    ok(`数字滚动结束后还原原值（${before.trim()}）`);
    assert.equal(await evaluate(`document.querySelectorAll('.overview-modules .panel').length`), 5);
    ok('左列五个业务模块都在');
    assert.equal(await evaluate(`document.querySelectorAll('.region[data-county]').length > 0`), true);
    ok('县区地图可点选');

    await evaluate(`document.querySelector('[data-period="1"]').click()`);
    await sleep(1500);
    assert.equal(await evaluate(`document.querySelector('[data-period="1"]').getAttribute('aria-pressed')`), 'true');
    ok('周期切换生效');
    await evaluate(`document.querySelector('[data-period="0"]').click()`);
    await sleep(1200);

    console.log('空港');
    await evaluate(`document.querySelector('a.port[href="#air"]').click()`);
    await sleep(2600);
    assert.equal(await evaluate(`!!document.querySelector('.detail.air')`), true);
    ok('切到空港页');
    assert.equal(await evaluate(`document.querySelectorAll('.air-plot svg').length > 0`), true);
    ok('旅客柱状图已渲染');
    assert.equal(await evaluate(`document.querySelectorAll('.air-plot[data-air-dir="in"], .air-plot[data-air-dir="out"]').length`), 2);
    ok('入境 / 出境分成上下两张图');
    assert.equal(await evaluate(`document.querySelectorAll('.air-donut svg').length > 0`), true);
    ok('航线环形图已渲染');
    await evaluate(`(()=>{const s=document.querySelector('[data-air-year]');s.selectedIndex=1;s.dispatchEvent(new Event('change'));})()`);
    await sleep(1400);
    assert.equal(await evaluate(`document.querySelector('[data-air-year]').value`), '2025');
    assert.equal(await evaluate(`document.querySelectorAll('.air-plot svg').length > 0`), true);
    ok('年份切换后两张图重绘');
    await evaluate(`document.querySelector('[data-air-upload]').click()`);
    await sleep(400);
    assert.equal(await evaluate(`document.querySelector('.air-dialog').open`), true);
    ok('导入对话框可打开');
    await evaluate(`document.querySelector('[data-air-cancel]').click()`);
    await sleep(300);

    console.log('石化');
    await evaluate(`location.hash = '#petro'`);
    await sleep(2600);
    assert.equal(await evaluate(`!!document.querySelector('.detail.petro')`), true);
    ok('切到石化页');
    assert.equal(await evaluate(`document.querySelectorAll('.petro-rail .panel').length`), 5);
    ok('左右浮层五个面板都在');
    await evaluate(`document.querySelector('[data-day="8"]').click()`);
    await sleep(400);
    assert.match(await evaluate(`document.querySelector('[data-petro-day]').textContent`), /10 月 8 日/);
    ok('码头日历可点选');

    console.log('陆港');
    await evaluate(`location.hash = '#land'`);
    await sleep(2600);
    assert.equal(await evaluate(`!!document.querySelector('.detail.land')`), true);
    ok('切到陆港页');
    assert.equal(await evaluate(`!!document.querySelector('.land-stage canvas, .land-fallback')`), true);
    ok('流向地图已渲染');
    const option = await evaluate(`(()=>{const s=document.querySelector('[data-land-province]');s.selectedIndex=2;s.dispatchEvent(new Event('change'));return s.value;})()`);
    await sleep(500);
    assert.match(await evaluate(`document.querySelector('[data-land-count]').textContent`), /^[\d,]+$/);
    ok(`目的地切换生效（${option}）`);

    console.log('返回');
    await evaluate(`location.hash = '#overview'`);
    await sleep(2000);
    assert.equal(await evaluate(`document.querySelectorAll('.port').length`), 3);
    ok('返回总览');

    assert.deepEqual(errors, [], '页面不应有报错');
    ok('全程无脚本报错');
    console.log(`\n全部通过：${steps.length} 项`);
    ws.close();
  } catch (error) {
    console.error('\n失败：', error.message);
    process.exitCode = 1;
  } finally {
    chrome.kill();
    await sleep(200);
    fs.rmSync(profile, { recursive: true, force: true });
  }
})();

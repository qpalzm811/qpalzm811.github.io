// 本次图标验收专用截图脚本：在 tools/shot.cjs 基础上加视口覆盖与 query 支持。
// 用法：QZ_W=2560 QZ_H=1080 QZ_QUERY='?theme=c' node tools/shot-icons.cjs <输出.png> [hash] [等待ms] [要执行的JS]
// 其余行为（等动画结束再拍、收集 console error）与 shot.cjs 一致。
const { spawn } = require('node:child_process');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { pathToFileURL } = require('node:url');

const CHROME = process.env.QZ_CHROME ||
  'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';
const root = path.resolve(__dirname, '..');
const [out, hash = '', wait = '2600', script = ''] = process.argv.slice(2);
const port = 9300 + Math.floor(Math.random() * 500);
const profile = fs.mkdtempSync(path.join(os.tmpdir(), 'qzshot-'));

const chrome = spawn(CHROME, [
  '--headless=new', '--disable-gpu', '--hide-scrollbars', '--no-first-run',
  `--remote-debugging-port=${port}`, `--user-data-dir=${profile}`,
  '--window-size=1920,1080', 'about:blank',
], { stdio: 'ignore' });

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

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
      width: Number(process.env.QZ_W || 1920),
      height: Number(process.env.QZ_H || 1080),
      deviceScaleFactor: 1,
      mobile: false,
    });
    if (process.env.QZ_REDUCED) {
      await send('Emulation.setEmulatedMedia', {
        features: [{ name: 'prefers-reduced-motion', value: 'reduce' }],
      });
    }
    const url = pathToFileURL(path.join(root, 'index.html')).href +
      (process.env.QZ_QUERY || '') + (hash ? `#${hash}` : '');
    await send('Page.navigate', { url });
    await sleep(Number(wait));
    if (script) {
      const result = await evaluate(script);
      if (result !== undefined && result !== null) console.log('脚本返回：' + JSON.stringify(result));
    }
    await send('Page.captureScreenshot', { format: 'png', captureBeyondViewport: false }).then((r) => {
      fs.writeFileSync(out, Buffer.from(r.result.data, 'base64'));
    });
    console.log('截图：' + out);
    console.log('console errors：' + JSON.stringify(errors));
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

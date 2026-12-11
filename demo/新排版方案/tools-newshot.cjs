// CDP 截图 / 断言工具（供新排版方案自验证用）
// 用法：node tools/newshot.cjs <输出.png> <页面相对路径> [宽] [高] [等待ms] [要执行的JS]
// 环境变量：QZ_THEME=a|c  QZ_REDUCED=1  QZ_FULL=1（输出完整 JSON 报告）
const { spawn } = require('node:child_process');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { pathToFileURL } = require('node:url');

const CHROME = process.env.QZ_CHROME ||
  'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';
const root = path.resolve(__dirname, '..');  // 新排版方案/ 的上级 = 最终版/
const [out, page = '新排版方案/方案一_切角梯形.html', w = '1920', h = '1080', wait = '2600', script = ''] =
  process.argv.slice(2);
const port = 9300 + Math.floor(Math.random() * 500);
const profile = fs.mkdtempSync(path.join(os.tmpdir(), 'qznewshot-'));

const chrome = spawn(CHROME, [
  '--headless=new', '--disable-gpu', '--hide-scrollbars', '--no-first-run',
  '--allow-file-access-from-files',
  `--remote-debugging-port=${port}`, `--user-data-dir=${profile}`,
  `--window-size=${w},${h}`, 'about:blank',
], { stdio: 'ignore' });

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function target() {
  for (let i = 0; i < 80; i++) {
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
    if (process.env.QZ_REDUCED) {
      await send('Emulation.setEmulatedMedia', {
        features: [{ name: 'prefers-reduced-motion', value: 'reduce' }],
      });
    }
    await send('Emulation.setDeviceMetricsOverride', {
      width: Number(w), height: Number(h), deviceScaleFactor: 1, mobile: false,
    });
    const url = pathToFileURL(path.join(root, page)).href;
    await send('Page.navigate', { url });
    await sleep(Number(wait));

    if (process.env.QZ_THEME) {
      await evaluate(`(()=>{const b=document.getElementById('theme');
        const cur=document.documentElement.dataset.theme;
        if(b&&cur!=='${process.env.QZ_THEME}'){b.click();}
        return document.documentElement.dataset.theme;})()`);
      await sleep(Number(process.env.QZ_THEME_WAIT || 2200));
    }

    if (script) {
      const value = await evaluate(script);
      if (value !== undefined) console.log('脚本返回：', JSON.stringify(value));
      await sleep(1400);
    }

    if (out && out !== '-') {
      const shot = await send('Page.captureScreenshot', {
        format: 'png',
        ...(process.env.QZ_CLIP
          ? { clip: { ...JSON.parse(process.env.QZ_CLIP), scale: Number(process.env.QZ_ZOOM || 1) } }
          : {}),
      });
      fs.writeFileSync(out, Buffer.from(shot.result.data, 'base64'));
      console.log('已保存', out);
    }
    if (errors.length) console.log('页面报错：\n' + errors.join('\n'));
    else console.log('无 console error');
    ws.close();
  } catch (error) {
    console.error('失败：', error.message);
    process.exitCode = 1;
  } finally {
    chrome.kill();
    await sleep(200);
    fs.rmSync(profile, { recursive: true, force: true });
  }
})();

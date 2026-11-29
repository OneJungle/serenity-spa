import { spawn } from 'node:child_process';

const edge = process.env.EDGE;
const port = 9333;
const child = spawn(
  edge,
  ['--headless=new', '--disable-gpu', `--remote-debugging-port=${port}`, 'about:blank'],
  { stdio: 'ignore' },
);

await new Promise((r) => setTimeout(r, 1200));
const version = await fetch(`http://127.0.0.1:${port}/json/version`).then((r) => r.json());
const ws = new WebSocket(version.webSocketDebuggerUrl);
let id = 0;
const pending = new Map();
ws.addEventListener('message', (ev) => {
  const msg = JSON.parse(ev.data);
  if (msg.id && pending.has(msg.id)) {
    pending.get(msg.id)(msg);
    pending.delete(msg.id);
  }
});
await new Promise((r) => ws.addEventListener('open', r, { once: true }));

function send(method, params = {}, sessionId) {
  const msgId = ++id;
  return new Promise((resolve) => {
    pending.set(msgId, resolve);
    ws.send(JSON.stringify({ id: msgId, method, params, sessionId }));
  });
}

const created = await send('Target.createTarget', { url: 'http://localhost:3001/?lang=zh-HK' });
const targetId = created.result.targetId;
const attached = await send('Target.attachToTarget', { targetId, flatten: true });
const sessionId = attached.result.sessionId;
await send('Runtime.enable', {}, sessionId);
await send('Page.enable', {}, sessionId);
await send('Log.enable', {}, sessionId);
await new Promise((r) => setTimeout(r, 2800));

async function evalJs(expression) {
  const res = await send(
    'Runtime.evaluate',
    { expression, returnByValue: true, awaitPromise: true },
    sessionId,
  );
  if (res.result?.exceptionDetails) {
    return { error: res.result.exceptionDetails.text, desc: res.result.exceptionDetails.exception?.description };
  }
  return res.result?.result?.value;
}

const snap = `(function () {
  function info(sel) {
    const el = document.querySelector(sel);
    if (!el) return null;
    const cs = getComputedStyle(el);
    return { text: (el.textContent || '').trim().slice(0, 40), opacity: cs.opacity };
  }
  return {
    lang: document.documentElement.lang,
    services: info('#services h2'),
    masters: info('#masters-teaser h2'),
    experience: info('#experience h2'),
    reveal: document.querySelectorAll('[data-reveal]').length,
    visible: document.querySelectorAll('.reveal-visible').length,
  };
})()`;

console.log('initial', JSON.stringify(await evalJs(snap), null, 2));
console.log('vh', await evalJs('window.innerHeight'));
await evalJs(`document.querySelector('#services')?.scrollIntoView({block:'center'})`);
await new Promise((r) => setTimeout(r, 400));
console.log('after scroll', JSON.stringify(await evalJs(snap), null, 2));
await evalJs(`document.querySelector('button[aria-label="切換語言"]')?.click()`);
await new Promise((r) => setTimeout(r, 400));
await evalJs(`[...document.querySelectorAll('button')].find(b => (b.textContent||'').trim()==='English')?.click()`);
await new Promise((r) => setTimeout(r, 800));
console.log('after en', JSON.stringify(await evalJs(snap), null, 2));
console.log(
  'detail',
  JSON.stringify(
    await evalJs(`(() => {
      const h = document.querySelector('#experience h2');
      const r = h.getBoundingClientRect();
      const shown = [...document.querySelectorAll('.reveal-visible')].map(el => (el.textContent||'').trim().slice(0,24));
      const card = document.querySelector('#services li');
    return { scrollY: window.scrollY, hTop: r.top, cardOpacity: card ? getComputedStyle(card).opacity : null, vh: innerHeight, shown };
    })()`),
    null,
    2,
  ),
);

const switched = await evalJs(`(async function () {
  const errs = [];
  const onErr = (e) => errs.push(String(e.message || e));
  window.addEventListener('error', onErr);
  const btn = [...document.querySelectorAll('button')].find((b) => (b.textContent || '').includes('English') || (b.getAttribute('aria-label') || '').includes('語言') || (b.getAttribute('aria-label') || '').includes('language'));
  const labels = [...document.querySelectorAll('button')].slice(0, 12).map((b) => (b.getAttribute('aria-label') || b.textContent || '').trim().slice(0, 40));
  return { labels, errs };
})()`);
console.log('buttons', JSON.stringify(switched, null, 2));

child.kill();
ws.close();
process.exit(0);

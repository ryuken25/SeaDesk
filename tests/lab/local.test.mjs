// Run: node --test tests/lab/local.test.mjs  (Node 20+, Chrome/Edge; or set LAB_BROWSER).
// Browser control uses anonymous OS pipes. The page is loaded from disk, never a server.
import test from 'node:test';
import assert from 'node:assert/strict';
import {spawn} from 'node:child_process';
import {existsSync} from 'node:fs';
import {mkdtemp, rm} from 'node:fs/promises';
import {join} from 'node:path';
import {tmpdir} from 'node:os';
import {once} from 'node:events';

const executable = [process.env.LAB_BROWSER,
  `${process.env.ProgramFiles}/Google/Chrome/Application/chrome.exe`,
  `${process.env['ProgramFiles(x86)']}/Microsoft/Edge/Application/msedge.exe`,
  '/usr/bin/chromium','/usr/bin/google-chrome','/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'
].find(p => p && existsSync(p));
const page = new URL('../../src/lab.html', import.meta.url).href;

test('isolated local lab in Chromium', {timeout:45000}, async t => {
  assert.ok(executable, 'Set LAB_BROWSER to a local Chrome/Edge executable');
  const profile = await mkdtemp(join(tmpdir(),'seadesk-lab-test-'));
  const browser = spawn(executable,[`--user-data-dir=${profile}`, '--remote-debugging-pipe','--headless',
    '--disable-background-networking','--disable-component-update','--disable-sync','--no-first-run',
    '--no-default-browser-check','--disable-extensions','--host-resolver-rules=MAP * ~NOTFOUND','about:blank'],
    {stdio:['ignore','ignore','ignore','pipe','pipe']});
  const exited = once(browser,'exit');
  const pending = new Map(); let id = 0, buffer = '', sessionId;
  const requests = [];
  browser.stdio[4].setEncoding('utf8');
  browser.stdio[4].on('data', chunk => {
    buffer += chunk;
    for (let i; (i = buffer.indexOf('\0')) !== -1;) {
      const msg = JSON.parse(buffer.slice(0,i)); buffer = buffer.slice(i+1);
      if (msg.method === 'Network.requestWillBeSent') requests.push(msg.params.request.url);
      if (pending.has(msg.id)) { pending.get(msg.id)(msg); pending.delete(msg.id); }
    }
  });
  function call(method,params={},sid=sessionId) {
    const n = ++id;
    return new Promise((resolve,reject) => {
      const timer = setTimeout(() => {pending.delete(n); reject(new Error('Timed out: '+method));},5000);
      pending.set(n,msg => { clearTimeout(timer); msg.error ? reject(Error(msg.error.message)) : resolve(msg.result); });
      browser.stdio[3].write(JSON.stringify({id:n,method,params,sessionId:sid})+'\0');
    });
  }
  t.after(async () => {
    try { if (browser.exitCode === null) await call('Browser.close',{},null); } catch { browser.kill(); }
    await exited;
    assert.equal(profile.startsWith(join(tmpdir(),'seadesk-lab-test-')),true);
    await rm(profile,{recursive:true,force:true,maxRetries:6,retryDelay:150});
  });
  const {targetInfos} = await call('Target.getTargets');
  ({sessionId} = await call('Target.attachToTarget',{targetId:targetInfos.find(x => x.type === 'page').targetId,flatten:true}));
  await call('Network.enable');
  await call('Network.emulateNetworkConditions',{offline:true,latency:0,downloadThroughput:0,uploadThroughput:0});
  await call('Page.navigate',{url:page});
  async function js(expression) {
    const {result,exceptionDetails} = await call('Runtime.evaluate',{expression,returnByValue:true,awaitPromise:true});
    if (exceptionDetails) throw Error(exceptionDetails.exception?.description || exceptionDetails.text);
    return result.value;
  }
  await js(`new Promise(resolve => document.readyState === 'complete' ? resolve() : addEventListener('load',resolve,{once:true}))`);
  const el = id => `document.getElementById(${JSON.stringify(id)})`;
  const click = id => js(`${el(id)}.click()`);
  const text = id => js(`${el(id)}.textContent`);
  const disabled = id => js(`${el(id)}.disabled`);
  const results = () => js(`Array.from({length:4},(_,i)=>document.getElementById('result-'+i).textContent)`);
  const values = () => js(`Array.from({length:4},(_,i)=>document.getElementById('value-'+i).textContent)`);
  const lines = (s,notify=true) => js(`${el('lines')}.value=${JSON.stringify(s)};${notify ? `${el('lines')}.dispatchEvent(new Event('input'))` : ''}`);
  const {x,y} = await js(`(()=>{const r=${el('leader-pad')}.getBoundingClientRect();return {x:r.left+8,y:r.top+8}})()`);
  function mouse(type,dx=0) {
    return call('Input.dispatchMouseEvent',{type,x:x+dx,y,button:type==='mouseMoved'?'none':'left',buttons:type==='mouseReleased'?0:1,clickCount:1});
  }
  const down = () => mouse('mousePressed'), up = (dx=0) => mouse('mouseReleased',dx);
  await t.test('tap and swipe only reach explicitly checked gesture followers',async () => {
    await down(); await up();
    assert.deepEqual((await results()).map(s => parseInt(s)),[1,0,0,0]);
    await click('follow-2'); await down(); await mouse('mouseMoved',65); await up(65);
    const r = await results(); assert.match(r[0],/2 gestur · Swipe/); assert.match(r[2],/1 gestur · Swipe/);
    assert.equal(r[1],'0 gestur'); assert.equal(r[3],'0 gestur');
  });
  await t.test('pause mid-swipe, repeated transitions, no queue or replay',async () => {
    const before = await results();
    await down(); await mouse('mouseMoved',40);
    // Call the button handlers directly so repeats also exercise the state transition guard.
    const transition = name => js(`${el(name)}.onclick()`);
    await transition('pause'); await transition('pause'); assert.equal(await disabled('resume'),false);
    await transition('resume'); await transition('resume'); await up(65);
    assert.deepEqual(await results(),before);
    await transition('pause'); await down(); await up(); await down(); await transition('resume'); await up();
    assert.deepEqual(await results(),before);
    await down(); await transition('resume'); await up();
    assert.deepEqual((await results()).map(s => parseInt(s)),[3,0,2,0]);
  });
  await t.test('bulk HP1 + HP3 maps in panel order; mismatch, including trailing blank, blocks',async () => {
    await click('bulk-3'); await click('bulk-1'); await lines('one'); await click('preview');
    assert.equal(await disabled('apply'),true); assert.match(await text('note'),/Diblokir/);
    await lines('one\ntwo\n'); await click('preview'); assert.equal(await disabled('apply'),true);
    await lines('  <b>one</b>\n'); await click('preview');
    assert.deepEqual(await js(`Array.from(${el('mapping')}.children,e=>e.textContent)`),['Baris 1 → HP1:   <b>one</b>','Baris 2 → HP3: (baris kosong)']);
    await click('apply'); assert.deepEqual(await values(),['Teks:   <b>one</b>','Teks: —','Teks: (baris kosong)','Teks: —']);
  });
  await t.test('stale preview rejected on edit, selection change, pause/resume and apply-time revalidation',async () => {
    const before = await values();
    await lines('a\nb'); await click('preview'); await lines('c\nd'); assert.equal(await disabled('apply'),true);
    await click('preview'); await click('bulk-1'); await click('bulk-1'); assert.equal(await disabled('apply'),true);
    await click('preview'); await click('pause'); await click('resume'); assert.equal(await disabled('apply'),true);
    await click('preview'); await lines('x\ny',false); await click('apply'); assert.equal(await disabled('apply'),true);
    await click('preview'); await js(`${el('bulk-3')}.checked=false;${el('bulk-4')}.checked=true`); await click('apply');
    assert.equal(await disabled('apply'),true); assert.deepEqual(await values(),before);
  });
  assert.deepEqual(requests,[page], 'document must not request any external resources');
});

'use strict';
const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');

const site = path.join(__dirname, '..', 'site');
global.window = { MineOS: {} };
const M = global.window.MineOS;
M.cpu = require('../site/js/engine/cpu.js');
M.memory = require('../site/js/engine/memory.js');
M.server = require('../site/js/engine/tickserver.js');
for (const f of ['strings', 'lessons-a', 'lessons-b', 'results', 'pages']) require(`../site/js/content/${f}.js`);
require('../site/js/ui/labs.js');
const lesson = (id) => M.lessons.find((l) => l.id === id);
const answer = (id) => lesson(id).en.quiz.options[lesson(id).answer];

test('interface strings have the same keys in both languages', () => {
  assert.deepStrictEqual(Object.keys(M.strings.es).sort(), Object.keys(M.strings.en).sort());
});

test('every translation key used by the code exists', () => {
  const code = ['ui/app.js', 'ui/labs.js', 'world/world.js'].map((f) => fs.readFileSync(path.join(site, 'js', f), 'utf8')).join('\n')
    + fs.readFileSync(path.join(site, 'index.html'), 'utf8');
  const used = [...code.matchAll(/\bt\('([A-Za-z0-9_]+)'[),]/g), ...code.matchAll(/data-t="([A-Za-z0-9_]+)"/g)].map((m) => m[1]);
  assert.ok(used.length > 60);
  assert.deepStrictEqual([...new Set(used.filter((k) => !(k in M.strings.es)))], []);
});

test('every engine event and validation code has a message', () => {
  const src = fs.readFileSync(path.join(site, 'js/engine/cpu.js'), 'utf8');
  for (const code of ['arrive', 'ioDone', 'aging', 'preempt', 'dispatch', 'ioStart', 'exit', 'demote', 'quantum']) assert.ok(M.strings.es['ev_' + code], code);
  for (const code of ['algorithm', 'quantum', 'contextSwitch', 'aging', 'count', 'id', 'arrival', 'priority', 'bursts', 'time']) {
    assert.ok(src.includes(code) && M.strings.es['err_' + code], code);
  }
});

test('18 lessons with complete bilingual structure', () => {
  assert.strictEqual(M.lessons.length, 18);
  assert.strictEqual(new Set(M.lessons.map((l) => l.id)).size, 18);
  for (const l of M.lessons) {
    assert.ok(M.zones.some((z) => z.id === l.zone), l.id);
    assert.deepStrictEqual(Object.keys(l.es).sort(), Object.keys(l.en).sort(), l.id);
    for (const lang of ['es', 'en']) {
      for (const k of ['title', 'goal', 'story', 'body', 'mc', 'example']) assert.ok(l[lang][k], `${l.id}.${lang}.${k}`);
      assert.strictEqual(l[lang].quiz.options.length, 3, l.id);
      for (const k of ['q', 'hint', 'why']) assert.ok(l[lang].quiz[k], `${l.id}.${lang}.${k}`);
    }
    assert.ok(l.answer >= 0 && l.answer < 3);
  }
});

test('lab links point to labs and presets that exist', () => {
  for (const l of M.lessons.filter((x) => x.lab)) {
    assert.strictEqual(typeof M.labs[l.lab.route], 'function', l.id);
    if (l.lab.preset) assert.ok((l.lab.route === 'cpu' ? M.labs.PRESETS : M.labs.MEM_PRESETS)[l.lab.preset], l.id);
  }
});

test('every lab preset runs', () => {
  for (const id of Object.keys(M.labs.PRESETS)) assert.ok(M.labs.cpuRun(M.labs.loadPreset(id)).metrics.makespan > 0, id);
  for (const [id, p] of Object.entries(M.labs.MEM_PRESETS)) assert.ok(M.labs.parseEvents(p), id);
});

test('memory presets show what their names promise', () => {
  const run = (id, policy) => {
    const p = M.labs.parseEvents(M.labs.MEM_PRESETS[id]);
    return M.memory.runScenario(p.total, policy, p.events);
  };
  const baseOfE = ['first', 'best', 'worst'].map((p) => run('diverge', p).history.find((h) => h.event.name === 'E' && h.event.op === 'alloc').result.base);
  assert.strictEqual(new Set(baseOfE).size, 3);
  const big = run('holes', 'first').history.find((h) => h.event.name === 'big' && h.event.op === 'alloc');
  assert.strictEqual(big.result.reason, 'external');
});

test('glossary entries link to existing lessons', () => {
  for (const g of M.pages.glossary) assert.ok(lesson(g[5]), g[0]);
});

test('numeric quiz answers agree with the engines', () => {
  const sim = (list, opts) => M.cpu.simulate(list.map(([id, arrival, burst]) => ({ id, arrival, bursts: [burst], priority: 0 })), opts);
  const fcfs = sim([['A', 0, 6], ['B', 0, 2], ['C', 0, 1]], { algorithm: 'FCFS' });
  assert.ok(Math.abs(fcfs.metrics.avgWaiting - 14 / 3) < 1e-9);
  assert.match(answer('fcfs'), /14\/3/);

  const rr = sim([['A', 0, 3], ['B', 0, 2]], { algorithm: 'RR', quantum: 1 });
  assert.strictEqual(rr.results.find((r) => r.id === 'B').finish, 4);
  assert.strictEqual(answer('rr'), 'B at t=4');

  const srtf = sim([['A', 0, 5], ['B', 2, 4]], { algorithm: 'SRTF' });
  assert.strictEqual(srtf.segments[0].end, 5);
  assert.match(answer('sjf'), /^No/);

  const mfq = sim([['A', 0, 10]], { algorithm: 'MFQ', quantum: 8 });
  assert.deepStrictEqual(mfq.steps.flatMap((s) => s.events).filter((e) => e.code === 'demote').map((e) => [e.level, e.at]), [[1, 8]]);
  assert.strictEqual(answer('mfq'), '8 in Q0 and 2 in Q1');

  assert.strictEqual(M.memory.chooseHole([{ base: 0, size: 400 }, { base: 500, size: 250 }, { base: 900, size: 700 }], 240, 'best').size, 250);
  assert.strictEqual(answer('fit'), '250');
  assert.strictEqual(M.memory.translatePage(6, 4, [5, 6, 1, 2], 16).physical, 26);
  assert.strictEqual(answer('paging'), '26');
});

test('published results cover 4 scenarios x 3 schedulers x budget', () => {
  assert.strictEqual(M.results.length, 24);
  assert.ok(M.results.every((r) => r.seeds === 10));
});

test('the site is self-contained: no external scripts, styles, fonts or images', () => {
  const html = fs.readFileSync(path.join(site, 'index.html'), 'utf8');
  for (const m of html.matchAll(/<(?:script|link)[^>]+(?:src|href)="([^"]+)"/g)) {
    if (m[1].startsWith('data:')) continue;
    assert.ok(!/^https?:|^\/\//.test(m[1]), m[1]);
    assert.ok(fs.existsSync(path.join(site, m[1])), m[1]);
  }
  const css = fs.readFileSync(path.join(site, 'css/style.css'), 'utf8');
  for (const m of css.matchAll(/url\('([^']+)'\)/g)) assert.ok(fs.existsSync(path.join(site, 'css', m[1])), m[1]);
});

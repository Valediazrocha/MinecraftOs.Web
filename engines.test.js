const test = require('node:test');
const assert = require('node:assert');
const cpu = require('../site/js/engine/cpu.js');
const mem = require('../site/js/engine/memory.js');
const srv = require('../site/js/engine/tickserver.js');

const P = (rows) => rows.map(([id, arrival, bursts, priority = 0]) => ({ id, arrival, bursts: [].concat(bursts), priority }));
const run = (rows, cfg) => cpu.simulate(P(rows), Object.assign({ quantum: 4, contextSwitch: 0, aging: 0 }, cfg));
const wait = (r, id) => r.results.find((x) => x.id === id).waiting;
const gantt = (r) => r.segments.map((s) => `${s.label}:${s.start}-${s.end}`).join(' ');
const close = (a, b) => assert.ok(Math.abs(a - b) < 1e-9, `${a} != ${b}`);

test('FCFS convoy effect: 24,3,3 -> 17; reordered -> 3', () => {
  close(run([['P1', 0, 24], ['P2', 0, 3], ['P3', 0, 3]], { algorithm: 'FCFS' }).metrics.avgWaiting, 17);
  close(run([['P2', 0, 3], ['P3', 0, 3], ['P1', 0, 24]], { algorithm: 'FCFS' }).metrics.avgWaiting, 3);
});
test('SJF 6,8,7,3 -> average wait 7', () => {
  close(run([['P1', 0, 6], ['P2', 0, 8], ['P3', 0, 7], ['P4', 0, 3]], { algorithm: 'SJF' }).metrics.avgWaiting, 7);
});
test('SRTF with arrivals -> 6.5 and exact Gantt', () => {
  const r = run([['P1', 0, 8], ['P2', 1, 4], ['P3', 2, 9], ['P4', 3, 5]], { algorithm: 'SRTF' });
  assert.equal(gantt(r), 'P1:0-1 P2:1-5 P4:5-10 P1:10-17 P3:17-26');
  close(r.metrics.avgWaiting, 6.5);
});
test('Round Robin q=4: waits 6,4,7 and no switch while alone', () => {
  const r = run([['P1', 0, 24], ['P2', 0, 3], ['P3', 0, 3]], { algorithm: 'RR' });
  assert.deepEqual(['P1', 'P2', 'P3'].map((i) => wait(r, i)), [6, 4, 7]);
  assert.equal(r.metrics.switches, 3);
});
test('RR: arrival at expiry instant goes ahead of the preempted process', () => {
  const r = run([['A', 0, 4], ['B', 2, 2]], { algorithm: 'RR', quantum: 2 });
  assert.equal(gantt(r), 'A:0-2 B:2-4 A:4-6');
});
test('Priority example -> average wait 8.2', () => {
  const r = run([['P1', 0, 10, 3], ['P2', 0, 1, 1], ['P3', 0, 2, 4], ['P4', 0, 1, 5], ['P5', 0, 5, 2]], { algorithm: 'PRIO' });
  close(r.metrics.avgWaiting, 8.2);
});
test('Aging lets a low-priority process run earlier', () => {
  const rows = [['low', 0, 2, 5], ['a', 0, 6, 1], ['b', 4, 6, 1], ['c', 10, 6, 1], ['d', 16, 6, 1]];
  const without = run(rows, { algorithm: 'PRIO', aging: 0 });
  const withAging = run(rows, { algorithm: 'PRIO', aging: 3 });
  assert.ok(wait(withAging, 'low') < wait(without, 'low'));
});
test('MFQ: a lone 30-unit job uses 8 + 16 + 6', () => {
  const r = run([['A', 0, 30]], { algorithm: 'MFQ', quantum: 8 });
  assert.deepEqual(r.steps.filter((s, i, a) => i === 0 || s.level !== a[i - 1].level).map((s) => [s.t, s.level]), [[0, 0], [8, 1], [24, 2]]);
});
test('Priority Queue preempts when a higher queue gets work', () => {
  const r = run([['low', 0, 6, 3], ['high', 2, 2, 0]], { algorithm: 'PQ', quantum: 4 });
  assert.equal(gantt(r), 'low:0-2 high:2-4 low:4-8');
});
test('CFS: weight 4 gets about four times the CPU of weight 1', () => {
  const r = run([['heavy', 0, 40, 0], ['light', 0, 40, 3]], { algorithm: 'CFS', quantum: 1 });
  const first = r.steps.slice(0, 25).filter((s) => s.running === 'heavy').length;
  assert.ok(first >= 19 && first <= 21, String(first));
});
test('I/O burst: waiting for I/O is not ready-queue waiting', () => {
  const r = run([['A', 0, [2, 3, 2]]], { algorithm: 'FCFS' });
  assert.equal(gantt(r), 'A:0-2 IDLE:2-5 A:5-7');
  assert.equal(wait(r, 'A'), 0);
});
test('Context switch cost is only charged between different processes', () => {
  const r = run([['A', 0, 2], ['B', 0, 2]], { algorithm: 'FCFS', contextSwitch: 1 });
  assert.equal(gantt(r), 'A:0-2 CS:2-3 B:3-5');
});
test('Conservation and determinism for every algorithm', () => {
  const rows = [['A', 0, [5, 2, 3], 2], ['B', 1, 4, 0], ['C', 3, [1, 4, 6], 3], ['D', 9, 2, 1]];
  for (const algorithm of cpu.ALGORITHMS) {
    const cfg = { algorithm, quantum: 2, contextSwitch: 1, preemptive: true, aging: 4 };
    const r = run(rows, cfg);
    assert.equal(r.metrics.busy, 8 + 4 + 7 + 2, algorithm);
    assert.equal(r.metrics.busy + r.metrics.overhead + r.metrics.idle, r.metrics.makespan, algorithm);
    assert.equal(JSON.stringify(r), JSON.stringify(run(rows, cfg)), algorithm);
  }
});
test('Invalid input is rejected, never looped on', () => {
  assert.throws(() => run([['A', 0, 3]], { algorithm: 'RR', quantum: 0 }));
  assert.throws(() => run([['A', 0, 0]], { algorithm: 'FCFS' }));
  assert.throws(() => run([['A', -1, 2]], { algorithm: 'FCFS' }));
});

const holes = () => [{ base: 0, size: 100 }, { base: 200, size: 500 }, { base: 800, size: 200 }, { base: 1100, size: 300 }, { base: 1500, size: 600 }];
test('First/Best/Worst/Segregated choose the expected hole for 212', () => {
  const pick = (p) => mem.chooseHole(holes(), 212, p).size;
  assert.deepEqual(['first', 'best', 'worst', 'segregated'].map(pick), [500, 300, 600, 500]);
});
test('Release merges neighbours; double free is rejected', () => {
  const m = mem.createMemory(100, 'first');
  ['a', 'b', 'c'].forEach((n) => mem.allocate(m, n, 20));
  mem.release(m, 'a'); mem.release(m, 'c'); mem.release(m, 'b');
  assert.deepEqual(m.holes, [{ base: 0, size: 100 }]);
  assert.equal(mem.release(m, 'a').ok, false);
});
test('External fragmentation: 100 + 150 free cannot hold 200', () => {
  const m = mem.createMemory(450, 'first');
  mem.allocate(m, 'a', 100); mem.allocate(m, 'x', 100); mem.allocate(m, 'b', 150); mem.allocate(m, 'y', 100);
  mem.release(m, 'a'); mem.release(m, 'b');
  assert.equal(mem.allocate(m, 'z', 200).reason, 'external');
  mem.compact(m);
  assert.equal(mem.allocate(m, 'z', 200).ok, true);
});
test('Worst Fit corrected UR-OS scenario (2 KiB)', () => {
  const rows = [['P0', 0, 15, 300], ['P1', 10, 25, 500], ['P2', 16, 35, 200], ['P3', 20, 30, 150], ['P4', 25, 37, 400], ['P5', 28, 40, 700], ['P6', 30, 41, 200]];
  const ev = rows.flatMap(([name, a, b, size]) => [{ t: a, op: 'alloc', name, size }, { t: b, op: 'free', name }]);
  const { history } = mem.runScenario(2048, 'worst', ev);
  const bases = history.filter((h) => h.event.op === 'alloc').map((h) => h.result.base);
  assert.deepEqual(bases, [0, 300, 800, 1000, 1150, 0, 1550]);
});
test('Paging: address translation and internal fragmentation', () => {
  assert.equal(mem.translatePage(13, 4, [5, 6, 1, 2]).physical, 9);
  assert.equal(mem.translatePage(6, 4, [5, 6, 1, 2]).physical, 26);
  assert.equal(mem.translatePage(16, 4, [5, 6, 1, 2]).ok, false);
  const r = mem.pageProcess(72766, 2048, Array.from({ length: 40 }, (_, i) => i));
  assert.deepEqual([r.pages, r.internal], [36, 962]);
});
test('Segmentation checks the limit before adding the base', () => {
  const table = [{ base: 1000, limit: 400 }, { base: 3000, limit: 120 }];
  assert.equal(mem.translateSegment(table, 0, 399).physical, 1399);
  assert.equal(mem.translateSegment(table, 0, 400).ok, false);
  assert.equal(mem.translateSegment(table, 2, 0).ok, false);
});
test('Segmented load is all-or-nothing', () => {
  const m = mem.createMemory(100, 'best');
  assert.equal(mem.loadSegments(m, 'P', [{ name: 'code', size: 60 }, { name: 'stack', size: 50 }]).ok, false);
  assert.equal(m.blocks.length, 0);
});

test('Tick server: hand-computed tick and budget cut', () => {
  const trace = [[{ key: 1, type: 'REDSTONE', cost: 60000 }, { key: 2, type: 'PLAYER', cost: 1000 }]];
  const plain = srv.run(trace, { scheduler: 'FCFS', warmup: 0 });
  assert.equal(plain.msptAvg, 61);
  const budget = srv.run(trace, { scheduler: 'PRIORITY', budget: true, warmup: 0 });
  assert.equal(budget.msptAvg, 50);
  assert.equal(budget.latency.PLAYER.p99, 1);
});
test('Tick server workload is reproducible and Priority protects players', () => {
  const p = { seed: 7, ticks: 120, players: 20, mobs: 700, circuits: 10 };
  assert.deepEqual(srv.workload(p), srv.workload(p));
  const f = srv.run(srv.workload(p), { scheduler: 'FCFS', warmup: 20 });
  const q = srv.run(srv.workload(p), { scheduler: 'PRIORITY', warmup: 20 });
  assert.ok(q.latency.PLAYER.p99 < f.latency.PLAYER.p99);
});
test('Preemptive aging: the boosted process keeps its boost while running', () => {
  const r = run([['low', 0, 4, 3], ['busy', 0, 30, 1]], { algorithm: 'PRIO', preemptive: true, aging: 3 });
  const first = r.segments.find((s) => s.label === 'low');
  assert.equal(first.end - first.start, 4);
});

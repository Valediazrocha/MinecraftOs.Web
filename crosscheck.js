#!/usr/bin/env node
/* Replays the Java-generated traces in the web engine and compares every metric. */
const fs = require('fs');
const path = require('path');
const srv = require('../site/js/engine/tickserver.js');
const dir = process.argv[2];
const [header, ...rows] = fs.readFileSync(path.join(dir, 'java.csv'), 'utf8').trim().split('\n').map((l) => l.split(','));
const traces = {};
function load(name) {
  if (traces[name]) return traces[name];
  const trace = [];
  const lines = fs.readFileSync(path.join(dir, name + '.csv'), 'utf8').split('\n');
  for (let i = 1; i < lines.length; i++) {
    if (!lines[i]) continue;
    const [tick, key, type, , , cost] = lines[i].split(',');
    (trace[+tick] = trace[+tick] || []).push({ key: +key, type, cost: +cost });
  }
  return (traces[name] = Array.from(trace, (t) => t || []));
}
let checked = 0, bad = 0;
for (const row of rows) {
  const o = Object.fromEntries(header.map((h, i) => [h, row[i]]));
  const r = srv.run(load(o.scenario), { scheduler: o.scheduler, budget: o.budget === 'true', warmup: 100 });
  const js = {
    mspt_avg: r.msptAvg, mspt_p99: r.msptP99, tps: r.tps, overrun_pct: r.overrunPct,
    player_p99: r.latency.PLAYER.p99, redstone_p99: r.latency.REDSTONE.p99, entity_p99: r.latency.ENTITY.p99, chunktick_p99: r.latency.CHUNK_TICK.p99,
    player_skip: r.skipPct.PLAYER, redstone_skip: r.skipPct.REDSTONE, entity_skip: r.skipPct.ENTITY, chunktick_skip: r.skipPct.CHUNK_TICK
  };
  for (const [k, v] of Object.entries(js)) {
    checked++;
    if (Math.abs(v - +o[k]) > 2e-6) { bad++; console.log('MISMATCH', o.scenario, o.scheduler, o.budget, k, 'java', o[k], 'js', v); }
  }
}
console.log(`${rows.length} runs, ${checked} metrics compared, ${bad} mismatches`);
process.exit(bad ? 1 : 0);

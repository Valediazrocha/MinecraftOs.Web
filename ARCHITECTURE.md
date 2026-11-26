# Architecture

## Overview

```
                     +------------------ site/ (static, no backend) ------------------+
 lessons, strings -> | app.js: router, language, quizzes, progress (localStorage)     |
                     |   |-- labs.js ---> engine/cpu.js         (8 CPU schedulers)    |
                     |   |           ---> engine/memory.js      (fits, paging, segm.) |
                     |   |           ---> engine/tickserver.js  (50 ms tick loop)     |
                     |   '-- world.js --> three.js + textures.js (demos use engines)  |
                     +----------------------------------------------------------------+
 sim-core (Java) --seeded traces--> tools/java-crosscheck --CSV--> tools/crosscheck.js
 sim-core (Java) --10 seeds------> results/*.csv --tools/summarize.py--> results.js, .tex
```

## Design decisions

| Decision | Reason | Trade-off |
|---|---|---|
| Static site, no backend | Free hosting, no student data collected, easy to copy | Progress does not follow the student to another device |
| Classic scripts, vendored libraries | Works from `file://` and offline | No bundler or module system |
| Engines separated from the interface | Testable in Node; one source of truth for every number | Labs redraw whole sections |
| Deterministic engines and seeds | Students can repeat an experiment | No randomness unless the seed changes |
| Original procedural textures | Can be dedicated to the public domain | It evokes a block game but is not a copy of one |
| 2D cards below the 3D world | Content stays reachable without WebGL | Two ways of navigating |

## CPU engine (`cpu.js`)
`simulate(processes, config)` advances one time unit at a time. Each step records the running process, ready queues, I/O list, finished processes and the decisions taken. The interface only replays those steps, so "step back" is exact.

Conventions: intervals are `[t, t+1)`; arrivals and I/O returns enqueue before a process whose quantum expired; ties follow queue order; preemption requires a strictly better candidate; the context-switch cost applies between different processes; every I/O has its own device; a lower number means a higher priority. MFQ uses `q`, `2q` and FCFS without a boost. CFS is a teaching simplification (weights 4, 3, 2, 1 and virtual runtime), not the Linux implementation.

## Memory engine (`memory.js`)
Free holes are kept sorted and adjacent holes are merged on release. First Fit takes the lowest suitable address, Best Fit the smallest suitable hole and Worst Fit the largest. Segregated Fit groups holes by `floor(log2(size))` and searches from the request's class upwards. External fragmentation is reported as `total free - largest hole`. Compaction is manual. Without virtual memory, a paged process is loaded only if all its pages get a frame.

## Tick server (`tickserver.js` and `sim-core`)
Each tick: (1) new tasks arrive; an update whose previous copy is still pending is dropped; (2) the scheduler applies aging or boost; (3) the CPU runs tasks; with a budget, the tick is cut at 50 ms and the rest stays queued.

| Scheduler | Rules |
|---|---|
| `FCFS` | One queue, no preemption (baseline) |
| `PRIORITY` | Levels player > redstone > entity > block tick; Round Robin 2 ms inside a level; a task waiting 3 tick starts moves up one level |
| `MFQ` | 500 us, 2000 us, then run to completion; boost to the top every 20 ticks |

A task cut by the budget returns to the front of its queue unless it had used its whole quantum.

The JavaScript port reproduces the Java results when all chunks are in RAM. It does not model page faults or disk.

## Java simulator (`sim-core`)
`TickScheduler` is the strategy interface (`admit`, `next`, `quantumUs`, `onPreempt`, `onTickStart`). A new policy is a new implementation; `Simulator`, the traces and the metrics stay unchanged.

## World (`world.js`)
A 48 x 48 voxel island stored as a map from coordinates to block type. Only exposed blocks are drawn, with one `InstancedMesh` per type. Block picking marches a ray through the grid. The scheduler demo replays `cpu.simulate` (Round Robin, q = 2) and the memory demo replays `memory.runScenario` (First Fit).

## Extending
- **Lesson:** add an object to `lessons-a.js` or `lessons-b.js` with both languages; the tests check the structure.
- **Language:** add a column to `strings.js`, `lessons-*.js`, `pages.js`, and extend the language buttons (some inline text assumes `es`/`en`).
- **CPU scheduler:** add its selection rule in `cpu.js`, its name in `labs.js`, and tests with a hand-computed trace.

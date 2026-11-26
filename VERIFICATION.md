# Verification and limitations

## Checks performed

| Check | Result |
|---|---|
| `node --test tests/*.test.js` (engines and content) | 35 of 35 pass |
| Java JUnit tests of `sim-core` (compiled with `javac`) | 31 of 31 pass |
| Java vs JavaScript tick server, same traces | 24 runs, 288 metrics, 0 mismatches |
| Ten-seed experiment (4 scenarios x 3 schedulers x budget on/off) | 240 runs |
| Headless Chromium: all main routes, Spanish and English | No page errors |
| World: walking, jumping, breaking, placing, travelling, entering a station | Observed working with software WebGL |
| CPU lab: convoy results, comparison table, prediction, language switch, validation, HTML injection in names | Behaved as expected |
| Phone-size viewport (390 px): horizontal overflow | None after fixes |
| WebGL unavailable | Fallback message and cards shown |
| Single-file build and local HTTP serving | Load; the single file makes no HTTP requests |

Textbook cases covered by tests include FCFS 24/3/3 (average waiting 17, or 3 in the other order), SJF 7, SRTF 6.5, Round Robin q = 4 (waits 6, 4, 7), priority 8.2, MFQ slices 8/16/6, fit choices for a 212-unit request, and the paging examples 13 → 9 and 72 766 bytes → 36 pages with 962 bytes wasted.

## Defects found and fixed during verification
- Preemptive priority with aging: the boosted priority was reset at dispatch, so the aged process was preempted again immediately (regression test added).
- World: a negative first frame time crashed the demos; the player sank one block into the ground.
- The first pixel font made digits and some letter pairs ambiguous; it was replaced with VT323.
- A table overflowed on phone screens.
- The Maven workflow used JDK 17 while the build targets Java 21.

## Main results (mean of 10 seeds, scheduling only)

| Heavy scenario | TPS | Player p99 (ms) | Entity updates dropped |
|---|---|---|---|
| FCFS, no budget | 9.4 | 107.6 | 0 % |
| Priority, no budget | 9.4 | 7.5 | 0 % |
| FCFS + budget | 20 | 119.8 | 57.0 % |
| Priority + budget | 20 | 7.5 | 64.0 % |

- The scheduler alone does not change MSPT or TPS: without a budget it only changes **who waits**.
- The budget restores 20 TPS by postponing and dropping work.
- With Priority + budget, block ticks pay: p99 rises to about 265 ms.
- MFQ + budget starves redstone: mean p99 about 8.6 s (range 4.0 to 11.0 s).
- Medium scenario, player p99: FCFS 42.8 ms, Priority 5.3 ms, MFQ 39.1 ms.
- A minimum of 0.0 for redstone p99 in some rows means that a seed had no active redstone.

The in-browser lab uses its own smaller seeded workload, so its numbers differ from this table.

## Limitations
- CPU costs are synthetic. Conclusions are qualitative; no real server was measured.
- One CPU core; no network, plugin or garbage-collection time.
- The site models no virtual memory, disk or page faults.
- `paper-plugin` has **never been compiled or tested**.
- `mvn package` was not run locally (dependencies could not be downloaded).
- GitHub Actions workflows have not been run yet.
- Not tested with students; no formal accessibility audit.
- Browser checks used headless Chromium only; Firefox, Safari and physical phones were not tested.

package edu.urosario.mineos.crosscheck;

import edu.urosario.mineos.mem.LruPolicy;
import edu.urosario.mineos.model.TaskType;
import edu.urosario.mineos.sched.*;
import edu.urosario.mineos.sim.*;
import edu.urosario.mineos.trace.*;

import java.nio.file.Path;
import java.util.List;
import java.util.Locale;
import java.util.function.Supplier;

/**
 * Scheduling-only experiments: unlimited frames and zero disk latency, so every
 * chunk is effectively in RAM and no task ever blocks (no virtual memory).
 *
 * Usage: CrossCheck export DIR        write base-seed traces + expected metrics
 *        CrossCheck seeds N           run N seeds per scenario, print CSV
 */
public final class CrossCheck {
    private static final List<Supplier<TickScheduler>> SCHEDULERS =
            List.of(FcfsScheduler::new, PriorityScheduler::new, () -> new MfqScheduler());

    private static SystemConfig config(boolean budget) {
        return new SystemConfig(SystemConfig.TICK_US, 100, budget, SystemConfig.TICK_US, true,
                10_000_000, 0, 2, 0, 0, 0);
    }

    private static String row(Scenario s, boolean budget, Result r) {
        return String.format(Locale.ROOT, "%s,%d,%s,%s,%.6f,%.6f,%.6f,%.6f,%.6f,%.6f,%.6f,%.6f,%.6f,%.6f,%.6f,%.6f",
                s.name(), s.seed(), r.scheduler(), budget, r.msptAvg(), r.msptP99(), r.tps(), r.overrunPct(),
                r.lat(TaskType.PLAYER).p99Ms(), r.lat(TaskType.REDSTONE).p99Ms(),
                r.lat(TaskType.ENTITY).p99Ms(), r.lat(TaskType.CHUNK_TICK).p99Ms(),
                r.skipPct(TaskType.PLAYER), r.skipPct(TaskType.REDSTONE),
                r.skipPct(TaskType.ENTITY), r.skipPct(TaskType.CHUNK_TICK));
    }

    private static final String HEADER = "scenario,seed,scheduler,budget,mspt_avg,mspt_p99,tps,overrun_pct,"
            + "player_p99,redstone_p99,entity_p99,chunktick_p99,player_skip,redstone_skip,entity_skip,chunktick_skip";

    public static void main(String[] args) throws Exception {
        boolean export = args[0].equals("export");
        int seeds = export ? 1 : Integer.parseInt(args[1]);
        System.out.println(HEADER);
        for (Scenario base : Scenario.all()) {
            for (int i = 0; i < seeds; i++) {
                Scenario s = base.withSeed(base.seed() + 1000L * i);
                Trace trace = WorkloadGenerator.generate(s);
                if (export) {
                    trace.writeCsv(Path.of(args[1], s.name() + ".csv"));
                }
                for (boolean budget : new boolean[]{false, true}) {
                    for (Supplier<TickScheduler> f : SCHEDULERS) {
                        System.out.println(row(s, budget,
                                Simulator.run(trace, s.name(), "x", config(budget), f.get(), new LruPolicy())));
                    }
                }
            }
        }
    }
}

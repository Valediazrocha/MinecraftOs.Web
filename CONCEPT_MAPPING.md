# Concept mapping: operating system ↔ block world server

These are **teaching analogies**. A Minecraft server is an application running on a real operating system; it is not an operating system, and the real game does not necessarily work like this model.

| OS concept | In MineOS | Where to try it | Where the analogy stops |
|---|---|---|---|
| Process / thread | A pending task (player, redstone, entity, block tick) | Process Village | Game tasks are not OS processes with their own address space |
| CPU | The server's main thread | Server lab | A real server uses several threads |
| Ready queue | Tasks waiting inside a tick | Scheduler station | Real queues also hold I/O wake-ups and interrupts |
| Time slice / quantum | 2 ms slice in the priority scheduler | Server lab | Real tasks are not usually preemptible at any point |
| Priority and aging | Player actions first; old tasks move up | CPU lab, preset "starvation" | Priorities are fixed by task type |
| Starvation | Redstone waiting seconds under MFQ with a budget | Server results table | Measured only in this synthetic workload |
| Overload | Tick longer than 50 ms, TPS below 20 | Server lab | Network, plugins and garbage collection are ignored |
| Admission / load shedding | Dropping an update whose previous copy is pending | Server lab | Changes game behaviour: entities react more slowly |
| Contiguous memory | A row of memory blocks and holes | Memory Mine | Units are abstract |
| Paging | Fixed-size groups of blocks placed in any free frame | Paging lab | Game chunks are not hardware pages |
| Segmentation | Code, data, stack and world areas | Segmentation lab | Illustrative sizes |

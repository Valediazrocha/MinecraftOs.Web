# MineOS · Mission Kernel

**Learn how an operating system works by walking around a block world.**

MineOS is a free website for school students (about 15–18 years old). It explains the basics of operating systems with something they already know: a game server that starts to lag. Students walk through a small island, enter a station, read a short lesson, answer a challenge and then play with a lab to see the idea in action.

We built it as the final project of the Operating Systems course at Universidad del Rosario (Bogotá), and we wanted it to be useful after the course too, as a STEAM outreach activity for schools.

*Made by Valentina Díaz Rocha, Alejandro Garzón and David Libreros.*
*¿Prefieres leer en español? → [docs/COMO_FUNCIONA.es.md](docs/COMO_FUNCIONA.es.md)*

> **Independent educational project. NOT AN OFFICIAL MINECRAFT PRODUCT. NOT APPROVED BY OR ASSOCIATED WITH MOJANG OR MICROSOFT.**
> Everything you see is our own work: the textures are drawn by code, and we use no game assets, logos, sounds or code.

![The Scheduler Station in the block world](docs/latex/figures/world.jpg)

---

## Try it in 10 seconds

You don't need to install anything.

1. Download or clone this repository.
2. Open **`site/index.html`** in your browser. That's the student page.
3. Teachers open **`site/docentes.html`**, a separate page with the workshop plan. The student page does not link to it.

If you prefer to serve it:

```bash
python3 -m http.server 8000 --directory site
# then open http://localhost:8000
```

Need a single file to send by e-mail or carry on a USB stick? Run `python3 tools/build-standalone.py` and look in `dist/`.

---

## What a student does

| Step | What happens |
|---|---|
| 🌍 **Explore the world** | Walk with WASD or the arrows, or jump straight to a station with keys **1–4**. The world is only for exploring: blocks can't be broken or placed, and an invisible wall stops you from falling off the island. |
| 📖 **Read a lesson** | 18 short lessons, in Spanish and English. Each one has a story, an explanation, a solved example and a challenge. |
| ✅ **Answer the challenge** | Press **Check**: a green ✔ or a red ✘ appears next to your answer. **Show solution** lets you move on, but it counts as a *skip*. |
| 🔓 **Unlock the next one** | Inside each world the lessons open in order. You can still jump between worlds whenever you like. |
| 📊 **Watch your progress** | *My path* shows a bar that only grows with right answers, plus a small count: *Successes · Failures · Skips*. |
| 🧪 **Experiment in a lab** | Change the data, press the green button and see what happens. |

### The four worlds

1. **Process Village**: what an operating system is, processes, system calls and the server tick.
2. **Scheduler Station**: metrics, FCFS, SJF/SRTF, Round Robin, priority with aging, Priority Queue, MFQ and a simplified CFS.
3. **Memory Mine**: contiguous allocation, First/Best/Worst/Segregated Fit, paging and segmentation.
4. **Server Tower**: how MineOS is built and what our improvement changes.

Virtual memory is **not** part of the website. The Java simulator still keeps older experiments about it, described in [docs/SIMULATOR.es.md](docs/SIMULATOR.es.md).

### The five labs

| Lab | What you can try |
|---|---|
| CPU schedulers | 8 algorithms with play, step-by-step, Gantt chart, metrics, and a check of your prediction |
| Server: before and after | Our improvement on a busy server; nothing runs until you press **Simulate** |
| Contiguous allocation | Watch processes enter and leave memory with each fit policy |
| Paging | Type your answer, press **Calculate** and see if you got it right |
| Segmentation | Same idea, including the cases where the OS must raise an error |

---

## Our improvement, in one paragraph

A game server has 50 ms to finish each tick. When there is too much work, ticks take longer and players feel lag. We tried two ideas: a **priority scheduler** (players first, then circuits, creatures and blocks, with Round Robin and aging) and a **50 ms budget** that stops the tick on time and leaves the rest for later. In our heavy simulated scenario (average of 10 seeds):

| Configuration | Ticks per second | Player wait (p99) | Creature updates dropped |
|---|---|---|---|
| FCFS, no budget | 9.4 | 107.6 ms | 0 % |
| Priority, no budget | 9.4 | 7.5 ms | 0 % |
| Priority + budget | **20** | **7.5 ms** | 64 % |

The lesson for students: **priority decides who waits, and the budget keeps the tick rate by doing less work.** It doesn't make the CPU faster. Blocks pay the price: their p99 wait rises to about 265 ms.

These numbers come from a simulation with synthetic CPU costs on a single core. They are not measurements of a real server.

---

## How it is built

```
site/            the website: plain HTML, CSS and JavaScript, no backend
  index.html     student page
  docentes.html  teachers' page
  js/engine/     the simulators (CPU, memory, tick server), no drawing code
  js/content/    lessons, texts and manual, in both languages
  js/ui/         navigation, challenges, labs, textures
  js/world/      the 3D island (three.js)
sim-core/        Java simulator used for the experiments
paper-plugin/    an early Paper plugin draft (never compiled or tested)
tests/           automated tests
tools/           cross-check with Java, result tables, single-file build, browser check
results/         experiment data
docs/            manual, teacher guide, architecture, LaTeX report
```

We kept the simulators apart from the screens. That way the same code that draws a lab is the code we test, and every number a student sees comes from one place.

## How we checked it

```bash
node --test tests/*.test.js        # 40 tests: textbook cases, both languages, quiz answers
python3 tools/browser-check.py     # 69 checks in a real browser (needs Playwright)
mvn test                           # Java simulator (JDK 21)
```

We also compared the JavaScript tick server with the Java one on the same inputs: 288 metrics, no differences. The steps are in [docs/VERIFICATION.md](docs/VERIFICATION.md), together with what we have **not** tested yet: Firefox, Safari, real phones and a session with real students.

## Publishing on GitHub Pages

1. Merge the `web-steam` branch into `main`.
2. In **Settings → Pages**, choose **Source: GitHub Actions**.
3. The workflow in `.github/workflows/pages.yml` runs the tests and publishes `site/`.

On a free GitHub account, Pages needs a **public** repository. Before making it public, the three of us should agree on the CC0 licence and check the history for anything private.

## More documentation

- [User manual](docs/USER_MANUAL.md)
- [Teacher guide](docs/TEACHER_GUIDE.md)
- [Architecture](docs/ARCHITECTURE.md)
- [How OS concepts map to the game](docs/CONCEPT_MAPPING.md)
- [Verification and limits](docs/VERIFICATION.md)
- [What we kept from earlier proposals](docs/FILTERING_DECISIONS.md)
- [Project report (LaTeX)](docs/latex/main.tex)

## Licence

Our code, texts and drawings are dedicated to the public domain with [CC0 1.0](LICENSE): copy them, adapt them and use them in class. Two third-party parts keep their own licences: three.js (MIT) and the VT323 font (SIL OFL). Details in [NOTICE.md](NOTICE.md).

# MineOS · Mission Kernel

An open, bilingual (Spanish / English) website that teaches **basic operating system concepts to school students** inside an original block world, built around **MineOS**, a simulator of how a Minecraft-style server schedules work. Final project for the Operating Systems course, Universidad del Rosario (Bogotá).

> Independent educational project. **NOT AN OFFICIAL MINECRAFT PRODUCT. NOT APPROVED BY OR ASSOCIATED WITH MOJANG OR MICROSOFT.** No game textures, sounds, logos, characters, fonts or code are used.

*Resumen en español: [docs/COMO_FUNCIONA.es.md](docs/COMO_FUNCIONA.es.md).*

## What is inside

| Part | Content |
|---|---|
| 3D world | Walkable voxel island with four stations and a library; break and place blocks; live scheduler and memory demos |
| 18 lessons | OS roles, processes, kernel and system calls, ticks, metrics, FCFS, SJF/SRTF, Round Robin, priority and aging, priority queue, MFQ, simplified CFS, contiguous allocation, First/Best/Worst/Segregated Fit, paging, segmentation, the implementation, the improvement |
| 5 labs | CPU schedulers (8 algorithms), server before/after, contiguous allocation, paging, segmentation |
| Extras | User manual, teacher guide with unplugged STEAM activities, glossary, quizzes with hints, local progress |

**Out of scope:** virtual memory in the website. The Java simulator keeps its earlier virtual-memory experiments, documented in [docs/SIMULATOR.es.md](docs/SIMULATOR.es.md).

## Run the website

No build step and no server are required: open `site/index.html` in a browser. To serve it over HTTP:

```bash
python3 -m http.server 8000 --directory site
```

To produce one offline HTML file: `python3 tools/build-standalone.py` (output in `dist/`).

## Publish with GitHub Pages

1. Merge into `main`.
2. In *Settings → Pages*, choose **Source: GitHub Actions**.
3. The workflow `.github/workflows/pages.yml` runs the tests and publishes `site/`.

On GitHub Free, Pages requires a **public** repository. Before making it public, every author should agree with the CC0 dedication, and the history should be checked for anything private.

## Tests

```bash
node --test tests/*.test.js          # engines and site content (Node 18+)
mvn test                             # Java simulator (JDK 21)
```

Cross-check between the Java scheduler logic and its JavaScript port:

```bash
mkdir -p /tmp/xc/out
javac -d /tmp/xc/out $(find sim-core/src/main tools/java-crosscheck -name '*.java')
java -cp /tmp/xc/out edu.urosario.mineos.crosscheck.CrossCheck export /tmp/xc > /tmp/xc/java.csv
node tools/crosscheck.js /tmp/xc
```

Regenerate the 10-seed results:

```bash
java -cp /tmp/xc/out edu.urosario.mineos.crosscheck.CrossCheck seeds 10 > results/scheduling-only-10seeds.csv
python3 tools/summarize.py
```

## Repository layout

```
site/            static website (HTML, CSS, JavaScript)
  js/engine/     pure simulation engines (also used by the tests)
  js/content/    bilingual lessons, strings, manual, results
  js/ui/         textures, router, labs
  js/world/      three.js voxel world
sim-core/        Java simulator (schedulers, tick loop, memory models)
paper-plugin/    experimental Paper plugin (never compiled or tested)
tests/           Node tests
tools/           cross-check, result summary, single-file build
results/         experiment outputs
docs/            documentation and LaTeX report
```

## Documentation

- [User manual](docs/USER_MANUAL.md)
- [Teacher guide](docs/TEACHER_GUIDE.md)
- [Architecture](docs/ARCHITECTURE.md)
- [Concept mapping](docs/CONCEPT_MAPPING.md)
- [Verification and limitations](docs/VERIFICATION.md)
- [What was kept from earlier proposals](docs/FILTERING_DECISIONS.md)
- [LaTeX report](docs/latex/main.tex)

## Licence

Original code, text and procedural art: [CC0 1.0](LICENSE) (public domain dedication). Third-party components keep their licences: see [NOTICE.md](NOTICE.md).

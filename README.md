# TokenScope - DeFi Launch Intelligence

[![Make.fun bounty](https://make.fun/badge/token-radar-01.svg)](https://make.fun/bounty/token-radar-01)
[![Make.fun rank](https://make.fun/badge/token-radar-01/LocTay/makefun-token-radar/rank.svg)](https://make.fun/bounty/token-radar-01)
[![Make.fun reward](https://make.fun/badge/token-radar-01/LocTay/makefun-token-radar/reward.svg)](https://make.fun/bounty/token-radar-01)

TokenScope is an offline research engine and board generator for Make.fun's **Build the best token launch radar** bounty. It ranks a mandatory watchlist plus reviewed outsider protocols by hypothetical token market capitalization, with empirical error ranges and source-backed research plans.

**Stage 4 status:** TokenScope covers 100 protocols, including all 40 watchlist entries. The offline dashboard compares up to three protocols, filters and exports results as CSV, and presents Model B uncertainty, snapshot comparables and research roadmaps.

**V2 audit:** The Pre-token Radar lists every required Kit slug and its board rank. Recorded Tokens separates priced and unpriced token records from uncertain evidence. The Model panel recomputes each board valuation from frozen inputs and the full fitted parameters. See the [Stage 6A audit](docs/STAGE6A_AUDIT.md).

**Farm Intelligence:** Every ranked protocol has a source-linked plan with deployment checks, fees versus principal, preflight time and stop conditions. Use Farm readiness to filter by documentation coverage. See [Farm research](docs/FARM_RESEARCH.md).

## Project files

- `main.ts`: offline board and research-output generator.
- `src/`: deterministic candidate, valuation, validation and board logic.
- `data/selection-policy.json`: explicit outsider exclusions and ambiguous-family promotions.
- `data/protocol-research.json`: official source references, product notes, evidence status, risks and limitations.
- `docs/`: Kit requirements, data audit, selection, model validation, farm research, verification, methodology and checklist.
- `LICENSE`: MIT.

The official Kit and frozen snapshot stay outside this repository. `output/` is generated locally and ignored by Git.

## Run offline

Requires Node.js 22.18 or later. Pass the Kit snapshot explicitly:

```powershell
node main.ts --input <KIT_DIR>/input/snapshot.json --output output/local-run
```

Open `output/local-run/dashboard/index.html` in a browser after generation. The output includes `board.json`, `snapshot-audit.json`, `dashboard-data.json`, `dossier.json`, three browser screenshots and the underlying research files. The program runs offline and maintains the Kit's `BoardRow` schema.

## Tests

Set `MAKEFUN_SNAPSHOT` and `TOKENSCOPE_SNAPSHOT` to the official snapshot path, then run:

```powershell
node --test test/*.test.mjs
```

Tests cover snapshot validation, watchlist coverage, farm steps, offline byte-for-byte reproducibility, dossier content, comparison limits, filter intersections, CSV and missing values.

## Method and limits

Implied value is a hypothetical token market capitalization, not a token price, launch probability, airdrop estimate or profit forecast. Model validation uses cross-sectional out-of-fold tests because the snapshot has no time series. First-party research checked after the snapshot is used for identity, candidate screening and farm-plan evidence only; it does not alter snapshot features, model fitting, valuation range or rank.

See [model validation](docs/MODEL_VALIDATION.md), [candidate selection](docs/CANDIDATE_SELECTION.md), [farm research](docs/FARM_RESEARCH.md), [protocol verification](docs/PROTOCOL_VERIFICATION.md), [source registry](docs/SOURCE_REGISTRY.md) and [validation checklist](docs/VALIDATION_CHECKLIST.md).

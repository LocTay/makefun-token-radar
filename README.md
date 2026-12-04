# TokenScope - DeFi Launch Intelligence

[![Make.fun bounty](https://make.fun/badge/token-radar-01.svg)](https://make.fun/bounty/token-radar-01)
[![Make.fun rank](https://make.fun/badge/token-radar-01/LocTay/makefun-token-radar/rank.svg)](https://make.fun/bounty/token-radar-01)
[![Make.fun reward](https://make.fun/badge/token-radar-01/LocTay/makefun-token-radar/reward.svg)](https://make.fun/bounty/token-radar-01)

TokenScope is an offline research engine and board generator for Make.fun's **Build the best token launch radar** bounty. It ranks a mandatory watchlist plus reviewed outsider protocols by hypothetical token market capitalization, with empirical error ranges and source-backed research plans.

**V3 coverage.** The Pre-token Radar ranks 106 protocols, including all 40 watchlist slugs and 66 screened outsiders from the official 2026-11-14 snapshot. The snapshot audit accounts for all 758 protocols. Recorded Tokens separates priced and unpriced records from uncertain token evidence. The Model panel recomputes all 106 implied market caps from frozen inputs and the fitted parameters. The board supports sorting, filtering, comparison of up to three protocols and filtered CSV export. See the [Stage 7C discovery report](docs/STAGE7C_PROTOCOL_DISCOVERY.md).

**Farm Intelligence:** Every ranked protocol has a plan tailored to its product or evidence gap. The detail view starts with the roadmap, including entry and exit checks, fee assumptions, time estimates and the scope of source verification. Use Farm readiness to filter by documentation coverage. See the [Stage 7B Farm Intelligence audit](docs/STAGE7B_FARM_INTELLIGENCE.md).

**Farm Simulator:** Open a protocol's details to model capital, time, fees, opportunity cost, a hypothetical reward and principal loss. Use Farm Plan can load estimated planning minutes and, when available and selected, a hypothetical capital scenario. Unknown fees and rewards start blank. Results run entirely in the browser without a wallet.

## Project files

- `main.ts`: offline board and research-output generator.
- `src/`: deterministic candidate, valuation, validation and board logic.
- `data/selection-policy.json`: explicit outsider exclusions and ambiguous-family promotions.
- `data/protocol-discovery.json`: reviewed Stage 7C decisions, token evidence and routes for newly ranked protocols.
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

Tests cover snapshot and board validation, watchlist coverage, offline byte-for-byte reproducibility, dossier content, valuation replay, filtering, comparison, safe CSV export, missing data and simulator calculations.

## Method and limits

Implied value estimates hypothetical token market capitalization using a fixed snapshot. Model validation uses cross-sectional out-of-fold tests because the snapshot has no time series. The empirical envelope spans about 37.25× on either side. Category transfer covered 112 of 128 comparables (87.5%) at 90% nominal coverage. Accuracy at token launch remains untested. First-party research checked after the snapshot informs identity, board inclusion and farm evidence. Stage 7C preserves the snapshot features, Model B parameters, calibration and valuations of the original 100 rows. Ranks can move when a newly qualified protocol enters the board.

See [model validation](docs/MODEL_VALIDATION.md), [candidate selection](docs/CANDIDATE_SELECTION.md), [farm research](docs/FARM_RESEARCH.md), [protocol verification](docs/PROTOCOL_VERIFICATION.md), [source registry](docs/SOURCE_REGISTRY.md) and [validation checklist](docs/VALIDATION_CHECKLIST.md).

The [V3 final audit](docs/STAGE7E_FINAL_AUDIT.md) records Kit verification, reproducibility, the dossier and the outstanding transcript requirement.

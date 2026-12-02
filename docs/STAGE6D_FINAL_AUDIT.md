# TokenScope V2 · Stage 6D final audit

Audit date: 2026-12-02 (Asia/Saigon). Branch: `tokenscope-v2`. Starting commit: `86170bbaa1d0cea5b5e78863b7732ea9d8e69b4e`. The final commit is the commit containing this report. Its exact SHA is also recorded alongside the generated artifacts in `output/stage6d/release-manifest.json`.

**Submission status: NOT READY.** The local checks below passed within their stated scope. The final SHA remains local, and Make.fun must still verify account ownership, submission eligibility, integrity and signature against the live entry. The release manifest records the local CLI check for the exact SHA and bundle.

## Requirements and evidence

The Make.fun requirements endpoint and the Kit's `RULES.txt` were checked against this release. PASS means verified locally or through the public repository metadata. PARTIAL marks an evidence gap or a check that requires the submission service.

| Criterion | Result | Evidence |
|---|---|---|
| Official input and coverage | PASS | All 20 Kit manifest files match size and SHA-256. The official November 14 snapshot has 40 watchlist slugs. All 40 appear in the board and Screenshot 01 exposes the count. |
| Board schema, ranks, order and implied value | PASS | `main.ts`, `src/board.mjs`, `board.json` and the official-board test. 100 unique rows ranked 1–100 in descending implied USD market cap, with 40 watchlist members and 60 reviewed outsiders. |
| Complete snapshot classification and token separation | PASS | `src/snapshot-audit.mjs`, `dashboard/audit.js`, `snapshot-audit.json` and the separate Recorded Tokens view. Ranked rows have no token recorded in the snapshot. |
| Model B transparency and reproducibility | PASS | `src/models.mjs`, `src/validation.mjs`, `dashboard/audit.js`, `model-validation.json`. Browser replays 100/100, displays full fitted parameters and inputs, and explains bounds, comparables and validation. |
| Farm Plan schema and detail views | PASS | All 100 plans have 4–6 structured steps within Kit text bounds. `src/farm-plan.mjs`, `data/protocol-research.json`, `dashboard/app.js`. Detail presents scope, evidence, costs, time, risks and exit conditions. |
| Current Farm Plan costs and eligibility | PARTIAL | 31 documented paths, 66 conditional reviews and 3 research-required plans. Unknown fees and live preconditions remain explicit. Checked all 192 distinct source URLs for valid HTTPS syntax, and sampled Byreal's first-party product and fee documentation. |
| Farm Simulator | PASS | `dashboard/simulator.js`, dashboard tests and Screenshot 02. Checks cover zero reward, unknown fees, losses, bounds, break-even, scenario variants, sensitivity and reset. |
| Filtering, sorting, detail, comparison and CSV | PASS | `dashboard/app.js`, `dashboard/research.js`, dashboard tests and Screenshot 03. Solana + Documented path returns 7 protocols. Comparison is capped at 3 and CSV uses the current filtered set. |
| Offline dashboard and generator | PASS | Local assets only, native Node generator, and repeated byte-for-byte generation with the outbound-network guard. Desktop and mobile browser interactions verified. |
| Screenshot set and dossier | PASS | Three actual browser captures, size and dimension checks, image checksums and canonical helper. All six implementation files appear whole in the dossier. |
| Public repository metadata and badges | PASS | GitHub About describes TokenScope, website points to the bounty, and `makefun` topic is present. README has three badges for `LocTay/makefun-token-radar`. MIT license and root `main.ts` present. |
| Final commit, transcript gate and entry intake | PARTIAL | The private bundle and local CLI findings are recorded with the release manifest. Final GitHub SHA, ownership, quota, signature, duplicate detection and server grading require live checks. |
| Reproducible execution and review on Make.fun | PARTIAL | The generator passed offline deterministic tests. The sealed runner, distinct-entrant checks and finalist review are performed by Make.fun. |
| Reward claim checks | PARTIAL | Claim root, rate, sanctions, geography and tax checks apply at the claim stage. This audit did not initiate a claim. |

Official references: [requirements](https://make.fun/api/competitions/token-radar-01/requirements) and [competition](https://make.fun/bounty/token-radar-01). Byreal source sample: [product](https://docs.byreal.io/) and [fees](https://docs.byreal.io/resources/knowledge/fees).

## Data, model and simulator

- Kit archive SHA-256 `4e0209b3974162a1a0a9706d93dfb5a4d33400d218632d8fcba8d71cdafec6f4`. Snapshot SHA-256 `42a71213519479f3a180cc5010cbbf6bd18a2447fa0ad29e4c5122b6c9184393`. Board SHA-256 `6f53d2920d797c9ae6cc38b6db756bba413eb0439daf1362aa6d22fbcee84c4f` is unchanged from Stage 6C.
- The seven exclusive audit groups reconcile to 758 distinct slugs: 40 ranked watchlist + 60 ranked outsiders + 128 priced records + 14 unpriced records + 274 uncertain token records + 25 held candidates + 217 excluded. According to organizer clarification supplied for this audit, the Judge reference used November 13 and 104 watchlist slugs. The current Kit uses November 14 and 40 slugs, which defines this entry's coverage.
- Model B fits a robust Huber ridge on transformed TVL, growth, age, chain count, category and missingness indicators. Replay uses the fitted standardization, clamp, exponentiation and USD rounding. Leave-one-out log MAE is 1.642 over 128 records. Equal-weight leave-category-out log MAE is 1.771 across 34 categories. The baseline 90th-percentile absolute log-error envelope is around 37.3× either side, with sparse-category widening. The tests are cross-sectional and provide no evidence of forward coverage.
- Byreal illustration: $3 direct costs, $0.41 opportunity cost, $2 principal loss and $5.41 break-even. A hypothetical $10 reward gives $4.59 net. Zero reward yields −$5.41. Reset restores an empty gas input. Source gas estimates remain in SOL and separate from the illustration's user-editable USD assumptions.

## Regression, security and screenshot evidence

- 14/14 tests passed. Ran the offline generator with the latest verified Kit snapshot. Chromium at 1440 × 1200 and 390 × 844 rendered the Explorer and Byreal detail correctly. Filter, scenario calculation, zero reward and reset were exercised. No browser console errors appeared in the exercised flows. The mobile board scrolls within its table container.
- Dashboard rendering uses DOM text nodes rather than HTML injection sinks. The regression suite checks that tag-like input remains text and that spreadsheet formula prefixes are neutralized in CSV. Gitleaks found no secrets in tracked code or Git history through Stage 6C. The history contains one non-noreply author email in Git metadata. The release manifest records the final history and bundle scans.
- Screenshot 01 shows the full watchlist count, audit total, implied value and ranked Pre-token Radar. Screenshot 02 prioritizes legible Byreal simulator inputs, assumptions and costs. The separate audit captures under `output/stage6d/` show Byreal's farm roadmap and the Model panel. Screenshot 03 demonstrates the Solana and Farm readiness filter intersection. All three submission screenshots are PNG conversions of real captures.
- Stage 6D refreshed the screenshots and documentation. No product-code issue requiring a fix was identified in the exercised scope. Snapshot, model, rankings and dashboard source were untouched.

## Release files and remaining limits

- Submit the GitHub URL and the exact SHA from the release manifest, with the entry title, message and required account signature. The committed source already contains `LICENSE`, `main.ts`, `dashboard/` and the three `screenshots/` files. A repository linked to the account can establish ownership. Other supported account setups may require `.makefun/owner.json` as described in the Kit.
- Local review artifacts are `output/stage6d/board.json`, `dashboard/`, `screenshots/`, and `dossier.json`. The generator uses `vendor/makefun-board.ts`. The dossier has 61,830 of 65,536 UTF-8 text bytes. The helper omits the full generated `z-data.js` payload under the text cap. The offline dashboard output includes it.
- The Make.fun CLI transcript archive is stored outside the repository. Reuse only the archive whose SHA-256 is recorded in the release manifest. The published validation rules include a stricter system-prompt redaction check from 2026-12-03 UTC. Run the current official checks at submission time.
- A source URL check confirms syntax and a small sample of live first-party evidence. It makes no determination about live eligibility, liquidity, transaction costs or token issuance. The official server performs the sealed grade.

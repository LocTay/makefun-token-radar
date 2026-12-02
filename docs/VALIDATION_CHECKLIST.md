# Stage 3A validation checklist

## Stage 4 update

- [x] Browser flows covered three-protocol comparison, valuation and farm details, category and chain filters, distribution counts, numeric input validation, CSV download and layout at 390 px.
- [x] Three fresh browser captures show the board, Steakhouse Financial detail and the verified RWA/Ethereum filter. The generator rebuilds the dossier from the current dashboard and screenshots.
- [ ] Make.fun submission checks and signature remain pending. The Stage 3A results below are historical; use a fresh CLI report tied to the Stage 4 commit for transcript attribution.

Updated 2026-12-01. `[x]` records an executed or directly verified check. A `[ ]` is a real outstanding item, not a passed test.

## Data and selection

- [x] Read the current Kit rules, starter entry, vendor helper, `kit.json`, and competition description outside the repository; no Kit file was modified.
- [x] Snapshot is 758 protocols, 40 mandatory watchlist rows, as of 2026-11-14. SHA-256 is `42a71213519479f3a180cc5010cbbf6bd18a2447fa0ad29e4c5122b6c9184393`.
- [x] All 100 core outsiders and 27 ambiguous rows reviewed; every exclusion has a recorded reason. Exclusion evidence status: 27 verified, 8 partial, 7 unverified.
- [x] Retained all 40 watchlist rows, 58 core outsiders and two reviewed ambiguous family representatives (Exponent, Felix): 100 total board rows.
- [x] Post-snapshot sources are separated from valuation. The original snapshot is unchanged and every selected sidecar row marks `post_snapshot_facts_used_in_valuation: false`.
- [x] Source registry lists selected rows and all 42 outsider exclusions, with first-party references or an explicit unresolved-evidence note.

## Board and farm research

- [x] Board has 100 unique snapshot slugs, continuous ranks 1..100, positive integer USD values, non-increasing value by rank, and all 40 watchlist slugs.
- [x] Each row has 3 farm/research steps; all 100 complete plans differ; each step satisfies the Kit's 20–600 trimmed-character bound.
- [x] Plans use protocol research fields and category-specific risk/exit checks. No real transaction, made-up reward, wash trading, Sybil, or profit claim is included.
- [x] Sidecar supplies valuation range, drivers, comparables, evidence, token-metadata status, farm-plan status, risk flags, data limitations, and null issuance/airdrop estimates.
- [x] Board output is 157,322 bytes, below the Kit 8 MiB cap.
- [ ] No full dashboard, screenshots, or dossier were built in Stage 3A by scope; these are required before final entry validation.

## Model and runtime

- [x] Validated Stage 2 Model B remains the only model controlling valuation, ranking, and range. Stage 2 validation metrics and limitations are preserved.
- [x] Regression and board generation use no network, wall-clock time, or uncontrolled random values.
- [x] Local Node.js v24.22.3 ran the entry; the repository declares the accepted `node22` runtime. Node.js 22.18 is not installed for an exact-version run.
- [x] The Kit harness records Node.js v26.13.1; no attempt was made to change the harness runtime.
- [x] `node --check` passed for `main.ts`, `src/engine.mjs`, `src/board.mjs`, and the source-registry generator.
- [x] `node --test test\\*.test.mjs`: 2 passed, 0 failed, 0 skipped. The integration test generated outputs twice and checked byte-for-byte equality.

## Official Make.fun checks

- [x] `makefun check --worktree --json` passed the competition-open, snapshot/intake size, MIT license, and `main.ts` entrypoint checks. The local check does not grade the entry.
- [x] Kit says there is no local grade for this competition; the server grades entries.
- [x] Official CLI transcript bundle was generated from the native Codex session for local checking only. Run record, well-formed/in-window transcript, usage pricing, revision, own-work, and session-recording checks passed.
- [ ] Official CLI `thinking_reproduces` failed: it attributed 1,116 of 5,338 counted deliverable lines (20.9%), below the 30% threshold. The original transcript was not edited or reconstructed; this remains a transcript-gate blocker for submission.
- [x] The temporary transcript bundle was not put in the repository or uploaded.
- [ ] Node.js 22.18 exact-version execution remains untested.
- [ ] GitHub public ownership/creation/push checks are submission-time checks; no remote exists and no source was pushed.

## Security and repository state

- [x] `.gitignore` covers local Kit/snapshot/output, transcript bundles, key material, environment secrets, and run files.
- [x] No wallet/account, signature, transaction, remote repository, upload, or submission was created or used.
- [x] Completed the sensitive-data scan and created a local Git commit after `git diff --cached --check`; no Git remote is configured.

## Giai đoạn 4 readiness

- [ ] Build the offline dashboard, 3–4 original screenshots, and Kit dossier only after the transcript-line attribution issue is resolved through genuine recorded development work.
- [ ] Re-run official checks with final committed source and a fresh natural transcript bundle; submission remains separate and unauthorized.

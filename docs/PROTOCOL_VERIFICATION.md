# Protocol verification - Stage 3A

Review date: 2026-12-01. Valuation snapshot date: 2026-11-14. The snapshot remains unchanged. Sources reviewed after the snapshot support identity, product, token-signal screening, and research plans only; they do not alter valuation features, model fit, interval, or rank.

## Evidence status

| Status | Meaning |
|---|---|
| `verified` | An accessible first-party source confirms the relevant identity/product fact. This does not certify safety, current access, token absence, or eligibility. |
| `partial` | A first-party source supports part of the mapping, but a product, chain, deployment, token, user-access, or exit detail remains unresolved. |
| `unverified` | No accessible first-party source established the exact snapshot row. The row remains an evidence gap and is not represented as verified tokenless. |

Evidence labels A/B/C describe source and product-detail coverage. They are not token-launch probabilities, safety ratings, or investment recommendations.

## Selected board rows

- The board contains 100 rows: all 40 mandatory watchlist protocols and 60 outsiders.
- Selected-row evidence status: 72 verified, 27 partial, 1 unverified. 99 rows have a first-party source reference; mandatory watchlist row `nonce-capital` remains without an exact first-party reference and has a research-only plan.
- Each dashboard sidecar row includes protocol identity, snapshot token-metadata status, sources, verification date, farm-plan verification status, risks, and data limitations. The board-required `token_status` field follows the Kit schema; the sidecar makes clear that snapshot nulls are not evidence of current token absence.
- `token_issuance_probability` and `airdrop_profit_estimate_usd` remain `null`. The hypothetical market-cap estimate, token issuance probability, and airdrop profit are distinct quantities.
- All rows set `post_snapshot_facts_used_in_valuation` to `false`.

## Excluded core outsiders

- All 100 Stage 2 core outsiders and all 27 ambiguous rows were reviewed. The final selection policy excludes 42 core outsiders, retains 58, and promotes two documented family representatives from the ambiguous group, producing 60 outsiders and a 100-row board.
- Exclusion evidence status for the 42 rows: 27 verified, 8 partial, 7 unverified. Therefore, “excluded” does not mean every exclusion was independently proven by an official source; the 7 unverified records are explicitly marked as unresolved identity/product evidence gaps.
- Source and rationale for every exclusion are recorded in `data/exclusion-evidence.json`, `data/selection-policy.json`, and the generated [source registry](SOURCE_REGISTRY.md).
- For `marginfi-lending` and `project-0`, official docs establish a product-family relationship through mrgnLendv2. They do not establish an existing Marginfi token; no such claim is made.
- `project-x` has a first-party site identifying a DEX on HyperEVM, while the snapshot records Hyperliquid L1. The chain mapping and token status remain unresolved, so it stays outside the selected core.
- `monarq` remains excluded because the reviewed first-party docs describe programmable escrow and do not confirm the snapshot's risk-curator mapping or a retail farm route.
- Four post-snapshot token/product findings that informed exclusions are kept distinct from snapshot facts: Syntropia's planned token model, Shift's future TGE-linked governance, Strata's points/TGE linkage, and Theo thBILL's product-asset identity. These do not feed valuation or ranking.

## Verification limits

Research captures the pages accessible on 2026-12-01. It does not replace checking current contract addresses, chain deployments, access rules, personal legal eligibility, audits, liquidity, or exit terms before any real use. A failed or inaccessible official page is not treated as confirmed evidence. No available evidence supports a historical probability of future token issuance.

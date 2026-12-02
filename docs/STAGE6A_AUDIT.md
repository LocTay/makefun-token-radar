# TokenScope V2 — Stage 6A

The official `token-radar-01` dev Kit was downloaded again and all 20 manifest entries matched size and SHA-256. The archive SHA-256 was `4E0209B3974162A1A0A9706D93DFB5A4D33400D218632D8FCBA8D71CDAFEC6F4`. The frozen `2026-11-14` snapshot SHA-256 remains `42A71213519479F3A180CC5010CBBF6BD18A2447FA0AD29E4C5122B6C9184393`. The Kit gate uses the input snapshot's `watchlist` array, which has 40 unique slugs, all ranked. The reported Judge reference of 104/104 cannot be reconciled to this archive from the available evidence. It is not used as a target.

`snapshot-audit.json` records the token evidence, rank or exclusion, and reason codes for each of 758 protocols. Its mutually exclusive board dispositions reconcile as follows.

| Board disposition | Protocols |
|---|---:|
| Ranked official watchlist | 40 |
| Ranked screened outsiders | 60 |
| Recorded token with positive snapshot market cap and identifier | 128 |
| Recorded CoinGecko identifier with no reported market cap | 14 |
| Uncertain token evidence | 274 |
| Held because candidate eligibility remains uncertain | 25 |
| Excluded by screening or evidence review | 217 |
| **Total** | **758** |

The 342 records with all three token fields null span the ranked, held and excluded categories. Symbol alone, positive market cap without an identifier, and nonpositive market cap require more evidence. A positive reported market cap and identifier indicate a priced snapshot record. Neither this nor a null token record establishes live market status. The board remains at 100 because the reviewed policy identifies 58 eligible core outsiders and two evidenced family representatives, with no additional eligible reserve. The generator rejects ranked rows with snapshot token evidence or missing Kit watchlist slugs.

The browser uses the full-precision Model B coefficients and training standardization parameters. It derives log TVL, transformed growth, log age from the snapshot date, log chain count, missingness flags and category indicators, then applies the same log clamp, exponentiation and USD rounding as the generator. The dashboard shows contributions and the exact comparison with the board. Model selection and fitting are unchanged. The displayed MAE values use cross-sectional leave-one-out and category holdout. The latter weights categories equally. Neither validates future price estimates.

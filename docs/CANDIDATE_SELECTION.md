# Candidate selection và audit 158 outsider

> **Bổ sung Stage 3A (2026-12-01):** Bảng phía dưới ghi lại màn sàng lọc Stage 2 trước khi rà soát nguồn first-party. Kết quả cuối board trong Stage 3A đã được cập nhật theo nguồn chính thức và được mô tả ở mục này; các số liệu lựa chọn Stage 2 không phải số cuối của board.

## Kết quả lựa chọn Stage 3A

- Giữ nguyên 40/40 protocol trong watchlist bắt buộc.
- Rà soát cả 100 outsider core và 27 hàng bất định được engine ghi nhận.
- Loại 42/100 outsider core sau rà soát: 37 quyết định loại đã có từ policy Stage 2, cộng 5 điều chỉnh Stage 3A gồm Syntropia, Shift, Strata Markets, Theo thBILL và Monarq. Trong 42 hàng này, 27 có nguồn first-party xác nhận mệnh đề liên quan, 8 xác minh một phần và 7 còn thiếu nguồn first-party khớp chính xác slug. Vì vậy, nhóm chưa xác minh được giữ ngoài board do rủi ro identity/product/token chưa giải quyết, không được mô tả là đã chứng minh token status. Lý do từng slug và trạng thái nguồn được lưu trong `data/selection-policy.json` và `data/exclusion-evidence.json`.
- Giữ 58 outsider core; thêm đúng hai đại diện từ nhóm bất định để đạt ngưỡng bounty: `exponent-yield-exchange` cho family Exponent và `felix-cdp` cho family Felix. Tổng outsider là 60, tổng board là 100.
- Giữ lại 25 hàng bất định: 14 slug trên floor bị house bỏ khỏi watchlist và 11 sibling rows trong nhóm tên/family. Không suy diễn quan hệ parent khi snapshot không có trường đó.
- Không có outsider reserve dưới cutoff: sau policy còn đúng 60 outsider đủ điều kiện. Ranks và giá trị của toàn bộ board được tính lại theo ước lượng Model B, không hard-code.
- Monarq bị loại vì docs first-party mô tả programmable escrow thay vì risk curator; mapping với nhãn snapshot không được xác nhận. Không đưa Monarq vào board chỉ để lấp số lượng.
- Project X có website first-party mô tả DEX trên HyperEVM, nhưng snapshot ghi Hyperliquid L1; chưa xác minh được chain mapping và token status nên tiếp tục held out.
- Marginfi Lending và Project 0 được xem là hai product rows có phần nền tảng dùng chung mrgnLendv2. Tài liệu xem xét không chứng minh Marginfi có token hiện hữu; không dùng nhận định token đó làm lý do loại.

### Hai đại diện được giữ từ nhóm bất định

| Slug | Căn cứ | Quan hệ sibling được giữ ngoài |
|---|---|---|
| `exponent-yield-exchange` | Tài liệu Exponent xác nhận identity là yield-trading protocol trên Solana; giữ một đại diện family. | `exponent-risk-tranching`, `exponent-strategy-vaults` |
| `felix-cdp` | Tài liệu Felix xác nhận CDP/feUSD là sản phẩm protocol cụ thể; chỉ giữ một đại diện family để không đếm hai product slugs cùng parent như hai protocol độc lập. | `felix-vaults` |

Các hàng bất định còn lại: `avant-avusd`, `cian-yield-layer`, `defi-saver-asset-management`, `figure-markets-exchange`, `figure-markets-prime`, `ipor-fusion`, `loopscale-lending`, `mellow-core`, `nado-spot`, `polymarket-international`, `sentora-curator`, `solv-strategies`, `stellar-defi-hub`, `theo-network-thusd`, `katana-dex`, `katana-pre-launch`, `plasma-one`, `plasma-saving-vaults`, `stellar-amm`, `stellar-dex`, `ultrayield-curator`, `ultrayield-vaults`, `exponent-risk-tranching`, `exponent-strategy-vaults`, `felix-vaults`. Snapshot chỉ cung cấp slug/name/category/chains/TVL/token metadata và không có parent relation; các nhóm held-out do vậy vẫn được gắn là bất định, không tuyên bố chắc chắn là duplicate.

Mốc định giá vẫn là snapshot 2026-11-14. Kiểm chứng nguồn ngày 2026-12-01 dùng cho product identity, token metadata status, inclusion/exclusion và farm plans; không thay đổi TVL, comparable labels, Model B fit, valuation range hoặc giá trị USD. Board bắt buộc schema ghi `token_status: "pre-token"`; sidecar làm rõ đây là snapshot classification, không phải xác nhận token hiện không tồn tại.

Ngày rà soát: 2026-12-01. Dữ liệu chỉ từ snapshot Kit, không enrich bằng website/API ngoài và không thay đổi snapshot. Mỗi row snapshot được ghi quyết định, reason code, tín hiệu rule và risk flag trong output `candidate-review.json` / `.csv` do `main.ts` sinh ra.

## Quy mô và kết quả

| Nhóm | Số lượng | Cách xử lý |
|---|---:|---|
| Toàn snapshot | 758 | Schema 10 trường được xác thực |
| Có ít nhất một tín hiệu metadata token (`mcap_usd`, `gecko_id` hoặc `symbol`) | 416 | Không xếp làm candidate pre-token ngoài watchlist; 258 row chỉ có symbol vẫn là tín hiệu mơ hồ nhưng không được coi là bằng chứng “không token” |
| Cả ba field token null | 342 | Đưa qua rule screen |
| Watchlist chính thức | 40 | Luôn giữ đủ, kể cả khi category tạo risk flag |
| Outsider vượt rule screen chính thức | 158 | Rà soát toàn bộ từng row |
| Outsider bị loại khỏi core bởi rule category/sản phẩm/phiên bản mở rộng | 31 | Có tín hiệu quan sát được trong category/name; không khẳng định quan hệ sở hữu ngoài snapshot |
| Outsider bất định do bị bỏ khỏi watchlist khi TVL trên ngưỡng | 14 | Chưa định giá core; snapshot thiếu parent/reason để kết luận |
| Outsider bất định do tiền tố tên không chung chung bị lặp | 13 | Tách khỏi core để tránh xếp trùng nhóm có thể cùng họ sản phẩm |
| Outsider core còn lại | **100** | Token fields null, dưới ngưỡng, không trúng marker sản phẩm/phiên bản; 91 có tiền tố riêng không lặp, 9 tên generic/ngắn không đủ tín hiệu family và được gắn cờ |
| Hàng được định giá nghiên cứu | **140** | 100 core outsider + 40 mandatory watchlist |

Trong 158 outsider có 20 row trên `floor_usd`; sáu row đồng thời khớp tín hiệu product/version nên nằm trong 31 rule exclusions; 14 row còn lại nằm trong nhóm bất định do watchlist omission. Đây là cách phân loại bảo thủ, không suy diễn `parentProtocol` không có trong dữ liệu.

## Quy tắc theo thứ tự

1. **Watchlist override:** giữ slug chính thức trước mọi rule khác. Nếu snapshot metadata/category/name mâu thuẫn, giữ row nhưng gắn `WATCHLIST_TOKEN_METADATA_CONFLICT` hoặc `MANDATORY_WATCHLIST_PRODUCT_SIGNAL_OVERRIDE`.
2. **Token metadata:** outsider bị loại khỏi board nghiên cứu khi bất kỳ trường `mcap_usd`, `gecko_id` hoặc `symbol` không null. `symbol` đơn lẻ không được gọi là xác minh token hoàn chỉnh; vẫn là dấu hiệu không đủ điều kiện để tự tuyên bố pre-token. MCAP 0 hoặc âm cũng là tín hiệu metadata, không trở thành nhãn comparable.
3. **Rule screen của house:** loại category `Bridge`, `Canonical Bridge`, `Liquid Staking`, `Liquid Restaking`, `Restaked BTC`, `CEX`; marker tên `wrapped`, `staked`, `staking`; version suffix và prefix sàn nêu trong Kit.
4. **Rule screen mở rộng:** category/name có marker bridge, staking/restaking, wrapper, derivative/perpetual/options, CEX, basis trading, leveraged farming, Anchor BTC; version gắn hoặc hậu tố `V` mơ hồ. Rule này được áp dụng như heuristic snapshot, không phải kiểm chứng ngoài.
5. **Omission trên ngưỡng:** nếu TVL >= floor nhưng slug vắng khỏi watchlist, không gán “đủ điều kiện” hay “không đủ điều kiện” khi không biết parent/reason. Giữ thành `ambiguous_watchlist_omission`, ngoài core.
6. **Tiền tố tên lặp:** giữ các group có prefix không chung chung thành `ambiguous_name_family`; đây chỉ là rủi ro có thể là phiên bản/sản phẩm cùng họ, không khẳng định chắc chắn trùng lặp. Generic `yield` bị bỏ khỏi grouping để tránh gom nhầm “Yield Basis” và “Yield Yak Aggregator”.
7. **Core:** các outsider còn lại có cả ba token fields null, dưới floor và không khớp rule. Nếu prefix không chung chung và không lặp thì ghi nhận `UNIQUE_NON_GENERIC_NAME_PREFIX`; prefix ngắn/generic không bị coi là bằng chứng trùng, nhưng gắn `NAME_FAMILY_SIGNAL_UNINFORMATIVE`. Đây là bằng chứng snapshot tốt nhất hiện có, không chứng minh token chưa tồn tại ở ngoài DefiLlama.

## Các 31 row bị rule mở rộng loại khỏi core

Các slug được ghi lại nguyên dạng từ snapshot:

`3f`, `adrastea-validator`, `aegis-yusd`, `antarctic`, `apex-omni`, `arcus-perps`, `azverse-perps`, `bitfi-basis`, `bitlayer-ybtc-family`, `boros`, `bouncebit-prime`, `bulk`, `circle-gateway`, `communityv3`, `decibel`, `drakewell`, `extended-perps`, `gmx-solana`, `hertzflow`, `liminal-basis`, `manta-cedefi`, `origami-finance`, `phoenix-perp`, `qearn`, `reya-perps`, `risex`, `tessera-v`, `turboflow-perps`, `usdcx`, `valantis-sthype-restaking`, `vishwa`.

Các tín hiệu bị chồng lấn: 29 row có extended product/category marker, 7 có product-name marker, một suffix version thông thường và một suffix `V` mơ hồ. Đếm unique là 31. Các category ví dụ gồm derivative/perpetual, basis trading, leveraged farming, staking pool, bridge/gateway và wrapper; xem `strict_rule_signals` ở review output để biết chính xác tín hiệu của từng row.

## Các outsider giữ ngoài core vì còn bất định

**14 row trên floor nhưng bị bỏ khỏi watchlist:**

`avant-avusd`, `cian-yield-layer`, `defi-saver-asset-management`, `figure-markets-exchange`, `figure-markets-prime`, `ipor-fusion`, `loopscale-lending`, `mellow-core`, `nado-spot`, `polymarket-international`, `sentora-curator`, `solv-strategies`, `stellar-defi-hub`, `theo-network-thusd`.

**13 row chia sẻ prefix tên:**

- `exponent`: `exponent-risk-tranching`, `exponent-strategy-vaults`, `exponent-yield-exchange`.
- `felix`: `felix-cdp`, `felix-vaults`.
- `katana`: `katana-dex`, `katana-pre-launch`.
- `plasma`: `plasma-one`, `plasma-saving-vaults`.
- `stellar`: `stellar-amm`, `stellar-dex`.
- `ultrayield`: `ultrayield-curator`, `ultrayield-vaults`.

## Watchlist có risk override

Watchlist vẫn được giữ nguyên. Category của `axis` và `tori-finance` là Basis Trading; `b14g` là Restaking; `reti-pooling` là Staking Pool; `saturn` là Stablecoin Wrapper. Engine gắn `MANDATORY_WATCHLIST_PRODUCT_SIGNAL_OVERRIDE` để reviewer thấy mâu thuẫn, không âm thầm loại các slug bắt buộc.

## Phạm vi kết luận

Snapshot có đúng mười trường và không có `parentProtocol`, lịch sử phát hành, alias sản phẩm, giao dịch token ngoài DefiLlama hay nhãn “đã phát hành”. Vì vậy báo cáo dùng “token fields ghi null” và “tín hiệu theo snapshot”, không khẳng định token chắc chắn chưa ra mắt. 100 core outsider đủ cho mục tiêu tối thiểu trên dữ liệu quan sát; eligibility cuối cùng vẫn phải được xác thực bằng Kit/grader khi tạo board ở giai đoạn sau.

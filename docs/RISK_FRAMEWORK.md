# Khung rủi ro và cách đọc TokenScope

Ngày cập nhật: 2026-12-01. Khung này áp dụng cho output nghiên cứu của engine; chưa phải giao diện dashboard.

## Tách biệt ba khái niệm

1. **Market cap giả định:** `estimated_token_valuation_usd` là dự đoán MCAP cross-sectional nếu token được phát hành, từ các comparable có token trong snapshot. Đây là con số chính để sắp thứ tự nghiên cứu.
2. **Xác suất phát hành token:** không ước lượng. Không có outcome hoặc lịch sử phát hành trong snapshot; `token_issuance_probability` để `null`.
3. **Lợi nhuận/eligibility airdrop:** không ước lượng. Không có điều khoản chương trình, người dùng/hoạt động, snapshot eligibility, token allocation hay chi phí farm trong dữ liệu; `airdrop_profit_estimate_usd` để `null`.

MCAP không phải token price hoặc FDV. Không có nguồn cung token giả định để quy đổi thành giá đơn vị hay pha loãng.

## Các trường uncertainty có thể kiểm chứng

- `valuation_range_usd`: điểm định giá nhân với envelope lấy từ absolute log error OOF q90 của model đã chọn; lower/upper được làm tròn USD và giới hạn miền `[1, 100T]`. Snapshot hiện cho factor `exp(3,617668) ≈ 37,25` mỗi phía. Đây là error envelope mô tả mẫu, **không** phải khoảng tin cậy hoặc cam kết bao phủ 90% tương lai.
- `confidence_indicator`: dữ liệu hiệu suất/đầy đủ, không phải điểm tin cậy tùy ý. Gồm số comparable cùng category/toàn cục, q90 LOO/holdout, quy tắc envelope, biến core thiếu và log-gap A/B. Có cờ `not_a_probability=true`.
- `data_completeness`: số feature quan sát được trong năm trường dự báo: TVL, change 7d, listed date/age, category, chain breadth. Giá trị thiếu được giữ/cờ như chính sách model; không bổ sung từ bên ngoài.
- `candidate_evidence`: phân biệt watchlist chính thức và outsider đã qua screen. Token fields snapshot null không chứng minh một token chưa tồn tại.

## Risk flags trong engine

| Flag | Điều kiện | Cách diễn giải |
|---|---|---|
| `CHANGE_7D_MISSING` | Snapshot không có change 7d | Model dùng imputation train-fold và missing indicator |
| `CHANGE_7D_EXTREME_GT_100_PERCENT` | `abs(change_7d) > 100` | Giá trị có thể bất thường; transform `asinh` giảm ảnh hưởng nhưng không sửa nguồn |
| `AGE_MISSING` | `listed_at=null` | Tuổi không được suy đoán |
| `CATEGORY_MISSING` | `category=null` | Không có hiệu ứng category đáng tin |
| `CHAIN_LIST_EMPTY` | Mảng chain rỗng | Không coi chain breadth là bằng chứng adoption |
| `SPARSE_CATEGORY_COMPS` | Dưới 5 comparable cùng category | Peer-category evidence yếu |
| `CATEGORY_TRANSFER_ERROR_WIDER_THAN_LOO` | q90 category holdout lớn hơn q90 LOO | Dải dùng envelope rộng hơn |
| `MODEL_DISAGREEMENT_LOG_x` | A và B khác nhau theo absolute log-gap | Hai giả định mô hình cho kết quả khác; `x` chỉ là log-gap |
| `POSSIBLE_PRODUCT_FAMILY_OR_OVERLAP` | Prefix tên outsider lặp | Có thể chung họ sản phẩm; không khẳng định trùng |
| `NAME_FAMILY_SIGNAL_UNINFORMATIVE` | Tên bắt đầu bằng prefix generic/ngắn | Snapshot không cho tín hiệu family hữu ích; không tự động loại candidate |
| `PARENT_RELATION_NOT_IN_SNAPSHOT` | Trên floor nhưng vắng watchlist | Không thể xác minh nguyên nhân vì thiếu parent field |
| `MANDATORY_WATCHLIST_PRODUCT_SIGNAL_OVERRIDE` | Watchlist khớp marker mở rộng | Giữ theo yêu cầu house, đồng thời công khai rủi ro |
| `WATCHLIST_TOKEN_METADATA_CONFLICT` | Watchlist có một token metadata field khác null | Giữ theo danh sách bắt buộc và để reviewer thấy xung đột |

Các cờ có thể đồng thời xuất hiện. Không cộng chúng thành điểm risk hay xác suất thất bại.

`PARENT_RELATION_NOT_IN_SNAPSHOT` hiện nằm trong candidate-review của 14 row bị giữ ngoài core; các row đó không được đưa vào danh sách định giá. Những flag khác được tính trên row nghiên cứu theo điều kiện tương ứng.

## Điều kiện khiến estimate không đáng tin

- Target chỉ có 128 comparable; category holdout cho thấy `Prediction Market` (`n=1`) sai số log rất lớn.
- Error của MCAP/TVL ở cả hai đuôi gần 2,6 log MAE; trung vị cohort dễ hơn nhưng không đại diện cho extreme protocols.
- Rank correlation của Model B ở LOO là 0,329. Model C/Kit starter cho rank correlation cao hơn một số phép thử; đổi model sẽ thay thứ tự chứ không làm uncertainty biến mất.
- Dữ liệu thiếu revenue, fee, users, tokenomics, circulating supply, market liquidity, parent relationship, chain quality, incentive budget và lịch sử nhiều thời điểm.
- Watchlist bắt buộc có thể giữ các trường hợp mâu thuẫn với heuristic name/category; không dùng heuristic đó để âm thầm vi phạm coverage.

## Nguyên tắc hiển thị giai đoạn 3

1. Ghi rõ “giá trị market cap giả định nếu phát hành token”, snapshot date và nguồn.
2. Đặt khoảng estimate và số peer gần điểm định giá; không gọi chúng là xác suất hay confidence percentage.
3. Tách badge “house watchlist” khỏi tín hiệu candidate outsider; hiển thị các rule/risk reason ngay trên detail.
4. Không hiển thị airdrop profit, issuance likelihood, guaranteed rewards hay token price như thể đã có dữ liệu.
5. Farm plan sau này phải có tài liệu protocol chính thức, thời lượng, chi phí/gas và caveat riêng; không suy chúng từ estimate MCAP.

## Evidence và product risks trong Stage 3A

- `evidence_quality` A/B/C thể hiện mức độ hoàn chỉnh của source review theo [PROTOCOL_VERIFICATION.md](PROTOCOL_VERIFICATION.md); đây không phải xác suất, score alpha hay lợi suất kỳ vọng.
- Mỗi row có `sources`, `verification_date`, `farm_plan_status`, `risks` và `data_limitations`. Với nguồn không đủ cho exact snapshot slug, farm plan chỉ yêu cầu xác minh danh tính/contract/eligibility/exit; không tạo giao dịch mẫu.
- Risk list giữ theo sản phẩm: curator/underlying-market, oracle/liquidation, RWA issuer/legal claim, bridge/wrapped asset, async settlement, points/reward uncertainty, eligibility và redemption/liquidity.
- Farm plan không hướng dẫn wash trading, Sybil, self-dealing hay tăng volume giả. Hoạt động thông thường chỉ được nêu khi nguồn chính thức xác nhận cơ chế và luôn kèm rủi ro; không có giao dịch thật trong giai đoạn này.
- Snapshot `token_status` của board bắt buộc theo schema Kit; sidecar phân biệt snapshot fields null với thông tin first-party được xác minh sau snapshot. Không kết luận token chưa tồn tại chỉ từ metadata null.

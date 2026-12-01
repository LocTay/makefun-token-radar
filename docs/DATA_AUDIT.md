# Kiểm toán snapshot

## Nguồn và tính toàn vẹn

- Snapshot chính thức trong Kit: `input/snapshot.json`.
- SHA-256: `42A71213519479F3A180CC5010CBBF6BD18A2447FA0AD29E4C5122B6C9184393`. `kit.json` để `dataset_sha256: null`, nên hash này là dấu vân tay cục bộ để khóa dữ liệu đã khảo sát, không phải chữ ký/hash được nhà tổ chức công bố.
- `as_of`: 2026-11-14; nguồn: DefiLlama `https://api.llama.fi/protocols`; fetched: `2026-11-14T01:18:33.201Z`; `floor_usd`: 50.000.000.
- Archive Kit SHA-256: `3CBE9AD3E8391222803406D57CD5B9806FF1FE0952B72DD2A9EE7BF99D30D1FF`; giải nén ngoài repo. Manifest có 20 file: 20/20 kích thước và SHA-256 khớp; không có đường dẫn tuyệt đối hoặc traversal trong danh sách tar.

## Cấu trúc và chất lượng dữ liệu

Snapshot có 758 protocol, đúng 10 field trên từng hàng, thứ tự slug tăng dần. Không có slug trùng, tên trùng sau chuẩn hóa, bản ghi lặp, field bắt buộc bị thiếu, category null, TVL <=0, ngày không hợp lệ hoặc `listed_at` sau ngày snapshot.

| Trường/kiểm tra | Kết quả |
|---|---:|
| Protocol | 758 |
| Watchlist | 40 slug duy nhất; tất cả có trong protocols và đạt kiểm tra cơ bản |
| `listed_at` null | 113 |
| `change_7d` null | 4 |
| `mcap_usd` null | 614 |
| `mcap_usd` bằng 0 | 15 |
| `mcap_usd` âm | 1 |
| `gecko_id` và `symbol` đều null | 342 |
| Cả hai định danh token cùng có | 158 |
| Chỉ có `symbol` | 258 |
| Chỉ có `gecko_id` | 0 |

Có một mcap âm: AUTOfinance = -1; loại các mcap <=0 khỏi nhóm comparable. 258 hàng chỉ có symbol không thể được xem là nhóm chắc chắn trước-token. Có 14 hàng có cả hai định danh token nhưng mcap null.

## Phân bố

### TVL (USD)

| Phân vị | Giá trị |
|---|---:|
| Min | 5.007.171 |
| P25 | 12.044.760 |
| Median | 33.419.734 |
| P75 | 134.857.246 |
| P90 | 710.959.752 |
| P95 | 2.385.373.011 |
| Max | 116.083.653.379 |

Độ lệch phải rất lớn; dùng log-scale khi mô hình hóa/hiển thị so sánh, không dùng thang tuyến tính thô làm căn cứ duy nhất.

### Category và chain

Không có category null. Các nhóm lớn nhất:

| Category | Số protocol |
|---|---:|
| Dexs | 99 |
| Liquid Staking | 78 |
| Lending | 75 |
| CEX | 56 |
| Bridge | 55 |
| Risk Curators | 39 |
| Yield | 39 |
| RWA | 33 |
| Canonical Bridge | 32 |
| Onchain Capital Allocator | 29 |
| Derivatives | 26 |

Các nhóm chain lớn: Ethereum 424; Arbitrum 188; Binance 178; Base 176; Solana 152; Avalanche 125; Polygon 122; Optimism 117; Bitcoin 105; Hyperliquid L1 71. Số chain mỗi protocol: min 1, P25 1, median 1, P75 4, P90 12, P95 21, max 176. Đây là độ rộng chain của danh sách, không phải số liệu độc lập về thanh khoản hay người dùng.

### Tăng trưởng 7 ngày và tuổi

`change_7d` (%): min -72,7093; P25 -11,5391; median -8,2467; P75 -2,5055; P90 0,6476; P95 5,7711; max 4.448,4747. Các giá trị >100%: Monolith Market 162,8578%; Nuva 160,8009%; Shift Defi 4.448,4747%. Anemoy Capital là -72,7093%. Không winsorize trong nguồn; mọi giới hạn hóa phải nằm trong feature transform có thể giải thích.

Có 645 ngày niêm yết; tính tuổi theo `as_of`, không dùng thời gian chạy: min 2 ngày; P25 366; median 677; P75 1.100; P90 1.477; P95 1.685; max 1.851. 113 hàng không có ngày niêm yết; giữ trạng thái tuổi chưa biết, không bịa ngày.

## Token comparable và phân bố định giá

Có 128 hàng có `mcap_usd > 0`. Market cap: min $48.331; P10 $471.137; P25 $2.523.453; median $10.516.958; P75 $37.592.530; P90 $190.621.074; P95 $901.671.433; max $2.646.363.290.

Tỷ lệ market cap/TVL trên 128 comparable: min 0,00025196; P10 0,013409; P25 0,0441265; median 0,204905; P75 1,04345; P90 2,9747; P95 12,1602; max 400,2045 (Rain, Prediction Market). Đuôi rất nặng khiến trung bình tỷ lệ và hồi quy không robust có thể bị chi phối mạnh.

Mẫu theo category nhỏ và không đồng đều: Lending 15; Dexs 11; CEX 9; Liquid Staking 9; RWA 9; Yield 9; Canonical Bridge 8; Basis Trading 7; Bridge 6; nhiều category khác chỉ có 1–4 comparable. Cần pooling/shrinkage về prior rộng và thể hiện độ bất định; median riêng category không shrink không đáng tin cậy ở nhóm nhỏ.

## Watchlist và khả năng đạt 100 hàng

40 slug watchlist (giữ nguyên slug):

`armitage-by-wintermute`, `axis`, `b14g`, `bittensor-dtao`, `clearstar`, `curvance`, `doppler-finance`, `ember`, `firelight`, `galaxy-curation`, `gami-labs`, `gauntlet`, `hive-protocol`, `hyperithm`, `infinifi`, `k3-capital`, `keyrock`, `lagoon`, `lightning-network`, `lofty`, `mezo-earn`, `noble`, `nonce-capital`, `onre`, `opentrade`, `plume-vaults`, `r25`, `reti-pooling`, `rockawayx`, `saturn`, `steakhouse-financial`, `symbiotic`, `tori-finance`, `tulipa-capital`, `tydro`, `upshift`, `usdd`, `valos`, `veda`, `yuzu-money`.

Trong 342 hàng có cả hai token identifier null, áp dụng sàng lọc sơ bộ các category Bridge, Canonical Bridge, Liquid Staking, Liquid Restaking, Restaked BTC, CEX; tên có whole-word wrapped/staked/staking; hậu tố phiên bản; và tiền tố sàn Binance, Coinbase, Bybit, Kraken, Bitget, OKX, Bitfinex, Gemini. Quy tắc loại 144 hàng (có chồng lấn), còn 198 ứng viên sơ bộ: 40 watchlist và 158 ngoài watchlist. Như vậy có đủ số lượng sơ bộ để làm board >=100 hàng mà không lấp bằng các protocol có token.

**Giới hạn:** 158 outsider chưa được nhà tổ chức xác nhận là đủ điều kiện riêng. Snapshot chỉ có 10 field, không có `parentProtocol`; một protocol có thể là sản phẩm phái sinh/wrapper của protocol khác mà không lộ qua category/tên. Watchlist chính thức đáng tin cậy nhất; outsider cần gắn cờ bất định và sàng lọc cẩn trọng. Không thay đổi snapshot, không nội suy token hay market cap.

## Hàm ý cho giai đoạn 2

- So sánh định giá trên 128 comparable có mcap dương, không dùng 630 hàng còn lại làm target huấn luyện.
- Bắt buộc xử lý outlier bằng log scale/robust loss hoặc winsorize có khai báo; dùng phân tích độ nhạy với/không có outlier.
- Giữ các field null thành unknown; không xem symbol-only là token evidence hoàn chỉnh, nhưng cũng không mặc định đó chắc chắn là pre-token.
- Báo cáo số comparable theo cohort và OOF error; tránh khẳng định backtest theo thời gian vì chỉ có snapshot cắt ngang.
- Dùng `as_of` làm mốc tuổi cố định để output xác định, dù chạy ở ngày khác.

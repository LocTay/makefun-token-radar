# TokenScope V3 · Stage 7A — nghiên cứu định giá

## Quyết định

**Giữ Model B và khoảng định giá V2.** Elastic Net là đối thủ tốt nhất theo trung bình không trọng số của ba thước đo MAE. Điểm tổng hợp của Elastic Net là **1,7048**, cao hơn **1,6965** của B. Elastic Net giảm nhẹ MAE khi giữ nguyên cả category ngoài train và trong grouped CV. Model B vẫn tốt hơn về LOO MAE, LOO RMSE và LOO Spearman. Ở mức danh nghĩa 90%, khoảng Elastic Net đối xứng theo residual inner-grouped phủ thêm một hàng nhưng rộng hơn khoảng Model B hiệu chỉnh cùng cách. Không có mô hình nào vượt đủ các điều kiện thay thế.

Nhánh `tokenscope-v3` xuất phát từ V2 `cd779bd9ea08d0fc0611dfecafc3a739cd2d1599`. Snapshot chính thức ngày 2026-11-14 giữ 758 protocol. Board giữ 100 protocol và 40/40 watchlist. Nghiên cứu chỉ dùng 128 comparable V2 có market cap dương và có ít nhất một định danh token. Mỗi thiết kế OOF đánh giá đủ 128 hàng cho mọi mô hình. Board và dossier sinh lại khớp từng byte với V2. Phần mã giao diện trong dossier là **61.830/65.536 byte**.

## Tái lập thí nghiệm

Chạy tại commit 7A `ac0dca497be8f61fd6d3691b9986434e32760c10` với Node 22.18 trở lên và snapshot chính thức đã giải nén. Script kiểm tra checksum board và dossier V2, nên cần generator tại commit này. Kết quả nghiên cứu được sinh vào thư mục `output/` được Git bỏ qua.

```powershell
$snapshot = 'C:\path\to\token-radar-01-kit\input\snapshot.json'
node --import ./scripts/offline-network-guard.mjs scripts/stage7a-valuation.mjs $snapshot output/stage7a
$env:MAKEFUN_SNAPSHOT = $snapshot
$env:TOKENSCOPE_SNAPSHOT = $snapshot
node --test test/*.test.mjs
```

Kiểm tra cục bộ đạt **17/17 test**. Hai lượt nghiên cứu chặn mạng tạo năm tệp JSON giống nhau từng byte. Replay khớp 100/100 giá trị board và 128/128 residual ở mỗi thiết kế LOO và LOCO theo độ chính xác sáu chữ số của artifact V2.

| Đầu ra trong `output/stage7a/` | Nội dung |
|---|---|
| `model-comparison.json` | Danh mục mô hình, thước đo, quyết định và checksum replay V2 |
| `oof-predictions.json` | Dự đoán log theo từng dòng LOO, LOCO và từng lần grouped. Có train slug, model chọn trong inner CV và khoảng hiệu chỉnh cho các fold grouped |
| `validation-metrics.json` | Phân phối, dữ liệu thiếu, hệ số Model B và sai số theo nhóm |
| `uncertainty-analysis.json` | Kết quả khoảng 50%, 80% và 90% trên fold ngoài, cùng replay chính sách khoảng V2 |
| `ranking-stability.json` | Rank theo từng mô hình, Top 10/20, độ nhạy khi fit lại, nhãn bằng chứng và peer theo protocol |

## Thiết kế kiểm định

Target là `ln(mcap_usd)` của comparable. Khi dự đoán, hàm chỉ nhận nhận diện dòng, TVL, tăng trưởng 7 ngày, ngày niêm yết, category và danh sách blockchain. Mọi phép fit, biến đổi phụ thuộc dữ liệu, imputing, chọn peer và hiệu chỉnh residual đều nằm trong tập train của fold tương ứng. Mười mô hình có cấu hình cố định. Ridge dùng cùng thiết kế với B. Elastic Net dùng phạt 0,06 và trộn L1/L2 bằng nhau. Huber offset giữ hệ số log TVL bằng 1. Category median dùng median toàn bộ train nếu có dưới 5 hàng cùng category. Model A và ensemble A/B giữ shrinkage và trọng số V2.

- **LOO** giữ ngoài từng protocol. **LOCO** giữ ngoài từng category trong 34 category và báo cáo trung bình MAE với trọng số bằng nhau giữa category.
- **Grouped CV** có 3 lần chia, mỗi lần 5 fold chứa các category nguyên vẹn. Các lần dùng seed cố định 771, 2203 và 6047, cân bằng số hàng theo nhóm. Mỗi lần tất cả 128 hàng được dự đoán đúng một lần.
- **Nested selection** chọn ứng viên bằng bốn fold inner grouped trong mỗi outer train. Thước đo inner là trung bình MAE theo hàng và MAE theo category, với biên Spearman giảm tối đa 0,02 và yêu cầu cải thiện tối thiểu 0,03 trước khi rời Model B. Outer labels chỉ dùng đánh giá. Quy trình chọn giữ B ở 14/15 fold, chọn ensemble A/B ở 1/15 fold. MAE ngoài là 1,6816, so với 1,6772 của policy luôn dùng B.
- **Ngưỡng so với B** yêu cầu giảm ít nhất 0,05 log MAE ở LOO, LOCO macro và grouped, giảm Spearman tối đa 0,02 ở LOO lẫn grouped, MAE không cao hơn ở cả ba lần grouped, và tại mức 90% chịu chênh độ phủ tối đa 2,5 điểm phần trăm với sàn 87,5% và độ rộng trung vị không tăng. Quy trình chọn nested cũng phải giảm grouped MAE ít nhất 0,05 với cùng biên Spearman. Đây là ngưỡng ra quyết định thực dụng cho tập nhỏ. Kết quả của một lần chia hoặc một chỉ số có thể dao động vì các tập train chồng lấn.

## So sánh mô hình

MAE, MedAE, RMSE và độ rộng đều theo log tự nhiên. Các cột đầu là LOO. Grouped MAE và ρ là trung bình ba lần chia. Coverage và width là khoảng đối xứng danh nghĩa 90%, hiệu chỉnh bên trong lượt outer grouped đầu tiên. Width là toàn chiều rộng log của khoảng, tương ứng `ln(upper/lower)`.

| Mô hình | MAE | MedAE | RMSE | ρ | Sai số nhân trung vị | LOCO macro MAE | Grouped MAE | Grouped ρ | 90% coverage | Width trung vị |
|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| TVL × global median | 1,8070 | 1,6233 | 2,3095 | 0,4161 | 5,07× | 2,0690 | 1,7783 | 0,4386 | 89,84% | 7,038 |
| Kit starter | 1,7790 | 1,6317 | 2,2928 | 0,4320 | 5,11× | 2,0466 | 1,7790 | 0,4320 | 89,06% | 6,837 |
| Model A · category shrinkage | 1,8010 | 1,6454 | 2,3020 | 0,4102 | 5,18× | 2,0690 | 1,7783 | 0,4386 | 89,84% | 7,038 |
| Comparable neighbor | 1,9155 | 1,4259 | 2,4695 | 0,2427 | 4,16× | 1,8758 | 1,8117 | 0,2673 | 88,28% | 7,522 |
| **Model B · Huber Ridge** | **1,6416** | 1,3728 | **2,1652** | 0,3286 | 3,95× | 1,7707 | 1,6772 | 0,3146 | 87,50% | 7,070 |
| Ensemble A/B | 1,6753 | 1,3649 | 2,1778 | 0,3762 | 3,92× | 1,8827 | 1,6766 | 0,4030 | 89,06% | 7,004 |
| Ridge | 1,6704 | **1,3416** | 2,1881 | 0,3270 | **3,83×** | 1,7751 | 1,6886 | 0,3127 | 87,50% | 7,196 |
| **Elastic Net** | 1,6724 | 1,3483 | 2,1910 | 0,3204 | 3,85× | **1,7683** | **1,6738** | 0,3278 | 88,28% | 7,263 |
| Huber với TVL offset | 1,8431 | 1,7210 | 2,3599 | 0,3868 | 5,59× | 2,0940 | 1,8400 | 0,3794 | 89,06% | 7,494 |
| Category median riêng | 1,8596 | 1,5623 | 2,4015 | 0,4077 | 4,77× | 2,0690 | 1,7783 | 0,4386 | 89,84% | 7,038 |

Độ lệch chuẩn grouped MAE qua ba lần của B là 0,0112 và của Elastic Net là 0,0127. Chênh grouped MAE giữa hai mô hình chỉ 0,0034. LOCO macro chênh 0,0024. Các mô hình thay category bằng global anchor khi thiếu peer có thể cho kết quả grouped giống nhau vì toàn bộ category test bị giữ ngoài train.

## Kiểm toán dữ liệu và nguyên nhân khoảng rộng

| Thống kê | Comparable có token (128) | Board (100) |
|---|---:|---:|
| TVL P5 / P50 / P95 | 6,06 / 32,58 / 2.710,02 triệu USD | 6,35 / 28,13 / 499,82 triệu USD |
| Market cap P5 / P50 / P95 | 0,18 / 10,71 / 833,16 triệu USD | 100 hàng không có target dương |
| MCAP/TVL P5 / P50 / P95 | 0,007× / 0,214× / 9,70× | Không có target |
| Tuổi ghi nhận median, thiếu | 1.000 ngày, 33 | 518,5 ngày, 2 |
| Tăng trưởng tuần median, thiếu | −9,31%, 0 | −3,30%, 1 |
| Tăng trưởng tuần tuyệt đối trên 100% | 0 | 2 |

- MCAP/TVL quan sát trải từ 0,000252× đến 400,20×. LOO của B có MAE 2,605 và 2,613 ở hai quintile biên của MCAP/TVL và 0,713 ở quintile giữa. Quintile dùng target để chẩn đoán sau dự đoán. Các protocol có sai số lớn nhất gồm `xdai-stake-bridge` (+6,92 log), `rain` (−6,35) và `aave-v2` (−5,31). Các hàng này vẫn được giữ. Dấu dương là ước lượng cao hơn market cap ghi nhận.
- Mẫu priced có 34 category, board có 21. Lending có 15 comparable, median MCAP/TVL 0,132× và LOO MAE 2,038. Dexs có 11, median 0,342× và MAE 1,823. Canonical Bridge có 8, median 0,746× và MAE 2,162. Risk Curators có 24 hàng trên board và chỉ 1 comparable. Trên board, 59/100 hàng có dưới 5 peer cùng category và 5/100 không có peer cùng category.
- Ethereum xuất hiện ở 91/128 comparable và 55/100 hàng board. Base có 38/128 và 26/100. Solana có 20/128 và 16/100, median MCAP/TVL comparable 0,088× so với 0,191× của Ethereum. Protocol có thể thuộc nhiều chain nên các nhóm chồng lấn. Kết quả theo chain là mô tả, còn Model B dùng số chain và category.
- Hệ số Model B trên đầu vào chuẩn hoá là +0,9252 cho log TVL, −0,1782 cho tăng trưởng asinh, −0,0300 cho log tuổi và +0,0786 cho log số chain. Category là biến chỉ báo. Lending có hệ số −0,4650 so với baseline khi giữ các biến khác cố định. Trên board, độ trải P95−P5 của phần đóng góp TVL là 2,071 log; tăng trưởng là 0,871 log. Hệ số và đóng góp mô tả liên hệ khớp mẫu. Training không có cờ thiếu tăng trưởng, nên hệ số cờ đó bằng 0 và case thiếu trên board chưa được kiểm chứng.

## Kiểm định khoảng dự đoán

Residual có dấu là `actual − predicted`. Đã so sánh quantile sai số tuyệt đối, quantile hai đuôi có dấu, và quantile chuẩn hoá bằng quy mô lỗi theo hai dải TVL chia tại 50 triệu USD. Phương án theo TVL dùng shrinkage trọng số `n/(n+25)`. Mỗi fold ngoài chỉ dùng residual cross-fit sinh bên trong train. Khi replay đúng chính sách V2, mỗi outer train chạy thêm LOO và LOCO nội bộ. Category test chưa từng xuất hiện nên nhánh V2 dùng bán kính lớn hơn của hai hiệu chỉnh.

| Model B | Mức danh nghĩa | Độ phủ ngoài | Độ rộng log trung vị | Mean interval score ↓ |
|---|---:|---:|---:|---:|
| Replay chính sách V2 | 90% | 87,50% | 7,310 | 9,749 |
| Residual đối xứng | 50% | 50,78% | 2,618 | 5,499 |
| Residual đối xứng | 80% | 80,47% | 5,554 | 8,141 |
| Residual đối xứng | 90% | 87,50% | 7,070 | 9,908 |
| Hai đuôi có dấu | 90% | 86,72% | 7,161 | 10,133 |
| Theo dải TVL | 90% | 87,50% | 7,069 | 9,984 |

Interval score phạt độ rộng cộng với khoảng cách vượt biên nhân `2/(1 − nominal)`. Trong ca chuyển category, V2 và phương án đối xứng đều phủ 112/128 hàng ở mức danh nghĩa 90%. Phương án đối xứng hẹp hơn nhẹ nhưng còn dưới độ phủ mục tiêu và chịu phạt ca lệch biên lớn hơn. Phương án theo dải TVL đạt 85,53% ở nhóm dưới 50 triệu USD và 90,38% ở nhóm còn lại. Giữ bán kính V2 hiện hành `exp(3,617668) ≈ 37,25×` mỗi phía. LOCO V2 có q90 `3,546830`. Các mức danh nghĩa đo sai số dữ liệu cắt ngang và không định lượng khả năng dự án phát hành token.

Conformal prediction cần giả định về tính trao đổi của điểm calibration và test phù hợp với loại đảm bảo muốn công bố. Với nhóm category nhỏ và chênh lĩnh vực giữa priced và board, chưa có căn cứ để áp dụng đảm bảo phủ cho từng protocol, từng category hoặc thời điểm launch. Nghiên cứu dùng hiệu chỉnh thực nghiệm và không gắn nhãn conformal. [Barber và cộng sự, *The limits of distribution-free conditional predictive inference*](https://arxiv.org/abs/1903.04684)

## Độ nhạy thứ hạng và giới hạn

| Đối chiếu với rank Model B đầy đủ | Spearman | Trùng Top 10 | Trùng Top 20 | Dịch hạng lớn nhất |
|---|---:|---:|---:|---:|
| Elastic Net | 0,9774 | 7/10 | 19/20 | 21 |
| Ridge | 0,9720 | 7/10 | 18/20 | 26 |
| Ensemble A/B | 0,9544 | 8/10 | 19/20 | 25 |
| Comparable neighbor | 0,5507 | 3/10 | 12/20 | 81 |

Khi fit lại B trên 15 tập outer train và dự đoán lại cùng board, Top 10 trùng 7–10 và Top 20 trùng 13–20 so với fit đầy đủ. Ví dụ Steakhouse Financial hạng 1 theo B, hạng 1–9 giữa mười mô hình và hạng 1–2 qua các refit B. Hồ sơ có evidence grade A và một peer cùng category. Evidence grade mô tả nguồn nghiên cứu, còn số peer và khoảng hạng mô tả độ nhạy. Hai thông tin này được xuất riêng, không cộng vào implied market cap hay tạo rank điều chỉnh rủi ro.

Chỉ các protocol đủ điều kiện ghi nhận giá trị token có nhãn. Độ lệch này đi cùng khác biệt về tuổi, TVL, category và quyền kinh tế của token. Snapshot không có thông tin đủ về quyền hưởng doanh thu, cung lưu hành hay lịch sử launch để hiệu chỉnh thiên lệch chọn mẫu. 128 hàng có 34 category và không có CoinGecko ID không-null bị lặp, nhưng quan hệ kinh tế giữa các contract, phiên bản và chain vẫn có thể tồn tại. Grouped và LOCO giúp thử khả năng chuyển category. LOO có thể lạc quan với các protocol liên quan và các thử nghiệm này dùng một snapshot cắt ngang duy nhất. Cấu hình cố định cùng vòng nested giới hạn rủi ro tối ưu quá mức trong 7A. Đánh giá ngoài mẫu ở đây là giữa các hàng snapshot, chưa có kiểm chứng theo thời gian hoặc ground truth launch trên board.

# Model validation — kết quả thực nghiệm

Ngày chạy: 2026-12-01. Snapshot là Kit chính thức `as_of=2026-11-14`, SHA-256 `42A71213519479F3A180CC5010CBBF6BD18A2447FA0AD29E4C5122B6C9184393`. Mọi metric dưới đây đo sai số trên **log market cap** của 128 protocol có token và `mcap_usd > 0`; chúng không phải dự báo tương lai.

## Thiết kế kiểm định

1. **LOO:** 128 fold, mỗi lần giữ lại một comparable. Mọi imputation, chuẩn hóa, category pooling, shrinkage và fit chỉ dùng 127 hàng train.
2. **Leave-one-category-out (LOCO):** giữ trọn một category ra ngoài. Báo cáo cả MAE trung bình không trọng số giữa category và metric pooled theo row. Category unseen không có peer effect.
3. **Repeated grouped CV:** 5 lần lặp, mỗi lần 5 fold; các protocol cùng category luôn ở cùng fold. Hash và seed cố định (`1907, 3119, 20117, 49157, 65521`); mỗi protocol được dự đoán đúng một lần trong từng lần lặp.
4. **Nhóm quan hệ tên:** tìm tiền tố tên lặp không chung chung trong snapshot để thử holdout nhóm liên quan. Sau khi loại tiền tố generic `yield`, không còn nhóm comparable có thể kiểm tra. Snapshot không có `parentProtocol`; vì vậy đây không phải kiểm soát đầy đủ leakage theo chủ sở hữu.
5. **Nhóm sai số:** LOO được chia quintile theo TVL và theo MCAP/TVL thực tế, chỉ để mô tả. Các ranh giới nhóm không tham gia fit hoặc chọn model. Cross-sectional OOF **không phải temporal backtest**.

## So sánh mô hình

MAE, median absolute error và RMSE đều là đơn vị log; `rho` là Spearman giữa log market cap thực và dự đoán trong LOO. `≤2x/≤5x` là tỷ lệ hàng có sai số nhân nằm trong giới hạn đó.

| Model | LOO MAE | LOO MedAE | LOO RMSE | LOO rho | ≤2x | ≤5x | LOCO MAE trung bình category | Grouped 5×5 MAE (SD) |
|---|---:|---:|---:|---:|---:|---:|---:|---:|
| TVL × median ratio | 1,8070 | 1,6233 | 2,3095 | 0,416 | 28,1% | 48,4% | 2,0690 | 1,7991 (0,0146) |
| Kit starter | 1,7790 | 1,6317 | 2,2928 | **0,432** | 29,7% | 50,0% | 2,0466 | 1,7790 (0,0000) |
| Model A — category shrinkage | 1,8010 | 1,6454 | 2,3020 | 0,410 | 25,0% | 48,4% | 2,0690 | 1,7991 (0,0146) |
| Model D — nearest comparable, thăm dò | 1,9155 | 1,4259 | 2,4695 | 0,243 | 23,4% | 54,7% | 1,8758 | 1,8330 (0,0234) |
| **Model B — Huber ridge (được chọn)** | **1,6416** | 1,3728 | **2,1652** | 0,329 | **34,4%** | 58,6% | **1,7707** | 1,7391 (0,0410) |
| Model C — ensemble A/B 50/50 | 1,6753 | **1,3649** | 2,1778 | 0,376 | 28,1% | **59,4%** | 1,8827 | **1,7003 (0,0181)** |

LOCO pooled MAE/Spearman lần lượt là: baseline TVL `1,7982 / 0,422`; Kit starter `1,7790 / 0,432`; A `1,7982 / 0,422`; D `1,8251 / 0,232`; B `1,6913 / 0,323`; C `1,6940 / 0,386`.

### Quyết định mô hình

Chọn **Model B** theo quy tắc đã dùng trong engine: score bằng trung bình LOO MAE và LOCO MAE trung bình theo category; trong khoảng một standard error category của score nhỏ nhất thì ưu tiên model đơn giản hơn. B có score `1,706129`, thấp nhất trong tập chọn; ngưỡng one-SE `1,905930`. Không fit trọng số ensemble theo OOF.

B có MAE/RMSE, tỷ lệ LOO trong-2x và LOCO MAE trung bình theo category tốt nhất. Tuy vậy B **không** dẫn đầu mọi mục tiêu: Kit starter có Spearman cao nhất; C có MedAE thấp hơn chút, tỷ lệ `≤5x` và Spearman cao hơn B, pooled LOCO rho cao hơn B và sai số grouped lặp thấp hơn/ổn định hơn. Chênh lệch này cho thấy bảng xếp hạng vẫn còn yếu: Spearman LOO của B chỉ `0,329`. B được giữ vì mục tiêu chính ở giai đoạn này là ước lượng market cap với lỗi chuyển category thấp hơn, không phải vì vượt C ở mọi tiêu chí. Khi bước sang board, cần giữ caveat này dễ nhìn.

Model D được đưa vào như challenger sau khi bộ lựa chọn chính hình thành; D có median log error và LOCO trung bình cạnh tranh nhưng LOO MAE/RMSE/Spearman kém. D không tham gia quyết định cuối, tránh đổi tập mô hình sau khi đã xem kết quả.

## Sai số theo cohort và outlier

| Cohort LOO | n | Model B MAE log | Model C MAE log |
|---|---:|---:|---:|
| TVL Q1 (thấp) | 26 | 1,5957 | 1,6730 |
| TVL Q2 | 25 | 2,0668 | 2,0842 |
| TVL Q3 | 26 | 1,4041 | 1,3908 |
| TVL Q4 | 25 | 1,6734 | 1,6142 |
| TVL Q5 (cao) | 26 | 1,4856 | 1,6277 |
| MCAP/TVL Q1 (thấp) | 26 | 2,6048 | 2,7115 |
| MCAP/TVL Q2 | 25 | 1,3150 | 1,2046 |
| MCAP/TVL Q3 | 26 | 0,7127 | 0,4395 |
| MCAP/TVL Q4 | 25 | 0,9224 | 1,1028 |
| MCAP/TVL Q5 (cao) | 26 | 2,6129 | 2,8781 |

Sai số lớn ở hai đuôi MCAP/TVL; category trung gian dễ dự đoán hơn. Một số lỗi LOO Model B lớn nhất:

| Protocol | Category | `|log error|` | Đặc điểm lỗi |
|---|---|---:|---|
| `xdai-stake-bridge` | Canonical Bridge | 6,9222 | overestimate |
| `rain` | Prediction Market | 6,3534 | underestimate |
| `aave-v2` | Lending | 5,3132 | underestimate |
| `bitway-earn` | Basis Trading | 5,1567 | underestimate |
| `gravity-bridge` | Bridge | 5,0476 | overestimate |
| `concentrator` | Yield | 5,0223 | overestimate |
| `nexo` | CEX | 4,4331 | underestimate |
| `obol` | Staking Pool | 4,3276 | overestimate |

LOCO tệ nhất là `Prediction Market` (`n=1`, MAE 6,3534), tiếp theo `Liquidity Manager` (`n=1`, 3,6177), `Collateral Management` (`n=1`, 3,4524), `Staking Pool` (`n=2`, 3,2302), `Canonical Bridge` (`n=8`, 2,4353). Nhóm ít mẫu không đủ để gọi là hiệu suất tổng quát của category.

## Khoảng định giá

Với B, LOO absolute-log-error q90=`3,617668` (128 lỗi); category-holdout q90=`3,546830` (128 lỗi). Hệ số `exp(q90)=37,25`; khoảng điểm × `[1/37,25; 37,25]`, làm tròn USD và giới hạn trong `[1, 100.000.000.000.000]`. Do LOO q90 cao hơn category q90, q90 LOO được dùng cho mọi category hiện tại. Khoảng rất rộng và chỉ mô tả sai số mẫu cắt ngang; không bảo đảm độ phủ tương lai.

## Kết quả chạy và kiểm tra

- Một lần chạy engine trên snapshot tạo 140 hàng nghiên cứu và dùng 128 comparable; thời gian đo trong process khoảng 702 ms, RSS cuối lượt khoảng 85 MiB (Node `v24.22.3`, Windows). Đây là phép đo local, không thay thế benchmark trong sandbox giới hạn 1 CPU/1.024 MB/120 giây.
- `node --test test/engine.test.mjs`: 1 test pass, 0 fail; test chạy nghiên cứu hai lần và so sánh bốn file output byte-for-byte.
- Node syntax check thành công cho `main.ts` và năm module `.mjs`.
- Không tải, sửa hoặc dùng dữ liệu ngoài snapshot làm target. Không có historical snapshot nên không có temporal backtest.

## Stage 3A: độ ổn định thứ hạng trên board

Model B được giữ nguyên; giá trị hai family representative được suy ra bằng cùng model đã fit trên 128 comparable gốc, không thêm candidate vào training hoặc validation. Trên 100 hàng cuối, thứ hạng Model B so với từng challenger được tính theo implied USD giảm dần, slug tăng dần khi hòa:

| Challenger | Spearman rank với Model B | Trùng Top 10 | Rank shift lớn nhất |
|---|---:|---:|---:|
| TVL median ratio baseline | 0,9068 | 7/10 | 39 |
| Kit starter | 0,8877 | 8/10 | 43 |
| Model A category robust multiple | 0,8818 | 7/10 | 47 |
| Model C fixed 50/50 ensemble | 0,9544 | 8/10 | 25 |
| Nearest-comparable exploratory challenger | 0,5507 | 3/10 | 81 |

Các số này chỉ mô tả độ nhạy rank trên chính board/snapshot hiện tại, không phải kiểm định độc lập hoặc temporal stability. Model C đồng thuận rank hơn nhưng không thay thế Model B vì quy tắc lựa chọn/validation Stage 2 đã chọn Model B và không có bằng chứng mới đủ để thay đổi mô hình. Nearest-comparable cho thứ hạng biến động lớn hơn nên không được dùng làm production ranker.

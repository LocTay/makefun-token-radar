# TokenScope: phương pháp định giá giai đoạn 2

Ngày kiểm định: 2026-12-01. Snapshot đầu vào: Kit `token-radar-01`, `as_of=2026-11-14`, SHA-256 `42A71213519479F3A180CC5010CBBF6BD18A2447FA0AD29E4C5122B6C9184393`. Snapshot được mở chỉ đọc và không được sửa.

## Mục tiêu và phạm vi

Target là **market capitalization giả định của token nếu protocol phát hành token**, ước lượng USD từ protocol đã có token trong cùng snapshot. Target này không phải xác suất token được phát hành, giá token, FDV, lợi nhuận airdrop hay lời khuyên đầu tư. Mô hình không gán xác suất phát hành hoặc airdrop vì snapshot không có nhãn để huấn luyện chúng.

Đầu vào dùng đúng schema mười trường của snapshot: TVL, thay đổi TVL 7 ngày, category, danh sách chain, ngày bắt đầu được DefiLlama theo dõi và các trường token. Tuổi được tính theo ngày `as_of`, không theo giờ chạy. Model chỉ dùng 128 comparable có `mcap_usd > 0`; ứng viên token-null không đi vào target huấn luyện.

## Ứng viên và comparable

- Giữ đủ 40 slug trong watchlist chính thức.
- Rà soát 158 outsider token-null còn lại sau các điều kiện sàng lọc chính thức.
- 31 outsider có tín hiệu category/sản phẩm/phiên bản mở rộng bị giữ ngoài nhóm core. Đây là rule-screen theo tên/category snapshot, không phải xác minh quan hệ sở hữu từ bên ngoài.
- 14 outsider trên ngưỡng TVL nhưng không có trong watchlist được giữ ở nhóm bất định vì snapshot không có `parentProtocol` và không nêu lý do loại. Sáu trong số 20 row có tín hiệu trên ngưỡng đồng thời chạm rule sản phẩm/phiên bản.
- 13 outsider còn lại được giữ ở nhóm bất định do chia sẻ tiền tố tên không chung chung với một hay nhiều protocol khác. Đây là tín hiệu có thể cùng họ sản phẩm, không khẳng định chúng là bản sao.
- Còn 100 outsider core qua rule screen và 40 watchlist bắt buộc, tổng 140 hàng được định giá nghiên cứu. Trong 100 outsider, 91 có tiền tố không chung chung không lặp; 9 có tên ngắn/generic nên family signal không đủ thông tin và được gắn risk flag. “Core” là trạng thái dựa trên các trường quan sát được, không phải bằng chứng tuyệt đối rằng ngoài đời chưa phát hành token hoặc không có quan hệ cha.

Chi tiết quyết định từng row và giới hạn dữ liệu ở [CANDIDATE_SELECTION.md](CANDIDATE_SELECTION.md). Mã tạo file review cho toàn bộ 758 protocol mỗi lần chạy.

## Biến đổi và xử lý thiếu

- Chỉ `mcap_usd > 0` là target comparable. Hàng có token identifier nhưng market cap null, bằng 0 hoặc âm không được dùng làm nhãn định giá.
- TVL luôn dương theo schema; mô hình hóa bằng `log(TVL)` để giảm độ lệch phải.
- Tăng trưởng dùng `asinh(change_7d / 10)`, làm mềm đuôi cực trị mà không cắt hay sửa dữ liệu nguồn. Giá trị thiếu được thay bằng trung bình của fold train sau biến đổi và đi kèm cờ thiếu.
- Tuổi là `log1p(age_days)`. `listed_at=null` được thay bằng median log-age của fold train và đi kèm cờ thiếu.
- Độ rộng chain là `log1p(chains.length)`. Category được one-hot nếu có ít nhất 5 comparable trong fold train; category ít mẫu và unseen được gom chung.
- Mean, scale, median, imputation, category frequency, shrinkage, neighbor scale và hệ số đều được fit bên trong từng training fold. Không lấy thống kê từ hàng kiểm định để huấn luyện.

## Sáu mô hình được so sánh

Các giá trị log dự đoán chuyển về USD bằng hàm mũ, làm tròn thành USD nguyên dương và giới hạn trong miền schema tối đa 100 nghìn tỷ USD.

### Baseline 0 — multiple TVL toàn cục

`TVL × median_train(log(MCAP / TVL))` trên toàn bộ comparable training fold. Đây là baseline thống kê TVL-only, robust hơn trung bình ratio nhưng không dùng category/age/growth.

### Baseline 1 — starter của Kit

Giữ nguyên công thức Kit: `TVL × 0,25 × growth_multiplier × maturity_multiplier`; growth được giới hạn [-60%, +120%], weight 0,5; maturity từ 0,6 đến 1 trong 1.095 ngày; tuổi thiếu dùng 365 ngày. Đây là heuristic baseline được cung cấp, không được fit từ target.

### Model A — MCAP/TVL robust theo category, có shrinkage

Tính median log(MCAP/TVL) theo category trong training fold rồi co về median toàn cục với trọng số `n / (n + 8)`. Giá trị dự đoán là TVL nhân multiple đã co. Category unseen dùng prior toàn cục. Median và shrinkage hạn chế category ít mẫu cùng một outlier chi phối estimate.

### Model B — hồi quy log-linear Huber + ridge

Target `log(MCAP)` được fit trên intercept, `log(TVL)`, growth asinh, log-age, log chain count, cờ thiếu growth/age và category one-hot đã pooling. Feature số được chuẩn hóa bằng thống kê train fold. Ridge alpha=8; Huber `k=1,345`, 8 vòng IRLS. Đây là mô hình được chọn theo quy tắc sai số định giá đã áp dụng; hệ số và đóng góp được lưu để giải thích từng dự đoán.

### Model C — ensemble cố định A/B

Trung bình 50/50 dự báo log-value của A và B. Trọng số cố định, không tối ưu trên prediction OOF; đây là phép thử blend nhằm đánh giá trade-off sai số, thứ hạng và độ ổn định.

### Model D — nearest comparable robust (challenger thăm dò)

K=7; khoảng cách RMS trên log-TV L, growth asinh, log-age và log chain count được chuẩn hóa bằng median/MAD training fold, cộng penalty 1,25 nếu category khác. Dùng pool cùng category khi pool có ít nhất 3 hàng, nếu không dùng toàn bộ train. Gộp log-MCAP bằng weighted median với trọng số nghịch đảo khoảng cách. Model D được thêm sau khi bộ mô hình chính đã hình thành; vì vậy metric của nó chỉ là challenger thăm dò, không được dùng chọn mô hình cuối để tránh hậu nghiệm hóa quy tắc chọn.

## Quy tắc chọn và xếp hạng

Quy tắc chính dùng trung bình hai MAE log: (1) leave-one-protocol-out có trọng số theo row và (2) leave-one-category-out, mỗi category có trọng số bằng nhau. Chọn mô hình chính có score nhỏ nhất; quy tắc one-standard-error cho phép mô hình đơn giản hơn nếu nằm trong một sai số chuẩn category. Model C luôn giữ weight 50/50. Model D bị loại khỏi tập chọn như đã nêu.

Ở snapshot hiện tại, Model B đạt score 1,706129; ngưỡng một sai số chuẩn là 1,905930. B thắng cả LOO MAE và MAE trung bình theo category holdout. Model C và starter có một số metric thứ hạng/độ ổn định tốt hơn; xem [MODEL_VALIDATION.md](MODEL_VALIDATION.md). Do đó quyết định B ưu tiên độ chính xác market-cap log và transfer MAE, không tuyên bố rằng B tốt nhất ở mọi metric.

Ranking nghiên cứu sắp xếp estimated value giảm dần; nếu USD bằng nhau, slug tăng dần theo thứ tự từ điển. Rank được đánh số duy nhất 1..N; các tiêu chí confidence/risk không thay đổi thứ tự theo estimated value. Đây là ranking output trung gian, chưa phải `board.json` nộp Kit.

## Khoảng giá trị và confidence indicator

Độ rộng khoảng lấy từ phân vị nearest-rank 90% của trị tuyệt đối log residual OOF Model B: LOO `q90=3,617668`; category holdout `q90=3,546830`. Khoảng dùng q90 LOO; với nhóm category thưa dùng số lớn hơn giữa hai q90. Tại snapshot này q90 LOO lớn hơn, tương đương hệ số nhân khoảng 37,25 lần mỗi phía trước khi giới hạn miền USD. Đây là envelope mô tả lỗi trên mẫu cắt ngang, không phải khoảng 90% bảo đảm cho protocol tương lai.

Không tạo confidence score tùy ý. Indicator cho thấy số comparable cùng category, số comparable toàn cục, các trường core bị thiếu, độ bất đồng A/B và q90 OOF đã dùng. Không diễn giải indicator thành xác suất phát hành token hay lợi nhuận airdrop.

## Tái lập và giới hạn

Code không gọi API, không dùng random runtime hay đồng hồ hiện tại; grouped folds dùng hash category với seed cố định, và mọi tie được phá theo slug. Snapshot hash được gắn vào đầu ra. Hai lần chạy cùng input được so sánh byte-for-byte trong test.

Đây là dữ liệu cắt ngang một ngày, không có lịch sử token theo thời gian, doanh thu protocol, tokenomics, nguồn cung pha loãng, người dùng, phí, quan hệ cha hay nhãn airdrop. Các kiểm định OOF không phải temporal backtest và không chứng minh market cap tương lai. Các giới hạn này cần xuất hiện rõ ở giao diện giai đoạn 3.

## Stage 3A: candidate set và board

Model B và quy tắc calibration của Stage 2 được giữ nguyên. Nguồn first-party được kiểm tra ngày 2026-12-01 chỉ xác minh danh tính/sản phẩm, token metadata và farm guidance; các phát hiện sau `snapshot.as_of=2026-11-14` không đi vào TVL, comparable labels, feature, fitted coefficients, implied value, range hoặc rank.

Board chọn đủ 40 watchlist bắt buộc và 60 outsider: 58 outsider core còn lại sau 42 source-based exclusions và hai family representatives đã xác minh (`exponent-yield-exchange`, `felix-cdp`). Hai hàng được dự đoán bằng cùng Model B đã fit; chúng không tham gia tập comparable, refit hay validation. 25/27 hàng bất định còn lại vẫn bị giữ ngoài board.

Valuation vẫn là hypothetical token market capitalization nếu protocol có token; đây không phải giá token, FDV, xác suất phát hành, airdrop eligibility hay lợi nhuận farm. Range dùng OOF q90 absolute-log-error như Stage 2, không thu hẹp theo kết quả board.

Chi tiết source cutoff và quyết định outsider ở [CANDIDATE_SELECTION.md](CANDIDATE_SELECTION.md), [PROTOCOL_VERIFICATION.md](PROTOCOL_VERIFICATION.md), [SOURCE_REGISTRY.md](SOURCE_REGISTRY.md). Nội dung farm research xem [FARM_RESEARCH.md](FARM_RESEARCH.md).

## Giai đoạn 4: cách đọc dashboard

- Biểu đồ và bảng so sánh đặt ước lượng điểm cùng hai cận OOF trên trục log USD chung. Khoảng chồng lấn làm giảm ý nghĩa của chênh lệch nhỏ về thứ hạng. Biểu đồ drivers hiển thị đóng góp có dấu vào log(MCAP) và tách ảnh hưởng của chỉ báo thiếu dữ liệu.
- Comparable hiển thị tối đa năm protocol có market cap quan sát dương trong cùng category. Thứ tự dựa trên khoảng cách TVL log, số chain, tăng trưởng đã biến đổi và tuổi. Danh sách dùng để đối chiếu với dự báo từ Model B, vốn fit trên toàn bộ mẫu huấn luyện.
- Thống kê và CSV phản ánh các bộ lọc đang áp dụng. Một protocol có thể được tính trong nhiều blockchain. Trạng thái nguồn mô tả mức độ xác minh của bằng chứng. Các mốc tiền và thời gian trên Farm Roadmap là ước lượng công sức nghiên cứu. Phí và thời gian thực hiện cần đối chiếu theo từng deployment.

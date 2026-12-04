# Giai đoạn 7C · Mở rộng phạm vi nghiên cứu protocol

Rà soát nguồn ngày **04/12/2026**. Board xếp hạng **106 protocol**, gồm **40/40 watchlist chính thức** và **66 ứng viên ngoài watchlist**. Nguồn đầu vào là snapshot ngày **14/11/2026** với 758 slug. SHA-256 `42A71213519479F3A180CC5010CBBF6BD18A2447FA0AD29E4C5122B6C9184393` khớp manifest của Kit. Quy định yêu cầu ít nhất 100 hàng và toàn bộ watchlist của snapshot. Các protocol ngoài watchlist được xem xét riêng. [Yêu cầu chính thức](https://make.fun/api/competitions/token-radar-01/requirements)

## Phạm vi và quyết định

Đối chiếu **658** slug ngoài board 7B bằng dữ liệu snapshot, quy tắc Kit và sàng lọc trước đó. Trong số này, **416** có ít nhất một trường token và **242** có cả `mcap_usd`, `gecko_id` và `symbol` để trống. **23** hồ sơ được kiểm tra trực tiếp bằng nguồn mới. **6** được đưa lên board, **10** giữ để nghiên cứu thêm và **7** bị loại. **635** hồ sơ còn lại dựa trên quy tắc phân loại hoặc bằng chứng của lần sàng lọc trước. Tổng cộng **652** slug vẫn nằm ngoài board.

Bằng chứng hậu snapshot được ghi riêng, cùng ngày kiểm tra và URL. Sáu hàng mới đều khớp slug và phạm vi sản phẩm, có dữ liệu đầu vào Model B, có quy trình xem trước phù hợp và chưa thấy token giao thức độc lập trong nguồn đã đọc. Các trường token trống chỉ mô tả bản ghi ngày 14/11. Với Aera và Rysk, hồ sơ ghi rõ phiên bản được xem xét. Aera V2 và Loopscale Curation không được tính thêm như các ứng viên độc lập. Các khoản phân bổ của curator trên hạ tầng bên thứ ba có thể chồng lặp với TVL của hạ tầng đó.

| Quyết định trực tiếp | Bằng chứng và lý do |
| --- | --- |
| Loại 7 | Aera V2 và Loopscale Curation trùng họ sản phẩm đã chọn. Aegis yUSD và CIAN có tài liệu nêu token quản trị hoặc token dự kiến. Boros thuộc Pendle. Tempo Stablecoin DEX là chức năng gốc của chain. Xion có công bố địa chỉ contract token. |
| Giữ 10 | Decibel và Mellow có tên token trong tài liệu hoặc đề xuất, tình trạng phát hành chưa xác nhận. Extended có token biên nhận và khả năng phân phối còn bất định. Liminal chưa khớp sản phẩm thay thế với phạm vi snapshot. 3F chưa xác minh quy trình triển khai và thoát hiện hành. Marginfi Lending, Project 0, Origami và hai slug UltraYield còn vướng phạm vi hoặc quan hệ cùng họ. |

| Nhóm kiểm toán snapshot | Hàng |
| --- | ---: |
| Watchlist đã xếp hạng | 40 |
| Ứng viên ngoài watchlist đã xếp hạng | 66 |
| Có token và market cap được ghi nhận | 128 |
| Có định danh token và thiếu market cap | 14 |
| Tín hiệu token bất định | 274 |
| Giữ ngoài board để xác minh thêm, không có bản ghi token | 29 |
| Loại qua sàng lọc hoặc nghiên cứu, không có bản ghi token | 207 |
| **Tổng** | **758** |

## Định giá và thứ hạng

Model B tiếp tục dùng 128 comparable cùng hệ số và vùng sai số thực nghiệm khoảng **×37,25** mỗi phía. Kiểm thử xác nhận cả 100 giá trị, khoảng định giá, biến đóng góp và độ tin cậy của board 7B giữ nguyên. **106/106** giá trị Model B tính lại khớp board trên Chromium. Đánh giá sai số dùng dữ liệu cắt ngang và bao phủ tương lai chưa được kiểm chứng.

| Hạng | Ứng viên mới | Implied market cap (USD) | Sản phẩm dùng trong Farm Plan |
| ---: | --- | ---: | --- |
| 3 | Sentora Curator | 54.047.954 | Vault Morpho OUSD trên Tempo do Sentora quản lý. [Sentora](https://sentora.com/research/articles/sentora-launches-morpho-ousd-vault-on-tempo) |
| 24 | Aera V3 | 17.886.983 | MultiDepositorVault và Provisioner. [Aera](https://docs.aera.finance/entry-exit-with-provisioner) |
| 39 | Loopscale Lending | 10.779.764 | Lệnh cho vay Solana và Earn Vault. [Loopscale](https://docs.loopscale.com/using-loopscale/lend/lend) |
| 41 | vfat.io | 10.545.906 | Vị thế LP qua Sickle trên chain được hỗ trợ. [vfat](https://vfat.io/docs/deposits) |
| 48 | Rysk V12 | 8.354.272 | Báo giá quyền chọn RFQ với tài sản thế chấp. [Rysk](https://docs.rysk.finance/getting-started/solution-rysk-v12) |
| 88 | Pangolins | 4.252.793 | Vault Pangolins USDC trên Base. Nguồn mới giải quyết kết luận cũ chỉ ghi nhận dịch vụ theo dõi. [Pangolins](https://pangolins.io/monitoring/) · [Morpho](https://app.morpho.org/base/vault/0x1401d1271C47648AC70cBcdfA3776D4A87CE006B/pangolins-usdc) |

Sentora Curator vào Top 10 và Top 20 ở hạng 3. OpenTrade từ hạng 10 xuống 11. Hive Protocol từ hạng 20 xuống 21. Các thành viên còn lại giữ thứ tự tương đối.

## Độ phủ Farm Intelligence

Cả **106/106** hàng có Farm Plan, gồm **43** Documented path, **61** Conditional review và **2** Research required. **56/106** hồ sơ đã được kiểm tra trực tiếp qua 7B–7C, gồm 28 hồ sơ quy trình và 28 hồ sơ phạm vi sản phẩm. **48** hồ sơ dựa trên lần đánh giá nguồn trước. Cả **40/40 watchlist** và **20/20 Top 20** đã được kiểm tra trực tiếp ít nhất đến phạm vi sản phẩm.

- Nonce Capital được xác nhận là curator của vault Ether.fi, với quy trình sử dụng gắn với sản phẩm của bên triển khai. Axis được xác định lại theo Axis.to, tách quyền truy cập primary khỏi secondary. Cả hai vẫn ở Conditional review. [Veda](https://veda.tech/ecosystem/nonce-capital) · [Axis Onboard](https://www.axis.to/onboard) · [Axis USDx](https://www.axis.to/insights/Whats-Next-for-USDx-and-Coordinates)
- Cả sáu hồ sơ mới có năm bước riêng theo sản phẩm, gồm quyền truy cập, báo giá, thao tác cốt lõi, theo dõi, rút và điều kiện dừng. Hai thành phần phí có số liệu công bố là phí hiệu suất **10%** của vault Pangolins USDC được nêu và **1,2%** phí auto-harvest tùy chọn của vfat. Gas, tổng phí và phần thưởng để Unknown khi thiếu căn cứ. [Morpho](https://app.morpho.org/base/vault/0x1401d1271C47648AC70cBcdfA3776D4A87CE006B/pangolins-usdc) · [vfat](https://docs.vfat.io/automation/harvest/)
- Chromium kiểm tra Farm Simulator của Pangolins với vốn giả định 500 USD và 37 phút thao tác. Chi phí, thời gian giữ, phần thưởng và tỷ lệ lỗ vẫn để trống. Vốn và thời gian thao tác là giả định lập kế hoạch. Bằng chứng tài liệu chưa xác nhận báo giá hiện hành, thanh khoản khi rút hoặc điều kiện tham gia của từng người dùng.

## Tái lập và kiểm thử

```powershell
$env:MAKEFUN_SNAPSHOT = (Resolve-Path "<KIT_DIR>/input/snapshot.json").Path
$env:TOKENSCOPE_SNAPSHOT = $env:MAKEFUN_SNAPSHOT
node --import ./scripts/offline-network-guard.mjs main.ts --input $env:MAKEFUN_SNAPSHOT --output output/stage7c
node --test test/*.test.mjs
```

**18/18 PASS.** Các bài kiểm tra bao phủ schema board, checksum snapshot, slug và nhóm phân loại, 40/40 watchlist, chặn nhận ứng viên có bằng chứng token hoặc trùng họ, giữ định giá gốc, tái lập byte khi chặn mạng, bộ lọc, so sánh, CSV, dữ liệu chưa biết và Farm Simulator. Chromium được kiểm tra ở viewport desktop 1.440 × 1.200 và mobile 390 × 844. Không ghi nhận lỗi console khi chạy các luồng kiểm tra.

Dossier được dựng bằng helper Kit và có **1.509.250/1.572.864 byte**. Phần văn bản chứa nguyên sáu tệp mã giao diện trong **63.468/65.536 byte**. Ba ảnh PNG gốc từ trình duyệt có kích thước **1.249 × 920**, được đổi kích thước và mã hóa lại để đáp ứng giới hạn ảnh. Ảnh board chứng minh 40/40 watchlist và 758 hàng kiểm toán. Ảnh detail tập trung vào Farm Plan Pangolins. Ảnh filtered hiển thị ba Risk Curator trên Base có Documented path.

| Tệp | Nội dung |
| --- | --- |
| `output/stage7c/candidate-screening.json` | Quyết định, lý do, phạm vi và nguồn cho 658 slug ngoài board cũ |
| `output/stage7c/accepted-candidates.json` | 6 hồ sơ được chọn, hạng và định giá |
| `output/stage7c/excluded-candidates.json` | 652 hồ sơ ngoài board cuối, gồm quyết định giữ hoặc loại |
| `output/stage7c/token-status-audit.json` | Trạng thái snapshot của 758 slug và kết quả kiểm tra nguồn sau snapshot nếu có |
| `output/stage7c/ranking-changes.json` | Hạng cũ và mới, thay đổi Top 10 và Top 20 |
| `output/stage7c/farm-coverage.json` | Độ phủ bằng chứng toàn board, watchlist và Top 20 |
| `output/stage7c/board.json`, `output/stage7c/dossier.json` | Board theo schema và dossier canonical |
| `screenshots/01-board.png`, `02-detail.png`, `03-filtered.png` | Ba ảnh chụp dashboard 7C |

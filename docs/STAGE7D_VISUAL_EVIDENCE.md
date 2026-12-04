# Giai đoạn 7D · Bằng chứng trực quan

TokenScope giữ **106 protocol**, **40/40 watchlist**, **66 protocol ngoài watchlist** và **758 protocol được kiểm toán** theo snapshot Kit ngày 14/11/2026. Board 7D khớp từng byte với board 7C. Dữ liệu dashboard, snapshot audit, tham số và kết quả kiểm định Model B, Farm Plan và thứ hạng cũng khớp từng byte.

## Trình bày nghiên cứu

Phần đầu board thu gọn tiêu đề và đặt độ phủ Kit gần bảng xếp hạng. Dòng phân loại tách các hàng chưa ghi nhận token trong board khỏi **128** bản ghi có market cap, **14** bản ghi có định danh và thiếu market cap, và **274** trường hợp bất định. Thẻ Model B dẫn đến phần nghiên cứu và replay hiện có.

Model Replay trình bày kết quả của **10 mô hình** trên **128 comparable**. Các chỉ số dưới đây lấy từ [nghiên cứu 7A](STAGE7A_VALUATION_RESEARCH.md).

| Thước đo | Model B | Elastic Net |
| --- | ---: | ---: |
| LOO log MAE | 1,6416 | 1,6724 |
| LOO Spearman | 0,3286 | 0,3204 |
| Grouped CV log MAE | 1,6772 | 1,6738 |
| LOCO macro log MAE | 1,7707 | 1,7683 |
| Trung bình ba thước đo MAE | 1,6965 | 1,7048 |

Model B dẫn ở LOO. Elastic Net có mức cải thiện nhỏ khi giữ nguyên category ngoài tập huấn luyện và chưa đạt ngưỡng thay thế 7A. Trên board **100 hàng của thí nghiệm 7A**, hai mô hình trùng **7/10 Top 10** và **19/20 Top 20**. Qua 15 lần fit lại Model B, mức trùng tương ứng là **7–10/10** và **13–20/20**. Phần định giá giữ khoảng nhân hoặc chia **37,25**. Thử nghiệm chuyển category đạt **112/128**, tương đương **87,5%** ở mức danh nghĩa **90%**. Đây là kiểm định cắt ngang, chưa đo độ chính xác tại launch. Replay với bảng 7D khớp **106/106**.

Trang chi tiết đặt implied market cap, khoảng sai số và hai đóng góp log USD có độ lớn cao nhất ngay trên Farm Roadmap. Các thẻ định giá đầy đủ và mô hình so sánh vẫn ở dưới roadmap. Trên desktop, các bước đặt cạnh vốn, chi phí, thời gian và rủi ro. Trên mobile, các bước được đọc theo một cột. Số tham chiếu ở bước chuẩn bị, chi phí và các bước xem trước trỏ đến danh sách nguồn trong hồ sơ. Nhãn của một lộ trình theo tài liệu đi cùng trạng thái chi phí, trong đó Unknown và số 0 dành cho thao tác chỉ đọc được hiển thị riêng.

## Ba ảnh chụp

| Tệp | Nội dung | Kích thước | Byte |
| --- | --- | --- | ---: |
| `screenshots/01-board.png` | Board chưa lọc, 40/40 watchlist và 0 thiếu, 758 protocol, 66 ứng viên ngoài watchlist, trạng thái token và bằng chứng Model B | 1.249 × 920 | 294.790 |
| `screenshots/02-detail.png` | Byreal, định giá, hai driver, năm bước kèm nguồn, cấu phần chi phí, giả định vốn, thời gian, điều kiện dừng và lối thoát | 1.208 × 1.097 | 478.648 |
| `screenshots/03-filtered.png` | Năm hồ sơ với Yield × Ethereum × Verified sources × Documented path, trong đó Yuzu Money và infiniFi đã được chọn để so sánh | 1.249 × 920 | 289.460 |

**Lý do chọn Byreal.** Sau khi đối chiếu với Pangolins, Steakhouse và NUVA, hồ sơ Byreal thể hiện rõ nhất cách lập ngân sách cho cả vào và thoát một vị thế. Nó phân biệt gas ước tính cho hai giao dịch, phí nền tảng cấp thanh khoản ở pool hiện có, phí khởi tạo tick nếu cần và tiền thuê tài khoản có thể hoàn lại. Quy trình yêu cầu khớp chương trình Solana, hai mint, phạm vi vị thế và tài khoản nhận hoàn tiền. Tổng phí, mức tối thiểu và thời gian giữ vẫn để Unknown. Ảnh ưu tiên toàn bộ năm bước và nguồn, đồng thời giữ liên kết mở Simulator. [Tài liệu phí Byreal](https://docs.byreal.io/resources/knowledge/fees)

**Tình huống lọc.** Người nghiên cứu các protocol Yield trên Ethereum có thể rút 106 hàng thành năm hồ sơ có nguồn đã xác minh và quy trình xem trước được mô tả. Hai hồ sơ được chọn cho Compare. CSV xuất đúng các hạng **42, 46, 64, 67 và 105** theo thứ tự bảng. Các yếu tố còn lại như quyền truy cập, phí thực tế và thanh khoản thoát cần được kiểm tra cho từng sản phẩm.

Ảnh được chụp trực tiếp từ dashboard localhost bằng Chromium. Ảnh chi tiết sử dụng một khung chụp liên tục của trình duyệt để chứa trọn các bước và nguồn. Ba ảnh được đổi kích thước và mã hóa PNG để đáp ứng các giới hạn nộp. [Yêu cầu chính thức Make.fun](https://make.fun/api/competitions/token-radar-01/requirements)

## Kiểm thử và ngân sách dossier

- **18/18 PASS**, gồm đối chiếu số liệu Model B hiển thị với dữ liệu kiểm định, nguồn gắn với các bước, giá trị/range ở trang chi tiết, và phân biệt 0 ở chế độ chỉ đọc với phí Unknown. Test tích hợp sinh hai bộ đầu ra giống nhau từng byte khi chặn mạng.
- Chromium kiểm tra desktop và viewport mobile **390 px**. Bảng có vùng cuộn riêng, trang chi tiết không tràn ngang, và không ghi nhận lỗi console. Cặp chữ sáng, chữ phụ và màu mint trên nền panel cho độ tương phản lần lượt **14,55:1**, **8,94:1** và **10,97:1** theo màu khai báo.
- So sánh, xuất CSV và Model Replay đã chạy trên Chromium. Byreal nạp 500 USD giả định và 37 phút thao tác qua Use Farm Plan. Gas, bridge, chi phí giao dịch và phần thưởng vẫn để trống. Ví dụ tích hợp hiển thị net **4,59 USD** và **−5,41 USD** nếu phần thưởng bằng 0. Đây là các giả định mô phỏng của ứng dụng.
- Dossier canonical do helper Kit tạo có **1.483.269/1.572.864 byte**. Phần văn bản có **63.983/65.536 byte** và chứa nguyên sáu tệp mã giao diện. Dữ liệu snapshot sinh ra nằm trong `z-data.js` của dashboard offline và được liệt kê trong mục tệp của dossier. Phần văn bản của dossier dừng trước payload dữ liệu này.

| Ảnh | SHA-256 đã đối chiếu với dossier |
| --- | --- |
| 01 | `2b62eaa08b19ea8dbfc0a5d588b5a765755e352eada721ab5bb84ddf86dbdf29` |
| 02 | `a7bbd1019c1fd7020e7cc39bf8a4bbf1833b6100991470f2367b33aaf90c9f1c` |
| 03 | `49bcd5a2f297f2c3852eeb1f788bcf8fd1851ed705fab6fa2964f4e18737c062` |

Đầu ra tái tạo nằm tại `output/stage7d/board.json` và `output/stage7d/dossier.json`. SHA-256 của board là `95f97b2fdf4d7c59b28723cb441343d63a9550c289c2cc8c226b06b2c3976559` và của dossier là `dfa9afa765317838f7ac8ed0dde6ade425dd3c5ceb6b935c0c1b35eb7c1c08d1`.

```powershell
$env:MAKEFUN_SNAPSHOT = (Resolve-Path "<KIT_DIR>/input/snapshot.json").Path
$env:TOKENSCOPE_SNAPSHOT = $env:MAKEFUN_SNAPSHOT
node --import ./scripts/offline-network-guard.mjs main.ts --input $env:MAKEFUN_SNAPSHOT --output output/stage7d
node --test test/*.test.mjs
```

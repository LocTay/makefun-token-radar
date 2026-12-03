# TokenScope V3 · Stage 7B — Farm Intelligence theo protocol

Rà soát ngày **04/12/2026**. Board dùng snapshot Make.fun ngày **14/11/2026** với 758 protocol được kiểm toán, 100 protocol xếp hạng và 40/40 watchlist. Nguồn sản phẩm được mở sau ngày snapshot chỉ cập nhật kế hoạch farm. Kiểm thử so sánh toàn bộ các trường board ngoài `farm_steps` với V2 và kiểm tra lại Model Replay.

## Phạm vi và chất lượng bằng chứng

Đã rà soát kế hoạch và hồ sơ trước đó của cả 100 protocol. Đã thử tải nguồn đăng ký của 99 hàng và lấy được văn bản trên 95 hàng trong lượt kiểm tra URL đầu tiên. Một phản hồi có văn bản chưa đủ để xác nhận nội dung. Chỉ đếm tái xác minh trực tiếp khi đã đối chiếu một mệnh đề cụ thể với trang chính thức của dự án hoặc host được nêu rõ, rồi ghi URL, ngày và phạm vi vào hồ sơ. Dashboard hiển thị URL dưới dạng văn bản để hoạt động offline theo Kit.

| Thước đo | V2 | 7B |
|---|---:|---:|
| Hàng có kế hoạch gắn với một sản phẩm hoặc khoảng trống bằng chứng cụ thể | 100 | 100 |
| Lộ trình có tài liệu để preview có điều kiện | 31 | 37 |
| Chỉ xác minh điều kiện hoặc cần nghiên cứu trước khi hành động | 69 | 63 |
| Tổng số bước | 528 | 375 |
| Protocol có kịch bản vốn dương minh hoạ trong Farm Plan | 2 | 3 |

Trong **48/100** hàng tái xác minh trực tiếp, **22** có bằng chứng cập nhật về workflow và **26** chỉ đủ xác nhận phạm vi sản phẩm, vai trò nhà quản lý hoặc điều kiện cần đối chiếu thêm. Tập này bao gồm **38/40 watchlist** và **19/20 Top 20**. Ngoài tập đó, **48** hàng dùng đánh giá nguồn trước đây, **3** ở trạng thái Research required và **1** chưa xác nhận lại được nguồn đã đăng ký. Documented path gồm cả tài liệu quy trình được giữ từ lần rà soát trước.

- **Nonce Capital** chưa có nguồn first-party khớp đủ với slug. **Axis** có URL light paper nhưng tài liệu không truy cập được trong lần kiểm tra này. Hai hàng vẫn ở watchlist và dừng ở bước xác minh.
- **Hive** và **Saturn** có nội dung first-party cho sản phẩm khác hoặc chưa khớp đủ với hàng snapshot. **Doppler Finance** được chuyển sang xác minh hạ tầng sử dụng tài sản và lưu ký theo tài liệu hiện hành, bỏ giả định cũ về token auction.
- **Gauntlet** được xác nhận vai trò curator qua Morpho sau khi trang nguồn đã đăng ký không tải được. Bước người dùng vẫn yêu cầu đối chiếu vault cụ thể. Các hồ sơ chỉ xác nhận vai trò tổ chức đều giữ chế độ đọc.

## Thiết kế Farm Plan và Simulator

Mỗi bước xuất hành động, sản phẩm, điều kiện, vốn minh hoạ, vốn có rủi ro, gas/phí, thời gian, rủi ro, đường thoát và tham chiếu bằng chứng. Kế hoạch có tài liệu gồm chuẩn bị, dự trù chi phí, preview vị thế, theo dõi và kiểm tra thoát. Kế hoạch chỉ đọc tập trung vào những điều kiện còn thiếu. Board giữ `farm_steps` dạng chuỗi theo Kit, dashboard dùng cùng kế hoạch có cấu trúc để hiển thị timeline đầu trang chi tiết.

- **Vốn.** Byreal, Steakhouse và Snuggle có Small/Medium/Large tương ứng 100/500/1.500 USD tương đương để so sánh độ nhạy. Vốn triển khai có thể mất toàn bộ. Vốn thực thu hồi phụ thuộc báo giá thoát. Khoản dự trữ hoàn lại tách riêng khỏi phí. Trang quick facts của nvYLDS ghi 1 USDC cho đúng vault và mạng Ethereum, còn phần giới thiệu dùng cách diễn đạt khác. Hồ sơ ghi cả hai và yêu cầu đối chiếu app. [Nguồn nvYLDS](https://nuva.finance/docs/nvylds-deep-dive)
- **Chi phí.** Có **4 bước có ít nhất một thành phần phí đã xác minh** và **1 bước có ước tính gas**, trùng với một trong bốn bước đó. Các bước này thuộc Steakhouse, Byreal, Snuggle và Metal X. Byreal ghi khoảng 0,00002–0,00004 SOL cho hai giao dịch giả định, chưa gồm priority fee, giao dịch thêm, rent và tick initialization. Phí 0 SOL chỉ áp dụng cho thành phần platform fee của thao tác thanh khoản được mô tả. Các tỷ lệ phí còn lại có cơ sở tính riêng. Toàn bộ 37 lộ trình preview vẫn thiếu chi phí tổng. Giá trị 0 USD của kiểm tra chỉ đọc chỉ mô tả bước không phát sinh giao dịch. [Byreal](https://docs.byreal.io/resources/knowledge/fees) · [Steakhouse](https://app.steakhouse.financial/earn/1/0xbEEf0c18715ACDdC14a3123a608F491319F1C28C/safe-x-smokehouse-usdt) · [Snuggle](https://www.snuggle.fi/docs) · [Metal X](https://docs.metalx.com/swap-pools-and-farms/what-is-metal-x-swap/swap-fees-and-discounts)
- **Thời gian.** 375 bước có ước tính thời gian lập kế hoạch. Thời gian xử lý được trình bày riêng khi có nguồn, chẳng hạn cửa sổ request-to-claim theo epoch của Symbiotic, xử lý theo curator của T3tris, và thời gian redemption theo từng vault NUVA. Không suy ra thời gian cần giữ để nhận phần thưởng. [Symbiotic](https://docs.symbiotic.fi/learn/mechanics/epochs-and-delays) · [T3tris](https://docs.t3tris.finance/depositors/redeem/) · [Điều khoản NUVA](https://nuva.finance/terms-policies/terms-of-service)
- **Simulator.** Nút **Use Farm Plan** nhập số phút lập kế hoạch và vốn minh hoạ USD nếu người dùng chọn. Các trường còn lại giữ nguyên giá trị người dùng nhập hoặc để trống. Phí theo token gốc và tỷ lệ phần trăm vẫn là tài liệu tham chiếu. Công thức, kịch bản, phân tích độ nhạy và cách tính điểm hoà vốn của V2 được giữ nguyên.

Không thực hiện thử nghiệm giao dịch, kết nối ví hay kiểm tra quyền truy cập bằng ký lệnh. Nguồn công khai còn thiếu mức vốn, phí tổng hoặc thanh khoản rút thực tế cho nhiều vị thế. Không chuyển các đại lượng này thành giả định hệ thống.

## Tái tạo và nghiệm thu

Dùng Node.js 22.18 trở lên và snapshot chính thức đã giải nén.

```powershell
$env:MAKEFUN_SNAPSHOT = 'C:\path\to\token-radar-01-kit\input\snapshot.json'
$env:TOKENSCOPE_SNAPSHOT = $env:MAKEFUN_SNAPSHOT
node --import ./scripts/offline-network-guard.mjs main.ts --input $env:MAKEFUN_SNAPSHOT --output output/stage7b
node --test test/*.test.mjs
```

| Tệp | Mục đích |
|---|---|
| `data/farm-routes.json` | Nguồn đã đọc, phạm vi xác minh và luồng triển khai cụ thể |
| `output/stage7b/farm-evidence.json` | Hồ sơ xếp hạng, URL, ngày, bằng chứng theo từng bước |
| `output/stage7b/farm-coverage.json` | Phân bổ trạng thái và độ phủ cho board, watchlist và Top 20 |
| `output/stage7b/farm-cost-audit.json` | Thành phần phí, giả định, mức vốn, khả năng thu hồi và thời gian |
| `output/stage7b/board.json`, `output/stage7b/dossier.json` | Board theo schema và dossier dựng bằng helper Kit |
| `screenshots/01-board.png`, `02-detail.png`, `03-filtered.png` | Ảnh Chromium của board, Farm Plan Byreal và bộ lọc Solana/Documented path |

**17/17 test PASS.** Kiểm thử kiểm tra chuỗi bước và bằng chứng khớp board, trạng thái phí đã biết và chưa biết, nhập liệu Simulator và tái tạo hai lượt chặn mạng. Dossier có 1.451.834 byte, với đủ sáu tệp giao diện trong phần văn bản 63.468/65.536 byte. Ba ảnh PNG 1.249 × 920 đều khớp checksum trong dossier. Ảnh detail ưu tiên lộ trình và chi phí. Luồng chuyển dữ liệu đã được kiểm tra với Byreal trên trình duyệt desktop và mobile.

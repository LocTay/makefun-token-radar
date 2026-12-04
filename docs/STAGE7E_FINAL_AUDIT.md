# TokenScope V3 · Kiểm toán cuối Stage 7E

**04/12/2026, giờ Việt Nam · NOT READY.** TokenScope V3 tái tạo đúng board và dossier, vượt qua 18/18 kiểm thử và đáp ứng bảy điều kiện đầu ra của Kit qua đối chiếu cục bộ. Hồ sơ nộp còn thiếu transcript có thể chia sẻ hợp lệ. `makefun check` trả `FAIL` ở `transcripts_present` và `SKIP` ở `transcripts_run_record` cùng các kiểm tra cần nội dung phiên. SHA của V3 cũng chưa có trên GitHub.

- Nhánh kiểm toán `tokenscope-v3`, bắt đầu tại `7465fa5566db41692171127b5b3679b6338fbca5`. Commit chứa báo cáo này gồm tài liệu 7E và cập nhật README. SHA chính xác được ghi trong `output/stage7e/release-manifest.json` cùng hash của các artifact. Generator, snapshot, mô hình, dữ liệu nghiên cứu và ba ảnh giữ nguyên so với commit đầu vào.
- Kit `dev`, CLI `0.1.0`, level **103**, build **`86c92e55e501`**. HTTP header xác nhận level 103 và SHA-256 CLI `4722d1e0a3fa8d45c1318b623f58597a81431f8bf2f4a7306c779e70237d2a66`. Cả **20/20** tệp khớp kích thước và hash trong `kit.json`. Hash riêng của harness archive và helper vendored cũng khớp. SHA-256 của archive tải về là `c42adfd70d2b18212fb4d16afeb8ed27ff246c75d217ea2242ec76190ef3b81b`. `dataset_sha256` trong manifest là `null`. Snapshot được xác minh qua mục tệp của manifest.
- API hiện trả `open`. Hạn nộp **17:00 ngày 14/12/2026**, tương ứng 10:00 UTC. Tối đa 5 lượt mỗi ngày UTC và 10 lượt tổng cộng. So với bản requirements lưu từ 6E, API đổi hướng dẫn của `transcripts_present`, `thinking_wellformed` và `thinking_priced`. Ma trận dưới đây dùng API vừa tải và `RULES.txt` của Kit level 103. [Trang bounty](https://make.fun/bounty/token-radar-01) · [API requirements](https://make.fun/api/competitions/token-radar-01/requirements) · [Kit chính thức](https://make.fun/c/token-radar-01/kit)

## Ma trận yêu cầu chính thức

PASS là đối chiếu thành công trong phạm vi được ghi. PARTIAL là có bằng chứng cục bộ và còn thiếu xác nhận. FAIL là chưa đáp ứng. SKIP là không áp dụng hoặc chưa chạy vì thiếu điều kiện tiên quyết hay chỉ chạy ở một giai đoạn sau. Các dòng cổng đầu ra dùng `RULES.txt`. Báo cáo JSON của CLI chứa kết quả riêng của lệnh `check`.

| Yêu cầu | Kết quả | Bằng chứng hoặc giới hạn |
| --- | --- | --- |
| `prerequisites` | PASS | Node 22.18.0 và 24.22.3, Chrome mở được bản build từ `file://`. |
| `competition_open` | PASS | API công khai và CLI đều xác nhận đang mở vào ngày kiểm toán. |
| `repo_public` | PASS | API GitHub xác nhận repository public. |
| `repo_created_after_open` | PASS | GitHub ghi ngày tạo 01/12/2026, sau ngày mở 14/11/2026. |
| `license_osi`, `entrypoint`, `snapshot` của CLI | PASS | MIT, `main.ts` tại root, snapshot Git trong giới hạn intake. |
| `repo_readme` | PASS | Ba badge live có slug bounty và đúng `LocTay/makefun-token-radar`. |
| `repo_about` | PASS | GitHub About trỏ đến bounty và có topic `makefun`. |
| `commit_in_repo` | FAIL | Có SHA đầy đủ cục bộ. API nhánh `tokenscope-v3` trả HTTP 404, SHA kiểm toán chưa sẵn sàng để Make.fun fetch. |
| `repo_owner` | PARTIAL | Repo thuộc `LocTay`. Make.fun cần đối chiếu GitHub login liên kết hoặc claim file nếu tài khoản dùng đường xác minh ví. |
| `account_wallet`, `quota` | SKIP | Ví nhận thưởng, trạng thái tài khoản và số lượt còn lại cần xác nhận theo tài khoản. |
| `form` | PARTIAL | Có URL repo và SHA. Còn thiếu bundle hợp lệ và chữ ký cho bounty có escrow. |
| `entry_signature`, `thinking_committed` | SKIP | Server đối chiếu chữ ký Ed25519 và SHA-256 của bundle với entry message lúc nộp. |
| `reward_locked` | PARTIAL | Trang bounty công bố escrow 1.325 USDC. Trạng thái đủ điều kiện nhận entry do server xác nhận. |
| `duplicate_snapshot` | SKIP | Make.fun so với các bài đã nhận. |
| `source_bundle` | SKIP | Chuẩn bị theo đường GitHub. Đường source bundle có quy trình anchor và chữ ký riêng. |
| `committed_secret` | PARTIAL | Gitleaks và kiểm tra tên tệp đạt trong Git. Make.fun mới đối chiếu được các giá trị secret đã khai báo trên tài khoản, nếu có. |
| `security_audit` | PARTIAL | Kiểm tra cục bộ gồm Git, XSS và dữ liệu sai. Make.fun chạy audit riêng trên snapshot nộp. |
| `transcripts_present` | FAIL | Thiếu archive phù hợp để chia sẻ. CLI trả lỗi này. |
| `transcripts_run_record` | PARTIAL | Có metadata dry-run. CLI `check` trả SKIP khi thiếu bundle. Có xung đột riêng tư với system prompt đã được ghi trong phiên. |
| `transcripts_recorded` | PARTIAL | CLI phát hiện native Codex log. Chưa có archive để xác nhận toàn bộ log hợp lệ cho giải thưởng. |
| `thinking_wellformed` | SKIP | Chưa xác nhận timestamp, thứ tự thông điệp và cặp tool call/result trên một bundle nộp được. |
| `thinking_in_window` | SKIP | Chưa xác nhận khung ngày của từng phiên trong bundle. |
| `thinking_reproduces` | SKIP | Chưa đo attribution V3. Ngưỡng tổ chức công bố là 30% dòng được tính từ authored/pasted và có ít nhất một dòng authored ở `main.ts`. |
| `thinking_turns` | SKIP | Chưa chạy ngưỡng ít nhất 5 lượt assistant có text/thinking. |
| `thinking_priced` | SKIP | Chưa chạy kiểm tra usage và định giá model trên bundle. |
| `thinking_revised` | SKIP | Chưa chạy ngưỡng ít nhất 2 lượt ghi mã. |
| `thinking_fresh` | SKIP | Anchor áp dụng cho đường source bundle, CLI cũ đã skip trên đường GitHub. |
| `thinking_own_work` | SKIP | Chưa đối chiếu bundle V3 và nguồn các bài khác. |
| `dashboard_files` | PASS | 7 tệp, 1.716.563 byte. Các asset tải từ đĩa. Đã chạy dashboard khi Chromium ngoại tuyến, 0 yêu cầu HTTP(S). |
| `board_file` | PASS | UTF-8, 175.888 byte, 106 slug duy nhất thuộc snapshot. Hàng, giá trị và số bước đúng schema. |
| `sorted_by_value` | PASS | Hạng 1–106 tuần tự, implied USD nguyên dương và sắp giảm dần, có các giá trị phân biệt. |
| `coverage` | PASS | 40/40 watchlist, thiếu 0, thêm 66 outsider đã sàng lọc. |
| `farm_steps` | PASS | 106/106 kế hoạch khớp phần hiển thị. Mỗi hàng có 3–5 bước, mỗi bước trong 20–600 ký tự sau trim. |
| `screenshots` | PASS | Ba ảnh PNG nguyên, đạt giới hạn dung lượng và kích thước. Đã đối chiếu với dashboard chạy thực. |
| `dossier_matches` | PASS | Dựng lại từ helper trong Kit level 103 và khớp từng byte. Sáu tệp mã UI và ba ảnh có đầy đủ. |
| `run_completes`, `run_deterministic` | PARTIAL | Hai lượt ngoại tuyến giống nhau từng byte trên mỗi phiên bản Node đã thử. Make.fun chạy lại trong container có quota chính thức. |
| `distinct_entrant`, `finalist_review` | SKIP | Phụ thuộc dữ liệu người dự thi và vòng chấm của Make.fun. |
| `claim_rate`, `claim_root`, `claim_sanctions`, `claim_geo`, `claim_tax_form` | SKIP | Kiểm tra lúc claim. |
| Check có `applies: false` trong API | SKIP | `sponsor_self_entry`, `entry_size`, `committed_provider_key`, `patch_entry`, `entry_fee`, `entry_link`, `entry_pictures`, `ad_page`, `guide_page`, `thinking_on_task`, `thinking_launch`, `transcripts_witnessed`, `transcripts_tool`, `hindsight_clean`, `model_call`, `dev_profitable`, `practice_floor`, `contender`, `disqualified`. |

## Dữ liệu và định giá

- Snapshot đóng băng **14/11/2026**, SHA-256 `42a71213519479f3a180cc5010cbbf6bd18a2447fa0ad29e4c5122b6c9184393`. Có **758 slug duy nhất**. Bảy nhóm loại trừ lẫn nhau cộng thành 758, gồm 40 watchlist, 66 outsider, 128 có market cap, 14 có định danh và thiếu market cap, 274 bằng chứng token bất định, 29 giữ để xác minh và 207 loại qua sàng lọc. Cả 106 hàng xếp hạng mang trạng thái snapshot `no_token_recorded`. Trạng thái này mô tả hồ sơ trong snapshot. Token gốc, wrapper, tên trùng và quan hệ họ sản phẩm vẫn cần đọc cùng bằng chứng identity của từng hàng.
- Model B là Huber ridge. Browser Replay khớp **106/106**. Kiểm thử xác nhận hash của tham số hiệu chỉnh và định giá 100 hàng đã có trước 7C. `board.json` và `dossier.json` khớp từng byte với đầu ra 7D.
- Đối chiếu artifact 7A từ cùng snapshot, giữ nguyên 10 mô hình, 128 comparable và cách báo cáo. Nested selector là chính sách lựa chọn từ tập mô hình. Các số trên dashboard khớp artifact ở độ chính xác hiển thị.

| Chỉ số nghiên cứu | Model B | Elastic Net |
| --- | ---: | ---: |
| LOO log MAE | 1,6416 | 1,6724 |
| LOO Spearman | 0,3286 | 0,3204 |
| Grouped CV log MAE | 1,6772 | 1,6738 |
| LOCO macro log MAE | 1,7707 | 1,7683 |
| Trung bình ba MAE | 1,6965 | 1,7048 |

Elastic Net cải thiện nhẹ Grouped CV và LOCO. Chưa có ứng viên đạt ngưỡng thay thế B. Trên **100 hàng thí nghiệm 7A**, Elastic Net trùng 7/10 Top 10 và 19/20 Top 20 với B. Qua 15 lần fit lại B, độ trùng lần lượt là 7–10/10 và 13–20/20. Khoảng hiện hành dùng hệ số **37,25× mỗi phía**. Thử chuyển category đạt **112/128 (87,5%)** ở mức danh nghĩa 90%. Mẫu có market cap lệch về các protocol có token ghi nhận, một số category có ít peer và snapshot thiếu lịch sử launch. Replay chỉ xác nhận phép tính. Chưa đo độ chính xác hay độ phủ tại thời điểm launch. [Nghiên cứu 7A](STAGE7A_VALUATION_RESEARCH.md) · [Sàng lọc V3](STAGE7C_PROTOCOL_DISCOVERY.md)

## Farm Intelligence

- Đã đọc mapping sản phẩm và trạng thái của cả **106 Farm Plan**, mở 106 trang chi tiết trên Chrome và đối chiếu 405 bước trong dashboard, board và audit sidecar. Kiểm tra điều kiện vào, rủi ro, vốn, phí, thời gian, điều kiện thoát, dừng và liên kết bằng chứng khi có. Có **43 Documented path**, **61 Conditional review** và **2 Research required** (`hakutora`, `gamma-research`). Các plan chỉ đọc dẫn đến kiểm tra identity, quyền truy cập và đường thoát của sản phẩm, hoặc dừng khi thiếu bằng chứng.
- Có 210 URL HTTPS phân biệt trong các plan. **56** hồ sơ có bằng chứng tái xác minh trực tiếp được lưu từ 7B–7C, gồm 28 kiểm tra workflow và 28 xác nhận phạm vi. 48 hồ sơ dựa trên rà soát trước, 2 hồ sơ cần nghiên cứu. Bộ lọc **Verified sources** xét trạng thái xác minh nguồn của hàng. Số 70 trên board là số hàng khớp bộ lọc này. Stage 7E rà lại các tham chiếu trong dữ liệu và tái đối chiếu nguồn phí Byreal, theo phạm vi kiểm toán cuối.
- Sáu bước có ít nhất một cấu phần phí theo tài liệu và một trong số đó có ước tính gas. Cả **43** lộ trình preview còn thiếu tổng phí. **405/405** bước có số phút lập kế hoạch ước tính. Vốn giả định, vốn có rủi ro và khoản dự trữ hoàn lại được phân biệt. 0 USD ở bước chỉ đọc mang nghĩa không phát sinh giao dịch. Trường phí chưa biết ở vị thế hoặc giao dịch là `Unknown`. Xác suất phát hành và ước lượng lời airdrop đều `null` trên 106 hàng.
- Byreal có giá trị giả định **5.468.662 USD**, khoảng **146.807–203.711.004 USD**. Tài liệu phí cho pool hiện hữu xác nhận platform fee LP 0 SOL, phí mạng điển hình 0,00001–0,00002 SOL, tick initialization có điều kiện và account rent có thể hoàn. Plan dùng 0,00002–0,00004 SOL cho kịch bản hai giao dịch. Tổng phí, vốn tối thiểu, thanh khoản thoát và thời gian giữ vẫn cần kiểm tra trên vị thế cụ thể. Điều kiện thoát kiểm tra báo giá rút, thành phần tài sản và tài khoản nhận hoàn rent. [Sản phẩm Byreal](https://docs.byreal.io/) · [Biểu phí Byreal](https://docs.byreal.io/resources/knowledge/fees)
- Desktop và mobile xác nhận **Use Farm Plan** nạp 37 phút và 500 USD khi chọn kịch bản Medium. Phí và reward đang trống vẫn trống. Phí cầu nối nhập tay giữ nguyên. Với minh hoạ 100 USD, 30 ngày, 3 USD phí, lãi suất cơ hội 5%/năm và mất vốn 2%, kết quả là hòa vốn 5,41 USD, ròng 4,59 USD khi reward giả định 10 USD và −5,41 USD khi reward 0. Việc kiểm toán không kiểm tra giao dịch hay quyền truy cập thực tế.

## Screenshot và dossier

| Ảnh chính thức | Kích thước | Byte | Kết quả |
| --- | ---: | ---: | --- |
| `screenshots/01-board.png` | 1.249 × 920 | 294.790 | Đọc được 40/40, 758, 106, 66, ba nhóm token tách riêng, Model B và các hạng đầu. |
| `screenshots/02-detail.png` | 1.208 × 1.097 | 478.648 | Đọc được định giá, khoảng sai số, năm bước Byreal, nguồn, cấu phần phí, các điều kiện thoát và các mục Unknown. |
| `screenshots/03-filtered.png` | 1.249 × 920 | 289.460 | Đọc được bốn bộ lọc và 5 hồ sơ, hai trạng thái chọn để Compare. Đã mở Compare và xuất CSV trên Chrome với hạng 42, 46, 64, 67, 105. |

Ảnh mang đúng nội dung của đầu ra V3 và khớp byte với ảnh nhúng trong dossier. Ảnh Filtered thể hiện bước chọn, còn kết quả Compare được xác nhận trong trình duyệt. Chữ chi tiết và nguồn nhỏ hơn chữ tiêu đề nhưng đọc được ở ảnh nguyên kích thước. Tỷ lệ tương phản tính từ màu CSS trên nền panel là 14,55:1 với chữ chính, 8,94:1 với chữ phụ và 10,97:1 với màu mint. So với giới hạn cứng, mỗi ảnh ≤524.288 byte, cạnh dài ≤1.440 px, cạnh ngắn ≥800 px.

Dossier do helper chính thức tạo có **1.483.269/1.572.864 byte**, còn **89.595 byte**. Văn bản chiếm **63.983/65.536 byte**, còn **1.553 byte** và chứa nguyên cả sáu tệp UI. Helper liệt kê `z-data.js` trong danh mục và bỏ payload **1.653.167 byte** của tệp này khỏi phần văn bản do giới hạn. Dashboard offline vẫn chứa đầy đủ payload sinh ra. Hai giá trị SHA-256 của đầu ra chính:

| Tệp | SHA-256 |
| --- | --- |
| `board.json` | `95f97b2fdf4d7c59b28723cb441343d63a9550c289c2cc8c226b06b2c3976559` |
| `dossier.json` | `dfa9afa765317838f7ac8ed0dde6ade425dd3c5ceb6b935c0c1b35eb7c1c08d1` |

## Hồi quy và bảo mật

- **18/18 PASS** trên Node 22.18.0 và 24.22.3, 0 skip. Test tích hợp chặn mạng và so byte của 27 đầu ra qua hai lượt. Board và dossier cũng giống nhau giữa hai phiên bản Node. Bản kiểm thử desktop 1.440 × 1.000 và mobile 390 × 844 dùng Chrome 158 từ `file://`, chỉ cuộn ngang bên trong bảng trên mobile, **0 console error, 0 yêu cầu HTTP(S)**.
- Dữ liệu tag-like đi qua DOM text, CSV trung hòa tiền tố công thức. Bộ lọc số sai và simulator có kiểm thử giá trị âm, thiếu và biên. Generator trả mã 1 cho JSON lỗi và snapshot sai hash. Cả hai mẫu lỗi không sinh board hay dossier trong thư mục đầu ra mới. Snapshot sai hash có thể ghi tệp nghiên cứu trung gian trước khi dừng.
- Gitleaks **8.30.0** quét mã nguồn, dữ liệu và tài liệu được theo dõi cùng lịch sử refs/reflog, không có cảnh báo trong phạm vi Git. Kiểm tra tên tệp trong lịch sử không thấy `.env`, keypair, key riêng hay transcript. Lượt quét rộng thư mục làm việc có 140 cảnh báo chỉ trong `output/` bị Git bỏ qua, thuộc các file CLI/README tải về và dữ liệu sinh từ các giai đoạn cũ. Kết luận Gitleaks trong báo cáo áp dụng cho phạm vi Git. Dữ liệu transcript riêng tư bên ngoài phạm vi nộp được giữ riêng khỏi nguồn.

## Transcript, attribution và điều kiện nộp

CLI level 103 chạy dry-run và phát hiện **16** log native Codex, **6** phiên gốc, **10** phiên con, **0** liên kết cha hoặc con thiếu được báo cáo, một file settings và ba MCP server đã dùng. CLI nhận diện prompt mở đầu dạng `typed`, system prompt `in-session`, instruction state `collected`, 0 gap và 2 cảnh báo. Đây là kết quả khám phá phiên. Phạm vi từng giai đoạn V1–V3, chronology, checksum, redaction đầu ra và attribution của một bundle cuối vẫn chưa được xác nhận.

`transcripts_run_record` bắt buộc với bài nhận từ **07:00 ngày 17/11/2026** giờ Việt Nam. Record phải khớp prompt mở đầu thật, harness/version/provider/model/effort, MCP, instruction files và các phiên cha nếu có. Quy tắc khai báo gap áp dụng khi thiếu thật sự, ví dụ harness không ghi system prompt. CLI đã phát hiện system prompt trong log. Từ **07:00 ngày 03/12/2026** giờ Việt Nam, server cũng từ chối trường hợp system prompt trong log bị xóa hoặc che gần hết theo ngưỡng công bố. Vì nội dung hướng dẫn trong log chưa được phép chia sẻ, quy trình dừng ở dry-run. Không tạo archive, không strip thủ công, không khai báo gap trái với metadata. **SHA-256 bundle V3 chưa có.** [Quy định transcript hiện hành](https://make.fun/problems/transcripts_run_record) · [API requirements](https://make.fun/api/competitions/token-radar-01/requirements)

Attribution V3 **chưa đo được**. Báo cáo lưu từ 6E của V2 tại `cd779bd9ea08d0fc0611dfecafc3a739cd2d1599` ghi **2.569/7.089 dòng (36,2%)**, 2.569 authored, 0 pasted và 67 dòng authored trong `main.ts`. Số này chỉ có giá trị cho SHA và bundle V2 đã kiểm. Việc phát hiện 16 log không cho biết phần trăm dòng của V3. Native log đủ điều kiện vẫn phải qua kiểm tra evidence, thời gian và usage. Bounty này đặt `handed_over_places: none`, tức bài bàn giao có thể được xếp hạng nhưng không có suất thưởng. [Ngưỡng attribution](https://make.fun/problems/thinking_reproduces) · [Quy định native log](https://make.fun/problems/transcripts_recorded)

## Tệp và các bước phía máy chủ

| Tệp | Vai trò |
| --- | --- |
| `output/stage7e/release-manifest.json` | SHA commit, SHA/byte từng artifact, trạng thái từng check API và các giới hạn của audit. |
| `output/stage7e/board.json`, `output/stage7e/dossier.json` | Đầu ra canonical cục bộ, được tạo lại từ `main.ts` khi Make.fun chạy SHA nộp. |
| `screenshots/01-board.png`, `screenshots/02-detail.png`, `screenshots/03-filtered.png` | Ba ảnh gốc trong Git, có bản sao trong `output/stage7e/screenshots/`. |
| `output/stage7e/makefun-check.json` | CLI chính thức trên SHA cuối, với lỗi thiếu transcript và các check bị skip. |
| `output/stage7e/transcript-dry-run-summary.json` | Metadata tổng hợp, chỉ dùng xác nhận phạm vi đã phát hiện. |
| Transcript `.tar.gz` | Bắt buộc khi nộp. Chưa có file V3 phù hợp hoặc SHA-256. |

Đường GitHub dùng URL repo, full commit SHA đã công bố, transcript tương ứng, tên hiển thị và entry message có chữ ký đúng ví. Máy chủ còn xác minh quyền sở hữu repo, khả năng fetch đúng SHA, ví và quota, chữ ký gắn với hash bundle, snapshot trùng, secret đã khai báo, audit bảo mật và cổng transcript. Máy chủ chạy hai lần ở container niêm phong, chấm dossier, kiểm tra distinct entrant và finalist, rồi xử lý các yêu cầu claim nếu có. Kit xác nhận bounty này không có local grade. Giai đoạn này không push, merge, kết nối ví, giao dịch, ký, upload hay nộp bài. [Cách nộp và các check](https://make.fun/api/competitions/token-radar-01/requirements)

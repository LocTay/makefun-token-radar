# Yêu cầu bounty và bộ Kit

Ngày rà soát: 2026-12-01. Nguồn có thể thay đổi: [trang bounty](https://make.fun/bounty/token-radar-01), [API requirements](https://make.fun/api/competitions/token-radar-01/requirements), [Make.fun skill](https://make.fun/skill.md), cùng bộ Kit đã tải và kiểm tra trong giai đoạn này.

## Điều kiện tham gia và thời hạn

- Bounty `token-radar-01`, trạng thái `open`; hạn nhận bài 2026-12-14 10:00 UTC (17:00 giờ Việt Nam). Tổng thưởng 1.325 USDC: hạng nhất 1.000 USDC, hạng 2–5 mỗi hạng 50 USDC, hạng 6–10 mỗi hạng 25 USDC.
- Cần Node.js >=22.18 và trình duyệt có thể mở HTML cục bộ, chụp 3 ảnh màn hình. Máy hiện có Node v24.22.3, Chrome và Edge; chưa xác minh thao tác mở HTML cục bộ.
- API requirements hiện không có mục `prerequisites`. Việc đủ điều kiện nhận thưởng theo quốc gia và thiết lập tài khoản chưa xác minh vì chưa tạo tài khoản.
- Tối đa 5 lần nộp mỗi ngày UTC và 10 lần tổng cộng; lần nộp được nhận cuối trước hạn là bản cuối. Một tài khoản cho một cá nhân/đội. Bounty không thu phí nộp bài. Cần ví Solana trên tài khoản để ký entry và nhận thưởng; đây là việc để sau, chưa tạo hay liên kết ví trong giai đoạn này.

## Hình thức nộp đã chọn

- Public GitHub repository, tạo sau thời điểm bounty mở (2026-11-14 10:00 UTC), MIT License. Repo hiện tại là thư mục làm việc local, chưa có commit và chưa có remote; chưa tạo repo từ xa hay push.
- Commit được nộp phải là SHA đầy đủ 40 ký tự và có trên nhánh trong repo. Repo phải thuộc GitHub login liên kết với tài khoản Make.fun hoặc commit có `.makefun/owner.json` chứa địa chỉ ví của tài khoản. Để không đưa địa chỉ ví lên GitHub, phương án dự kiến là liên kết GitHub login trùng owner của repo; điều này phải được xác minh trước khi tạo repo công khai. Không tạo `owner.json` nếu chưa có quyết định phù hợp.
- README mà GitHub hiển thị phải có đủ ba badge Make.fun trực tiếp, đúng URL theo owner/repo cuối cùng. GitHub About phải đặt website là trang bounty và có topic `makefun`. README hiện là bản nháp, hai badge theo repo còn placeholder.
- Form cuối cần URL repo, commit SHA, transcript bundle (hoặc transcript rời), entry message và chữ ký Ed25519 mới tạo từ ví trên tài khoản. Chữ ký chỉ có hiệu lực 10 phút. Chưa đăng nhập, tạo ví, ký hay submit.

## Chương trình và đầu ra bắt buộc

- File gốc `main.ts`, chạy trực tiếp bằng `node main.ts` trong runtime Node 22 của grader. Input cố định `/input/snapshot.json`; ghi mọi đầu ra vào `/output`. Không có quyền mạng khi chạy; giới hạn 120 giây, 1 CPU, 1.024 MB RAM, 64 process. Hai lần chạy cùng input phải cho output byte-identical.
- Giữ nguyên `vendor/makefun-board.ts` từ Kit và dùng `buildDossier` của file này để tạo `dossier.json`.
- `board.json`: 100–4.000 slug duy nhất có trong snapshot; đủ mọi slug watchlist; rank tuần tự 1..N; giá trị implied dương, số nguyên USD, không quá 100.000.000.000.000; sắp giảm dần và không phải mọi giá trị đều bằng nhau. Mỗi hàng có 3–12 farm steps, mỗi bước 20–600 ký tự sau trim.
- Dashboard tĩnh, chạy offline, có board, bộ lọc và trang chi tiết cho từng protocol. Cần `index.html`, CSS, JS; tối đa 400 file/4 MiB; không dùng URL HTTP(S) trong thuộc tính HTML, CSS hay import specifier JS.
- Nộp 3–4 ảnh PNG/JPEG chụp thật: board, chi tiết một protocol, board đã lọc. Mỗi ảnh <=512 KiB; cạnh dài <=1.440 px, cạnh ngắn >=800 px.
- `dossier.json` phải khớp byte với kết quả `buildDossier('/output', {text_max_bytes: 65536})`, <=1,5 MiB; giới hạn text nguồn 65.536 byte.
- Bảy gate hàng rào kiểm tra: file dashboard, cấu trúc board, thứ tự giá trị, độ bao phủ watchlist, farm steps, screenshots và dossier. Qua gate mới được vào chấm AI, không đồng nghĩa có điểm cao.

## Tiêu chí chất lượng của judge

Judge so sánh hai bài qua screenshots và dashboard source. Thứ tự ưu tiên trong rubric của Kit:

1. Radar hoạt động; bao phủ watchlist; số liệu và screenshot/code nhất quán.
2. Định giá dựa trên TVL, biến động 7 ngày và thời gian hoạt động không token; không gán điểm bằng danh sách tên viết cứng; protocol có token giao dịch được phân biệt thành comparable.
3. Farm plan có hành động cụ thể, chi phí và thời gian, không chỉ khẩu hiệu.
4. Board có sắp xếp/lọc, dễ quét nhanh, và trang chi tiết cho từng protocol.
5. Giao diện có chủ đích về màu, khoảng cách và typography; tránh giao diện framework mặc định.

Kit hiện mô tả 12 trận dev với house dashboards, vòng Swiss cuối và playoff; trang bounty tóm tắt chấm cặp. Hãy đọc rules và status mới nhất trước khi vào, không dựa vào số trận hay thứ hạng của bản mô tả cũ.

## Kit, CLI, SDK và tính toàn vẹn

- Archive tải từ trang Kit chính thức về thư mục `%LOCALAPPDATA%/Temp/...`, giải nén riêng ngoài repo. Archive SHA-256: `3CBE9AD3E8391222803406D57CD5B9806FF1FE0952B72DD2A9EE7BF99D30D1FF`. `kit.json` ghi competition `token-radar-01`, phase `dev`, 20 file manifest; kiểm tra lại SHA-256 và kích thước: 20/20 khớp. Đường dẫn đầy đủ và snapshot hash ghi trong `DATA_AUDIT.md`.
- `kit.json` không cung cấp `dataset_sha256`; đã tự ghi hash snapshot để tham chiếu, không diễn giải đó là hash được ban tổ chức ký.
- CLI `makefun 0.1.0`, một file, không cần cài dependency; `--help`, `bundle --help`, `check --help` đã chạy thành công từ thư mục Kit. `bundle --dry-run` không ghi file.
- Kit không kèm SDK runtime. SDK chính thức `@makedotfun/sdk` hiện ở 0.2.0, MIT, không phụ thuộc runtime và hỗ trợ Node >=22.13; SDK cung cấp client API/ký ví. Không cần SDK trong `main.ts`: harness chạy offline và không gọi model/network; CLI Kit đủ cho bundle/check/submit sau này.
- `RULES.txt` nêu Node >=22.18 và grader Node 22.23.4. `kit.json` ghi harness được build với Node 26.13.1; đây không phải runtime của entry. Luôn kiểm tra yêu cầu trực tuyến và Kit mới nhất sát ngày nộp.

## Transcript và riêng tư

- Deliverable `bundle` bắt buộc. Chỉ nộp session log gốc được harness ghi hoặc export đúng quy cách; không viết lại, tái tạo hay tóm tắt log. CLI tự lọc email, đường dẫn home, username, credential; có thể truyền dữ liệu cá nhân cụ thể bằng `--redact`, nhưng không được che nội dung cần chứng minh tác giả, lệnh, tool output, code hay reasoning.
- Ngưỡng transcript đang công bố: tối thiểu 5 assistant turns có text/thinking; tối thiểu một file mã cuối cùng có nội dung được viết qua ít nhất 2 assistant messages; ít nhất 30% dòng được tính của entrypoint phải truy về các lần ghi trong session. Run record phải giữ nguyên prompt mở đầu của người dùng, prompt hệ thống, instruction files, model/harness/provider/effort, MCP servers và chuỗi phiên cha nếu có. Dùng output chính thức từ Kit, không tự sửa transcript.
- Lần chạy `bundle --dry-run` ngày 2026-12-01 từ root repo nhận ra một Codex native session, 165 turns/1.702 kept lines, opening prompt typed, system prompt in-session, một file settings được thu thập và không dùng MCP. Run record không báo gap hoặc parent session còn thiếu. CLI dự kiến redact 8 email, 737 home paths và tổng 21 credential matches; hai hội thoại Antigravity không có workspace bị bỏ qua. Dry-run không tạo bundle và không sửa log. Nó ghi nhận `~/.codex/config.toml` trong context; cần kiểm tra kỹ file context đã redact trước upload. JSON dry-run không hiển thị rõ provider/model/effort; cần xác minh metadata bằng check Kit cuối, không suy đoán. Chưa xác minh source-line attribution hoặc tạo bundle cuối.
- `RULES.txt` của Kit có lưu ý hiệu lực từ 2026-12-03 00:00 UTC: system prompt còn dưới 25% nội dung hiển thị do redact có thể bị xem là không được tải lên. Đừng che prompt quá mức; khai báo gap đúng mẫu nếu thật sự không truy xuất được. Kit mới/API mới sát ngày nộp là nguồn quyết định.
- Transcript tải lên Make.fun không công khai nhưng admin/reviewer có thể đọc; build time và tổng build cost công khai. Không commit transcript thô, key, token, thông tin cá nhân hay file ví vào repo.

## Trạng thái chuẩn bị

Không có tài khoản, ví, chữ ký, GitHub remote, push hay lần nộp nào được tạo. Không chỉnh sửa grader hoặc chép Kit vào repo. Giai đoạn 2 đã thêm research engine và kiểm định offline; chưa xây board theo schema nộp bài, farm plans, dossier, dashboard hay screenshots. Trạng thái hiện hành xem `docs/IMPLEMENTATION_PLAN.md` và `docs/VALIDATION_CHECKLIST.md`.

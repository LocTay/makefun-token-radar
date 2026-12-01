# Lộ trình TokenScope

## Giai đoạn 1 — môi trường và dữ liệu (đã hoàn tất)

- Kit chính thức được tải và giải nén bên ngoài repo; 20/20 file manifest khớp SHA-256/kích thước; đọc `RULES.txt`, schema, baseline, starter, vendor, CLI và docs dữ liệu.
- Snapshot được audit với hash cố định; không sửa bản gốc.
- Node v24.22.3 có sẵn; Chrome/Edge đã cài nhưng chưa kiểm tra mở dashboard HTML.
- MIT License, README nháp và `.gitignore` đã có. Chưa tạo remote public hoặc push.

## Giai đoạn 2 — sàng lọc, định giá và kiểm định (đã triển khai)

- `main.ts` và module trong `src/` chạy offline, đọc đúng schema mười trường, audit candidate 758 row, giữ 40 watchlist và chấm 100 outsider core; giữ riêng 27 outsider còn bất định.
- So sánh baseline TVL, baseline Kit, Model A category robust shrinkage, Model B Huber-ridge, Model C fixed ensemble; thêm Model D nearest-comparable như challenger thăm dò, không dùng chọn mô hình.
- Chạy LOO, leave-category-out và năm lần 5-fold grouped CV; xuất metrics, sai số theo TVL/MCAP-to-TVL quintile, worst residual, hiệu chuẩn dải lỗi, candidate review và intelligence intermediates.
- Chọn Model B theo MAE log và transfer MAE; giữ caveat Spearman thấp và ưu thế của C ở một số metric. Chưa tạo `board.json`, farm plan, dashboard, dossier hay screenshot.
- Test hai lần chạy byte-identical đã pass; syntax check thành công. Dry-run CLI nhận session Codex hiện tại nhưng chưa tạo bundle cuối.

## Giai đoạn 3 — hoàn thiện board và nguồn farm

1. Đọc lại Kit/API rules mới nhất và schema `vendor/makefun-board.ts`; kiểm tra output research chuyển đổi được sang schema chính thức mà không đổi snapshot.
2. Duyệt riêng 140 candidate outputs, tập trung 27 trường hợp đang bất định và năm watchlist có risk override. Giữ đủ 40 watchlist; không đưa protocol tokenized vào board pre-token.
3. Tạo farm plans 3–12 bước cho từng hàng bằng tài liệu chính thức đã kiểm tra: hành động cụ thể, chain, thời lượng, phí/gas và nguồn/timestamp; không hứa airdrop. Không biến candidate evidence thành xác suất phát hành.
4. Refactor `main.ts` để sinh board đúng schema, đủ 100–4.000 row, farm steps có giới hạn độ dài, giá USD nguyên dương giảm dần và tie-break xác định; gọi nguyên trạng `buildDossier` từ Kit.
5. Chạy CLI check/gates chính thức khi đã có các deliverable, sửa theo kết quả thực tế; không sửa công cụ chấm của house.

## Giai đoạn 4 — dashboard và trải nghiệm

- Xây trang tĩnh offline có bảng xếp hạng, search/sort/filter và trang chi tiết cho từng protocol. Dùng cùng source data với board.
- Thiết kế hierarchy, typography, palette, trạng thái trống/thiếu dữ liệu, keyboard/focus và viewport hẹp; ưu tiên đọc nhanh valuation, range, drivers, comps, risk và farm cost/time.
- Chụp ảnh thật cho board, detail và filtered board; xác minh dung lượng/kích thước và khớp với code/board.

## Giai đoạn 5 — kiểm tra nộp và hand-in (chưa thực hiện)

- Xác minh lại bounty status, requirements, deadline, transcript gate, GitHub owner/link và các bước ký nộp.
- Giữ quá trình build trong phiên Codex được CLI nhận diện; không viết lại transcript. Dry-run/check lại sau source cuối, xem kỹ nội dung settings/instruction context và redaction trước bất kỳ upload nào.
- Hoàn thiện README badge/About, kiểm tra history/secrets, tạo public GitHub repo sau thời gian mở bounty, commit SHA đầy đủ, rồi bundle/check.
- Tạo hoặc liên kết account/wallet, ký entry, push và submit chỉ sau khi người dùng cho phép rõ ràng. Những thao tác này chưa được thực hiện.

## Cấu trúc repo hiện tại

```text
main.ts                 # offline research runner hiện tại; chưa phải entry cuối
src/                    # selection, models, validation, engine, math
test/                   # kiểm thử trên snapshot Kit
docs/                   # requirements, audit, methodology, validation, risk
output/                 # file nghiên cứu tạm, bị .gitignore loại khỏi Git
```

Kit/archive, snapshot dùng test, transcript raw/bundle, credentials và các file cá nhân ở ngoài source tree. Không có remote, commit, account, ví, chữ ký hay submission.

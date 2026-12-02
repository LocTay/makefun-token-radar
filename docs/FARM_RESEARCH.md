# Farm intelligence — Stage 6B

## Stage 6C simulator

Open any ranked protocol and select **Farm Simulator**. Enter USD amounts for the full entry and exit. The simulator carries forward documented hands-on time and a positive USD capital scenario when available. Gas evidence stays in the source currency for reference. Blank fees require explicit input, including after Reset Scenario. Load illustration is opt-in and uses hypothetical numbers independent of protocol data. Inputs stay separate for each protocol until the page is reloaded.

Direct fees are gas, bridge and transaction fees. Opportunity cost is simple annual carry prorated over 365 days. Break-even reward covers direct fees, opportunity cost and principal loss. Net subtracts break-even from reward. The no-airdrop case sets reward to zero. Net per hour and net as a percentage of capital are unavailable for zero denominators. Conservative and optimistic scenarios vary assumed fees, rewards and losses. The sensitivity table varies one input at a time. All multipliers and formulas are shown in the simulator. A positive result is conditional on those assumptions and does not estimate reward likelihood.

The V2 generator builds 100 Farm Plans from the individually reviewed product, activity, restrictions, risk, exit and source records in `data/protocol-research.json`. The earlier source review remains the basis for the full board. Stage 6B revisited selected first-party pages for more concrete examples, including [Steakhouse’s Ethereum vault](https://app.steakhouse.financial/earn/1/0xbEEf0c18715ACDdC14a3123a608F491319F1C28C/safe-x-smokehouse-usdt), [Byreal’s fee schedule](https://docs.byreal.io/resources/knowledge/fees), [T3tris redemption](https://docs.t3tris.finance/depositors/redeem/), and [Felix Stability Pool](https://usefelix.gitbook.io/docs/lending-products/quickstart/earning-feusd-yield). The protocol-level records do not certify every deployment, contract, wallet or fee quote.

The board keeps the Kit’s string-array `farm_steps`. The dashboard data carries the matching structured `farm_plan` and uses it for the detail timeline and readiness filter. Plans have four to six steps. A documented path describes an existing product workflow with conditional previews. Conditional review and research-required plans stop at read-only checks. Verify the contract or program ID, permissions, fees, exit liquidity and product terms before considering any use.

The numeric examples are scenarios, with no claim about minimum size, suitability or return. Byreal's 0.00002–0.00004 SOL example multiplies its documented typical network fee by two assumed transactions. Priority, extra transactions, ticks and account rent are excluded, with refundable rent kept separate. Steakhouse fees come from the named vault page and may vary. Unknown amounts remain null. Zero cost applies only to the read-only scenario. Hands-on minutes sum analyst estimates and exclude queues, settlement and KYC. No holding period is inferred for rewards.

## Historical Stage 3A notes

Ngày rà soát nguồn: 2026-12-01. Snapshot định giá giữ nguyên ngày 2026-11-14 và SHA-256 đã ghi ở `docs/DATA_AUDIT.md`. Nguồn kiểm chứng sau snapshot chỉ quyết định danh tính, tình trạng tài liệu và nội dung farm research; không thay đổi feature, estimate, range hoặc rank của Model B.

## Phạm vi

- Board có 100 protocol, mỗi hàng có đúng 3 bước farm/research; 100 kế hoạch có nội dung riêng và qua giới hạn 20-600 ký tự của Kit.
- 99 hàng có ít nhất một URL trong hồ sơ nguồn. Nonce Capital vẫn nằm trong watchlist bắt buộc nhưng chưa tìm được tài liệu first-party cho đúng slug; kế hoạch của hàng này chỉ yêu cầu xác minh, không đề xuất kết nối ví, nạp tiền hay giao dịch.
- Các bước là kế hoạch nghiên cứu trước hành động. Không có giao dịch nào được thực hiện. Phí giao dịch không được ước lượng thành số USD khi không có cơ sở; bước nghiên cứu có chi phí $0, còn gas/phí tương lai phụ thuộc chain và hành động cụ thể.
- Một farm plan không khẳng định token, airdrop, points, lợi nhuận hay hoàn vốn. Các trường hợp không có đường retail hoặc thiếu hướng dẫn rút được gắn `research_only` và chỉ nêu bước kiểm tra phù hợp.

## Cách tạo kế hoạch theo sản phẩm

`src/board.mjs` tạo nội dung theo loại sản phẩm snapshot và các trường `product`, `activity`, `withdrawal`, `sources`, `risks` trong `data/protocol-research.json`. Các luồng khác nhau gồm:

- Vault curator/allocator: xác minh curator, thị trường cơ sở, tài sản thế chấp, giới hạn, phí, thanh khoản và redemption.
- Lending/CDP: kiểm tra collateral, oracle, LTV/liquidation, debt asset, repayment và đường rút collateral.
- DEX/liquidity manager: xác minh pool/pair, hợp đồng, fee tier, depth, impermanent loss và cách đóng vị thế; không tạo volume giả.
- RWA: kiểm tra issuer, quyền đòi tài sản, điều kiện pháp lý, kỳ hạn, custody, settlement và redemption.
- Yield/basis: truy nguồn lợi suất, kỳ hạn, tài sản, venue, cooldown và thanh khoản khi thoát.
- Staking/restaking: xác minh operator, slashing, lock, unbonding và bridge.
- Hạ tầng hoặc sản phẩm thiếu hướng dẫn retail: chỉ xác minh danh tính, hợp đồng và phạm vi sử dụng; không bịa hoạt động farm.

Mỗi kế hoạch dẫn tới một nguồn ở `docs/SOURCE_REGISTRY.md`; hồ sơ gốc lưu trạng thái xác minh, ngày kiểm tra, rủi ro và giới hạn. Mọi nguồn đều cần được mở lại trước khi thực hiện vì eligibility, thanh khoản và điều kiện rút có thể thay đổi.

## Các trường hợp cần lưu ý

- **NUVA:** tài liệu chính thức hiện mô tả NUVA Points và quy trình rút phụ thuộc issuer, có thể mất tới hai ngày làm việc Mỹ. Points không được diễn giải thành token hay airdrop; thông tin này không đi vào snapshot valuation.
- **Fluxion:** tài liệu points ghi Season 1 là “Live Soon”; không coi đây là chương trình đang hoạt động.
- **DAMM Capital, August Digital, DeFa:** tài liệu cho thấy có sản phẩm private/institutional hoặc điều kiện KYC/KYB. Không giả định nhà đầu tư retail đủ điều kiện.
- **T3tris:** vault rút theo request-settle-claim; thời điểm phụ thuộc curator và lịch settlement.
- **SuperEarn:** luồng rút có thể bất đồng bộ qua bridge và các bước fulfill/claim.
- **StableHodl:** tài liệu nêu kỳ hạn và thanh toán gốc/lợi suất bằng HLUSD; rủi ro tỷ giá và custody được ghi rõ.
- **Felix CDP:** feUSD là sản phẩm stablecoin. Stability Pool có thể dùng feUSD để hấp thụ nợ xấu thanh lý và trả lại collateral biến động.
- **Monarq:** bị loại khỏi board sau khi tài liệu của dự án xác định sản phẩm là escrow; không có farm plan giả định cho risk-curator.

Danh sách nguồn theo từng hàng và trạng thái kiểm chứng nằm trong [SOURCE_REGISTRY.md](SOURCE_REGISTRY.md). Risk flags nằm trong `dashboard-data.json` khi chạy chương trình.

# NEON DRIFT ONLINE · Fullstack Multiplayer 4.0

<p align="right"><a href="./README_MULTIPLAYER.md">🇻🇳 Tiếng Việt</a> · <a href="./README_MULTIPLAYER.en.md">🇬🇧 English</a></p>

## 🚀 Arena 4.0 — Immersive Player Experience

Bản cập nhật ưu tiên trải nghiệm thực tế khi chơi cùng nhiều thiết bị. Giữ nguyên 6 bản đồ, 3 chế độ và cách chơi trong phòng 2–8 người.

| Cơ chế | Cách hoạt động |
|---|---|
| **Nhiệm vụ đồng đội** | Riêng chế độ Co-op: mục tiêu là **6 + 4 × số người chơi** tinh thể. Thanh tiến trình hiển thị theo thời gian thực; khi đạt mốc, mỗi thành viên còn sống nhận **100 điểm** một lần từ server. |
| **Beacon cứu trợ** | Khi một đồng đội Co-op mất hết mạng nhưng đội vẫn còn người sống, beacon cứu trợ xuất hiện theo chu kỳ; người còn sống nhặt để hồi sinh đồng đội với 1 mạng và 2,5 giây miễn nhiễm. Người cứu nhận 35 điểm. |
| **Thông báo sự kiện trận** | Server gửi mã sự kiện: nhặt vật phẩm, cứu trợ, nhận sát thương, combo, Dash và đạt nhiệm vụ. Giao diện hiển thị dòng thông báo nổi, không lặp lại. |
| **Âm thanh tùy chọn** | Các tín hiệu âm thanh đơn giản được tổng hợp bằng Web Audio; **tắt mặc định** để không gây khó chịu. Không cần nhạc/tệp âm thanh bên ngoài. |
| **Kết nối rõ ràng** | Đo độ trễ WebSocket bằng ping/pong khoảng 7 giây một lần, hiển thị độ trễ tính bằng ms và trạng thái kết nối. |
| **Chế độ quan sát** | Người hết mạng vẫn thấy trận và đồng đội, được thông báo về cơ chế hồi sinh. |
| **Pilot Academy** | Hộp thoại hướng dẫn các bước vào phòng, điều khiển, vật phẩm, Co-op và kết quả; truy cập qua nút trên thanh điều hướng. |
| **Cài đặt và toàn màn hình** | Bật/tắt âm thanh, hiệu ứng chuyển động, thông báo trong trận; tùy chọn lưu cục bộ. Có nút toàn màn hình khi trình duyệt hỗ trợ. |
| **Báo cáo nâng cao** | Sau trận hiển thị số lần cứu đồng đội và trạng thái nhiệm vụ cùng thống kê từng phi công. |

**Giới hạn:** Co-op rescue chỉ khả dụng khi **vẫn có ít nhất một phi công còn sống**; nếu toàn đội mất hết mạng thì trận kết thúc. Ping hiển thị chỉ là phép đo độ trễ từ client tới chính server, không phản ánh toàn bộ chất lượng Internet. Game hiện chưa có voice chat, matchmaking toàn cầu hoặc tài khoản đồng bộ nhiều máy.

## ✨ Bản cập nhật Arena 3.1 — Pilot Hangar & Powerups

- **6 bản đồ:** Nebula Run, Solar Inferno, Frozen Orbit, Black Void, Crystal Canyon (nhiều tinh thể hơn), Cyber City (tốc độ cao).
- **3 chế độ:** Co-op Survival (120 giây), Crystal Race (90 giây), Meteor Storm (75 giây, thiên thạch dày hơn; xếp theo mạng còn lại trước, sau đó là điểm).
- **Pilot Hangar:** 3 hình dáng tàu Swift / Interceptor / Guardian và 8 màu. Đây chỉ là tùy chỉnh ngoại hình, không mang lợi thế về tốc độ hoặc sát thương. Lựa chọn được lưu tại trình duyệt và đồng bộ với phòng.
- **Vật phẩm:** Shield chống một lần va chạm, Overdrive x2 điểm tinh thể trong 7 giây, Magnet hút tinh thể trong bán kính 85 đơn vị trong 9 giây, Repair hồi 1 mạng (tối đa 3).
- **Combo:** nhặt liên tục trong 3 giây để tăng phần thưởng tinh thể; combo tối đa +20 điểm mỗi viên trước nhân đôi.
- **Giao diện người chơi:** HUD cá nhân (điểm, mạng, combo, Dash); đồng hồ vật phẩm; bảng xếp hạng realtime; báo cáo sau trận (tinh thể, vật phẩm, mạng, điểm).
- **Kết nối nhóm:** gửi 4 tín hiệu nhanh cho đồng đội, giới hạn mỗi 2,5 giây tránh spam.
- **Hồ sơ:** số trận, TOP 1, tổng tinh thể, combo cao nhất và 4 huy hiệu. Lưu trong localStorage, không phải hồ sơ online có xác minh.
- **Kiểm thử:** Python xác minh vật phẩm/khả năng thay đổi điểm và ngoại hình hợp lệ; Playwright xác minh Hangar, bảng xếp hạng, HUD và chat hai client trên 4 kích thước màn hình.

> Dữ liệu phòng vẫn nằm trong RAM của một server và hồ sơ phi công nằm trên từng trình duyệt. Chưa có hệ thống tài khoản hay hạng đấu được xác minh. Server quyết định điểm trận multiplayer, không chấp nhận điểm gửi trực tiếp từ client.

## Tổng quan

Neon Drift Online bổ sung chơi trực tuyến qua WebSocket trên cùng LAN hoặc server triển khai riêng. Trang game solo Arcade v2 vẫn được giữ ở \`/\`, trang multiplayer nằm tại \`/multiplayer.html\`.

| Hạng mục | Đã triển khai |
|---|---|
| Phòng chơi | Tạo phòng, mã mời 6 ký tự, 2–8 người, danh sách phi công và trạng thái Ready |
| Đồng bộ | Server chạy 20 tick/giây, authoritative cho va chạm, mạng, vật phẩm, điểm và kết quả |
| 4 bản đồ | Nebula Run, Solar Inferno, Frozen Orbit, Black Void — tốc độ, mật độ và màu sắc khác nhau |
| 2 chế độ | Co-op Survival 120 giây; Crystal Race 90 giây |
| Gameplay | 3 mạng, Dash hồi 8 giây, khiên, thiên thạch, tinh thể và điểm cá nhân/đội |
| Mạng xã hội | Chat trong phòng, sao chép link, phục hồi phiên khi mất mạng ngắn (nếu phòng còn tồn tại) |
| Chất lượng | API tests, WebSocket tests với 8 client, kiểm thử 2 trang Chromium × 4 viewport |
| Triển khai | Dockerfile, Compose, health API, môi trường .env, tài liệu LAN và reverse proxy |

**Hạn chế quan trọng:** Các phòng multiplayer hiện tồn tại trong RAM của **một tiến trình** và mất sau khi server restart. Không bật nhiều bản sao server vì mỗi bản có các phòng khác nhau. Backend multiplayer tính điểm authoritative, nhưng cần audit bảo mật, kiểm thử tải, moderation và anti-cheat bổ sung trước giải đấu công khai có thưởng. API bảng điểm solo cũ vẫn nhận điểm gửi từ trình duyệt.

## Chạy trên máy tính

Cần Python 3.10+. Chạy:

\`\`\`bash
git clone https://github.com/duongdvh/neon-drift.git
cd neon-drift
python -m pip install -r requirements.txt
python multiplayer_server.py
\`\`\`

Mở **http://localhost:8000/multiplayer.html**. Chơi solo qua **http://localhost:8000/**.

## Kết nối nhiều thiết bị trong cùng Wi-Fi/LAN

1. Máy chạy server phải ở cùng mạng tin cậy với các máy còn lại. Mặc định server nghe trên \`0.0.0.0:8000\`.
2. Trên Windows chạy \`ipconfig\` tìm IPv4, ví dụ \`192.168.1.25\`.
3. Từ điện thoại hoặc máy khác mở \`http://192.168.1.25:8000/multiplayer.html\`.
4. Một người **Tạo phòng**, chia sẻ link hoặc mã 6 ký tự; người khác **Vào phòng**.
5. Tất cả bấm **Sẵn sàng**; chủ phòng chọn bản đồ/chế độ và **Bắt đầu trận**.

Nếu không thể truy cập hãy kiểm tra Windows Defender Firewall (mạng **Private**), VPN, guest Wi-Fi và chức năng AP/client isolation. Không tắt toàn bộ Firewall. Chỉ khi bạn tin tưởng các thiết bị trong mạng, chạy PowerShell bằng quyền Administrator:

\`\`\`powershell
New-NetFirewallRule -DisplayName "Neon Drift LAN TCP 8000" -Direction Inbound -Action Allow -Protocol TCP -LocalPort 8000 -Profile Private -RemoteAddress LocalSubnet
\`\`\`

Thu hồi: \`Remove-NetFirewallRule -DisplayName "Neon Drift LAN TCP 8000"\`.

## Docker

\`\`\`bash
docker compose up --build -d
\`\`\`

Game tại \`http://<IP-máy-chủ>:8000/multiplayer.html\`. Dữ liệu SQLite của solo lưu trên volume \`neon-data\`; phòng multiplayer mất khi container restart. Xem log: \`docker compose logs -f\`.

## Triển khai trên Internet

- Phải dùng **HTTPS/WSS** với reverse proxy (Nginx, Caddy, Traefik) hỗ trợ WebSocket Upgrade.
- Đặt \`PUBLIC_ORIGIN=https://game.example.com\` khi chạy sau HTTPS reverse proxy (không thêm \`/\` cuối). Reverse proxy cần chuyển tiếp Host đúng và cấu hình bảo mật, giới hạn tốc độ, kết nối, DDoS.
- Không publish raw HTTP server trực tiếp ra Internet để tránh nghe lén chat và giao thức điều khiển.
- Phòng là thông tin tạm, mã mời **không thay thế hệ thống đăng nhập/xác thực**; không chia sẻ mật khẩu, tài khoản hay dữ liệu cá nhân trong chat.
- Chỉ chạy một instance. Muốn scale horizontally phải dùng room coordinator/Redis, hỗ trợ sticky sessions và shared state.
- Giới hạn 40 phòng/instance, 8 người/phòng, WebSocket max 2 KiB/message. Hoạt động thực tế trên nhiều thiết bị, nhiều mạng, nhiều người vẫn cần kiểm thử ở môi trường của bạn.

## API

| Đường dẫn | Chức năng |
|---|---|
| \`GET /api/health\` | Health và số phòng, số người |
| \`GET /api/maps\` | Bản đồ và chế độ |
| \`GET/POST /api/scores\` | Điểm solo, tương thích bản trước |
| \`GET /ws\` | WebSocket multiplayer |
| \`GET /multiplayer.html\` | Giao diện multiplayer |
| \`GET /\` | Giao diện solo |

Client gửi các lệnh \`create\`, \`join\`, \`ready\`, \`configure\`, \`start\`, \`input\`, \`dash\`, \`chat\`, \`leave\`. Server trả \`welcome\`, \`room\`, \`snapshot\`, \`results\`, \`chat\`, \`error\`. Client không thể tự gửi điểm trực tiếp cho trận multiplayer.

## Kiểm thử

\`\`\`bash
python -m pip install -r requirements.txt
python -m unittest discover -s tests -p 'test_*.py' -v
node --check multiplayer.js
\`\`\`

GitHub Actions chạy thêm Chromium ở 1440, 800, 390, 320px với 2 browser clients cùng trận. Kiểm thử này **không phải** 8 thiết bị vật lý, cũng chưa phải kiểm thử tải Internet. Hướng phát triển tiếp: tài khoản, moderation, giải đấu, lưu kết quả online, thống kê chi tiết, Redis multi-node.

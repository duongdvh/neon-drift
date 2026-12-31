<p align="right"><a href="./README.md"><img src="https://img.shields.io/badge/VN-Ti%E1%BA%BFng%20Vi%E1%BB%87t-138c78?style=for-the-badge" alt="Tiếng Việt"></a> <a href="./README.en.md"><img src="https://img.shields.io/badge/EN-English-355d91?style=for-the-badge" alt="English"></a></p>

## ◇ HA Infinite Farm 7.0 · Chế độ cày xu độc lập

**Mới:** [HA Farm (Tiếng Việt)](README_FARM.md) · [English](README_FARM.en.md). Một map **solo vô tận** có boss mỗi 5 wave, thanh HP, vật phẩm rơi ngẫu nhiên, xu HA thưởng theo thành tích, 8 tàu, 10 màu, 6 kỹ năng và các nâng cấp vĩnh viễn. Dùng ví HA và tàu đã mua trong chiến dịch 18 màn **trên cùng trình duyệt**. Mở **`/farm.html`**.


# NEON DRIFT · Arcade Edition 2.0

**Game arcade điều khiển phi thuyền, né thiên thạch, thu thập tinh thể và chinh phục vành đai neon.**

<p align="center"><img src="docs/images/overview.svg" alt="Sơ đồ minh họa các tính năng game Neon Drift" width="880"></p>
<p align="center"><sub>Minh họa tổng quan tính năng, không phải ảnh chụp gameplay. Giao diện thực tế nằm trong game.</sub></p>

## 🚀 Galactic Assault 6.0 · Bắn súng và 18 màn chơi

**Mới:** 3 kiểu đạn LASER/TRIPLE/THUNDER sét, 7 cấp súng, vòng an toàn 5 giây, bắn được mọi vật rơi và boss cuồng nộ. [Chiến dịch bắn phi thuyền 18 màn / 6 thiên hà / 6 boss](README_CAMPAIGN.md) · [English](README_CAMPAIGN.en.md). Có 7 loại địch, 6 vật phẩm, nâng cấp tàu, nút điều khiển di động, bắn tự động và NOVA. Multiplayer nay có đạn/địch/boss được server tính toán. Mở **`/campaign.html`** để chơi riêng hoặc **`/multiplayer.html`** để bắn cùng bạn bè.

## 🌐 Multiplayer Online 5.0

Chơi cùng bạn bè trên nhiều thiết bị: tối đa **8 người/phòng**, **6 bản đồ**, **3 chế độ**, Pilot Hangar, combo, nhiệm vụ Co-op, cứu trợ đồng đội, HUD sự kiện và cài đặt trải nghiệm. [Hướng dẫn Multiplayer Fullstack tiếng Việt](README_MULTIPLAYER.md) · [English](README_MULTIPLAYER.en.md).

Chạy: `python -m pip install -r requirements.txt` và `python multiplayer_server.py`, mở `/multiplayer.html`.

## Nội dung phát hành

| Hệ thống | Đã hỗ trợ |
|---|---|
| Ba chế độ chơi | **Endless** (1 mạng), **Sprint** (90 giây, 1 mạng), **Training** (3 mạng, không có xếp hạng online) |
| Lối chơi | Tàu di chuyển mượt, thiên thạch tăng độ khó, tinh thể cộng combo, khiên hấp thụ 1 lần va chạm |
| Giao diện | Menu trước trận, HUD điểm/thời gian/combo/mạng, tạm dừng, tiếp tục, rời trận, kết quả và chơi lại |
| Điều khiển | Bàn phím, chuột, kéo chạm trên canvas và nút trái/phải cho thiết bị cảm ứng |
| Thành tích | First Flight, Crystal Hunter, Void Survivor và Ace Pilot; lưu tại trình duyệt |
| Âm thanh và khả năng tiếp cận | Âm thanh tổng hợp tùy bật, giảm hiệu ứng, tự tạm dừng khi mất focus, hướng dẫn bằng dialog |
| Điểm số | Kỷ lục cá nhân lưu cục bộ và bảng xếp hạng riêng cho Endless/Sprint bằng SQLite qua backend Python |
| Kiểm thử | Python unittest API, kiểm tra cú pháp JavaScript, smoke test Chromium bốn độ phân giải |

## Cài đặt và chơi

Yêu cầu **Python 3.10 trở lên**. Không cần cài thư viện Python.

```powershell
git clone https://github.com/duongdvh/neon-drift.git
cd neon-drift
python server.py
```

Mở **http://127.0.0.1:8000** trên trình duyệt. Có thể đổi cổng bằng biến môi trường `PORT`. Lần đầu vào game, chọn chế độ và nhấn **Bắt đầu bay**.

**Lưu ý:** Chỉ mở `index.html` trực tiếp hoặc dùng một web server tĩnh vẫn có thể hiển thị game, nhưng bảng xếp hạng cộng đồng cần backend `server.py`. Kỷ lục cá nhân vẫn hoạt động bằng `localStorage`.

## Hướng dẫn điều khiển

| Thiết bị | Thao tác |
|---|---|
| Máy tính | **← / →** hoặc **A / D** để lái |
| Chuột | Di chuột trong vùng chơi để lái |
| Điện thoại | Chạm/kéo trong vùng chơi hoặc giữ **◀ / ▶** |
| Tạm dừng | **P**, **Esc**, hoặc nút **Tạm dừng** |
| Chơi lại | **Space / Enter** khi ở màn hình kết quả, hoặc nhấn nút |

Mỗi tinh thể cho điểm và gia tăng combo nếu nhặt liên tiếp trong khoảng ngắn. Vật phẩm màu hồng cung cấp **một lần bảo vệ bằng khiên**. Mức khó tăng theo thời gian ở cả ba chế độ.

## API và dữ liệu

| Phương thức | Đường dẫn | Vai trò |
|---|---|---|
| GET | `/api/health` | Kiểm tra server |
| GET | `/api/scores?mode=endless` | 10 điểm cao nhất Endless |
| GET | `/api/scores?mode=sprint` | 10 điểm cao nhất Sprint |
| POST | `/api/scores` | Gửi điểm với JSON `name`, `score`, `mode`, `duration` (mili giây) |

Backend giới hạn kích thước request, lọc tên, kiểm tra số điểm/chế độ/thời lượng, giới hạn tần suất gửi, từ chối POST cross-origin và dùng truy vấn SQLite có tham số. Mỗi chế độ giữ tối đa 500 bản ghi cao nhất. Dữ liệu nằm tại `neon_drift.sqlite3` (không được commit); có thể đổi bằng `NEON_DB_PATH`.

**Cảnh báo về công bằng:** Điểm số vẫn do client gửi, server **không có bằng chứng mô phỏng trận đấu và không chống cheat tuyệt đối**. Bảng xếp hạng chỉ dành cho giải trí. Không dùng cho giải đấu có thưởng hoặc triển khai công khai không kiểm soát nếu chưa bổ sung xác minh server-side. Các dữ liệu Star/Score không phải thông tin cá nhân cần thiết để chơi; chỉ gửi tên và điểm khi bạn bấm **Lưu điểm**.

Server mặc định chỉ nghe `127.0.0.1`; để chơi từ điện thoại trên mạng LAN tin cậy, đặt `HOST=0.0.0.0` và cho phép cổng TCP trên firewall Private. **Không mở server điểm lên Internet khi chưa có HTTPS, chống gian lận và cơ chế chống lạm dụng phù hợp.**

## Kiểm thử và chất lượng

```bash
python -m unittest discover -s tests -p 'test_*.py' -v
node --check game.js
```

GitHub Actions chạy thêm trình duyệt Chromium ở các viewport **1440, 800, 390, 320px**, kiểm tra luồng chọn chế độ → bắt đầu → tạm dừng → tiếp tục → về menu, hiệu ứng và lỗi JavaScript. Ảnh chụp giao diện từ CI được đính kèm vào artifacts khi workflow thành công.

## Cấu trúc dự án

```text
index.html                  Giao diện game, HUD, menu, bảng xếp hạng
style.css                   Thiết kế responsive & neon
game.js                     Engine Canvas, trận chơi, input và lưu tiến trình
server.py                   HTTP server, SQLite và score API
favicon.svg                 Biểu tượng game
tests/test_server.py        Kiểm thử API/backend
tests/browser-check.mjs     Kiểm thử giao diện Chromium
.github/workflows/ci.yml    CI trên GitHub
```

## Quyền riêng tư và giấy phép

Game có thể chơi mà không cần đăng nhập. Kỷ lục và thành tích lưu cục bộ trên thiết bị. Chỉ khi bấm gửi điểm, tên phi công, điểm và chế độ mới được lưu lên server chạy game. Xem [LICENSE](LICENSE) trước khi sử dụng lại tài nguyên/mã nguồn.

> Arcade Edition 2.0 giữ lại định hướng game phi thuyền neon nhưng thay hệ thống UI và game loop để vận hành như một bản game có thể chơi từ đầu đến cuối.

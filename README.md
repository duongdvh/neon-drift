<div align="right">
  <a href="README.md"><img src="https://img.shields.io/badge/Tiếng_Việt-red" alt="Tiếng Việt"></a>
  <a href="README.en.md"><img src="https://img.shields.io/badge/English-blue" alt="English"></a>
</div>

# NEON DRIFT

Arcade không gian trên web với chơi đơn, chiến dịch, farm và multiplayer.


## Demo

<p align="center"><img src="docs/images/overview.svg" width="880" alt="NEON DRIFT"></p>

Hình minh họa chức năng, không phải ảnh chụp gameplay.

URL demo công khai: **[CẦN BỔ SUNG]**. Chạy cục bộ theo hướng dẫn bên dưới.

## Mục lục

- [Giới thiệu](#giới-thiệu)
- [Tính năng chính](#tính-năng-chính)
- [Công nghệ sử dụng](#công-nghệ-sử-dụng)
- [Yêu cầu hệ thống và cài đặt](#yêu-cầu-hệ-thống-và-cài-đặt)
- [Cách dùng](#cách-dùng)
- [Cấu hình và biến môi trường](#cấu-hình-và-biến-môi-trường)
- [Cấu trúc thư mục](#cấu-trúc-thư-mục)
- [Kiểm thử](#kiểm-thử)
- [Lộ trình](#lộ-trình)
- [Đóng góp](#đóng-góp)
- [Câu hỏi thường gặp](#câu-hỏi-thường-gặp)
- [Giấy phép và liên hệ](#giấy-phép-và-liên-hệ)

## Giới thiệu

Dành cho người chơi arcade trong trình duyệt bằng bàn phím, chuột hoặc cảm ứng.

## Tính năng chính

- Endless, Sprint, Training; combo, khiên, thành tích và điểm.
- [Chiến dịch Galactic Assault](README_CAMPAIGN.md), [HA Farm](README_FARM.md).
- [Multiplayer](README_MULTIPLAYER.md) thời gian thực với server, leaderboard solo SQLite.

## Công nghệ sử dụng

HTML, CSS, JavaScript/Canvas, Python 3.10+, SQLite, aiohttp, Docker.

## Yêu cầu hệ thống và cài đặt

Python 3.10+, Git. Solo local:

```bash
git clone https://github.com/duongdvh/neon-drift.git
cd neon-drift
python server.py
```

Multiplayer: trong thư mục repo, dừng server solo rồi chạy:

```bash
python -m pip install -r requirements.txt
python multiplayer_server.py
```

Mở http://localhost:8000/. Docker: `docker compose up --build` (cần Docker Compose).

## Cách dùng

Chọn mode, di chuyển bằng A/D hoặc mũi tên, chuột/chạm; P/Esc để pause. Học điều khiển chế độ bắn súng trong guide riêng.

## Cấu hình và biến môi trường

`.env.example`: `HOST`, `PORT`, `NEON_DB_PATH`, `PUBLIC_ORIGIN` cho reverse proxy. Điểm solo SQLite, room online trong RAM; ví HA dùng cùng trình duyệt. Leaderboard solo là điểm client tự báo, không có đảm bảo anti-cheat.

## Cấu trúc thư mục

- `index.html`
- `game.js`
- `server.py`
- `multiplayer_server.py`
- `campaign.html`
- `farm.html`
- `multiplayer.html`
- `tests/`
- `Dockerfile`
- `compose.yaml`

## Kiểm thử

```sh
python -m unittest discover -s tests -p 'test_*.py' -v
node --check game.js
```

## Lộ trình

[CẦN BỔ SUNG] — lộ trình chính thức chưa xác nhận.

## Đóng góp

Hướng dẫn `CONTRIBUTING.md`: [CẦN BỔ SUNG]. Mở issue hoặc PR, giữ phạm vi nhỏ, kiểm tra thay đổi, không commit token hoặc dữ liệu riêng tư.

## Câu hỏi thường gặp

**Chơi online có cần cài app?** Không, nhưng server multiplayer phải chạy. Dữ liệu phòng mất khi server restart.

## Giấy phép và liên hệ

Xem điều khoản và phạm vi trong [LICENSE hiện có](LICENSE). Tài liệu này không thay đổi giấy phép hoặc quyền đối với tài nguyên.

Chủ repo / liên hệ: [@duongdvh](https://github.com/duongdvh). Báo lỗi tại [Issues](https://github.com/duongdvh/neon-drift/issues).

**Tài liệu chi tiết trước lần chuẩn hóa:** [README.md](https://github.com/duongdvh/neon-drift/blob/8a978f24c462fdf75557ccb12c2a9e5ab4dd324a/README.md). Giữ liên kết để tra cứu hướng dẫn nâng cao và quy tắc cũ; kiểm tra lại nếu mã nguồn thay đổi.

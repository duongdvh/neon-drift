<p align="right"><a href="./README.md"><img src="https://img.shields.io/badge/VN-Ti%E1%BA%BFng%20Vi%E1%BB%87t-138c78?style=for-the-badge" alt="Tiếng Việt"></a> <a href="./README.en.md"><img src="https://img.shields.io/badge/EN-English-355d91?style=for-the-badge" alt="English"></a></p>

# Neon Drift
<p align="center"><strong>Game phi thuyền né thiên thạch, nhặt pha lê và ghi điểm.</strong></p>

<p align="center">[GitHub](https://github.com/duongdvh/neon-drift)</p>

<p align="center"><img src="docs/images/overview.svg" alt="Neon Drift — minh họa tính năng" width="880"></p>

<p align="center"><sub>Hình minh họa chức năng, không phải ảnh chụp ứng dụng.</sub></p>

| Điểm nổi bật | Mô tả |
|---|---|
| 01 | Hiệu ứng Canvas |
| 02 | Điều khiển bàn phím, chuột và cảm ứng |
| 03 | Python/SQLite leaderboard |

---


A polished browser arcade game: steer a starship through a neon asteroid field, collect crystals, build chains and survive as the void gets faster.

## Features

- Responsive canvas visuals with layered space haze, parallax stars, animated ship thrusters, glowing asteroids and crystal particles.
- Keyboard, mouse and touch controls.
- Crystal chains add bonus points; a rare shield power-up absorbs one collision.
- Difficulty rises over time; pause/resume with `P`.
- Optional synthesized sound effects, personal best saved in the browser, and a top 10 leaderboard saved by the backend.

## Run locally

Requires Python 3.10 or later. No third-party Python packages are required.

```powershell
cd livrables/neon-drift
python server.py
```

Open <http://127.0.0.1:8000>. Set `PORT` to change the port. The server listens on localhost by default. Leaderboard data is stored in `neon_drift.sqlite3` beside `server.py` and is excluded from Git.

## Controls

- Left/right arrows or `A`/`D` move the ship.
- Mouse or touch movement also steers the ship.
- `P` pauses or resumes; `Space` or `Enter` starts/restarts.
- Toggle sound from the header. Crystals grant points and chains; pink shields absorb one asteroid hit.

## Architecture

- `server.py`: standard-library HTTP server, JSON score API, input validation and SQLite persistence.
- `index.html`, `style.css`, `game.js`: responsive UI and canvas game loop.

The local version has no account system and the backend does not independently verify game scores. Do not expose the leaderboard server publicly without adding authentication, rate limiting and score validation.



## Naming and commit conventions

These notes describe the current structure and suggest a consistent approach for new changes; existing file names and history are not automatically renamed or rewritten.

### Naming

- Keep `index.html`, `style.css`, `game.js`, and `server.py`. Prefer Python `snake_case`, JavaScript `camelCase`, and kebab-case for new HTML IDs/CSS classes.
- Prefer descriptive names for new files and folders; use lowercase kebab-case where appropriate, without overriding framework conventions or existing Python/module names. Paths are case-sensitive; update references if a rename is necessary.
- New branch names may describe their purpose, e.g. `feat/short-description` or `fix/short-description`; keep the existing default branch.

### Commits

Recent history mainly uses direct English descriptions. Use a concise imperative subject for new commits, e.g. `Add image preview`, `Fix mobile layout`, `Update setup guide`; do not rewrite existing history.

- Keep each commit focused; inspect `git status`, `git diff`, and `git diff --cached`, then run the checks relevant to the change.
- Never commit secrets, real `.env` files, private data, or unnecessary generated files. Check third-party licenses and retain required notices and attribution.
- Add a `Co-authored-by: Name <email>` trailer only for a real consenting co-author; do not rewrite shared history. On GitHub use **Commit changes…**, or stage specific files and use `git commit -m "Describe the change"`.


## Quy tắc đặt tên và commit

Những điểm bên dưới ghi nhận cấu trúc hiện có và đề xuất cách thống nhất cho thay đổi mới; không yêu cầu đổi tên tệp hoặc sửa commit cũ.

### Đặt tên

- Giữ `index.html`, `style.css`, `game.js`, `server.py`; Python mới ưu tiên `snake_case`, biến/hàm JavaScript `camelCase` và `id`/class CSS kiểu `kebab-case`.
- Với tệp/thư mục mới, ưu tiên tên mô tả rõ, chữ thường và gạch ngang khi phù hợp với loại dự án; không áp dụng máy móc cho tên framework, file Python hoặc những tên đã có. Đường dẫn phân biệt chữ hoa/thường; khi đổi tên cần sửa mọi tham chiếu.
- Nhánh mới có thể đặt theo mục đích như `feat/mo-ta-ngan` hoặc `fix/mo-ta-ngan`; giữ nguyên nhánh mặc định hiện tại.

### Commit

Lịch sử gần đây chủ yếu dùng thông điệp mô tả trực tiếp bằng tiếng Anh. Với commit mới, dùng câu ngắn bắt đầu bằng động từ, ví dụ `Add image preview`, `Fix mobile layout`, `Update setup guide`. Một số commit cũ có thể khác; không viết lại lịch sử.

- Chỉ đưa một nhóm thay đổi liên quan vào mỗi commit; kiểm tra `git status`, `git diff`, phần đã chọn bằng `git diff --cached` và chạy kiểm tra phù hợp trước khi commit.
- Không commit mật khẩu, token, `.env` thật, dữ liệu riêng tư hoặc file sinh không cần thiết. Khi dùng mã/tài nguyên bên ngoài, kiểm tra giấy phép, giữ thông báo bản quyền và ghi nguồn theo yêu cầu.
- Nếu có đồng tác giả thật sự, chỉ thêm `Co-authored-by: Tên <email>` khi thông tin chính xác và được đồng ý; không sửa tác giả hay viết lại lịch sử đã chia sẻ.
- Trên GitHub dùng **Commit changes…**; trên máy có thể chọn tệp bằng `git add <đường-dẫn>`, xem `git diff --cached`, rồi dùng `git commit -m "Mô tả thay đổi"`. Đẩy lên nhánh đã chọn và tạo pull request khi cần xem lại.


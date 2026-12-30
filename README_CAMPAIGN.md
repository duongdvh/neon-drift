# NEON DRIFT — Galactic Assault 5.0

<p align="right"><a href="./README_CAMPAIGN.md">🇻🇳 Tiếng Việt</a> · <a href="./README_CAMPAIGN.en.md">🇬🇧 English</a></p>

**Bản game bắn phi thuyền arcade độc lập, lấy cảm hứng từ thể loại game bắn đội hình gà nhưng sử dụng đồ họa hình học/nhân vật gốc, không sao chép tài nguyên hoặc tên game khác.**

## Nội dung chiến dịch

| Hạng mục | Chi tiết |
|---|---|
| Chiến dịch | **18 màn** thuộc **6 thiên hà**; mỗi màn có 3 wave |
| Bản đồ | Nebula Front (1–3), Solar Outpost (4–6), Frozen Orbit (7–9), Crystal Canyon (10–12), Cyber Citadel (13–15), Void Throne (16–18) |
| Boss | 6 boss ở các màn **3, 6, 9, 12, 15, 18**, có thanh máu và đạn theo hình quạt |
| Chủng địch | Scout, Zig, Diver, Turret, Armored, Phantom, Sector Boss; có di chuyển và tấn công khác nhau |
| Vật phẩm | Rapid (tăng tốc bắn), Spread (đạn tỏa), Shield (khiên), Repair (hồi máu), Overdrive (sát thương), Nova (bom) |
| Vũ khí và chiêu | Laser thường và súng tỏa, bom NOVA dọn đạn/gây sát thương diện rộng |
| Phát triển nhân vật | Tiền tín dụng thưởng sau màn, nâng cấp vĩnh viễn pháo, giáp, động cơ, nam châm (trong trình duyệt) |
| Theo dõi thành tích | Điểm cao nhất từng màn, số sao 1–3, số quái đã hạ, cấp đã mở |
| Thân thiện di động | Chạm kéo trực tiếp, điều khiển trái/phải, nút BẮN, bắn tự động mặc định, NOVA, tạm dừng tự động khi mất focus |
| Chất lượng | 18-level Node test, Chromium browser smoke trên 1440/800/390/320px, bảo toàn game solo arcade cũ |

> **Tiến độ chiến dịch lưu ở localStorage của trình duyệt**, không được chia sẻ giữa điện thoại/máy tính và không phải dữ liệu xếp hạng có xác minh. Không cần đăng nhập để chơi.

## Khởi động bằng Termux trên Android

Nếu bạn đã cài Termux và repository \`~/neon-drift\` từ trước:

\`\`\`bash
cd ~/neon-drift
git pull origin main
source .venv/bin/activate
python -m pip install -r requirements.txt
termux-wake-lock
HOST=0.0.0.0 PORT=8000 python multiplayer_server.py
\`\`\`

**Game bắn súng cá nhân:** \`http://127.0.0.1:8000/campaign.html\`

**Game bắn súng multiplayer:** \`http://127.0.0.1:8000/multiplayer.html\`

Từ một điện thoại khác trên cùng Wi-Fi, thay \`127.0.0.1\` bằng địa chỉ IPv4 Wi-Fi thật của máy Termux, ví dụ \`http://192.168.1.187:8000/campaign.html\`. Đây là địa chỉ minh họa, IP có thể thay đổi theo mạng.

Nếu cổng 8000 đã dùng, chạy \`PORT=8080 python multiplayer_server.py\` và đổi số cổng trong URL. Khi cập nhật code đang chạy, nhấn Ctrl+C để dừng phiên cũ **trước khi** chạy phiên bản mới. Không chạy nhiều server trên cùng cổng.

## Điều khiển

| Hành động | Máy tính | Điện thoại |
|---|---|---|
| Di chuyển | A/D hoặc ←/→ | Vuốt/kéo trên sân hoặc giữ ◀/▶ |
| Bắn | Space hoặc auto-fire | Giữ **BẮN** hoặc bật **BẮN TỰ ĐỘNG** |
| NOVA | B | Nút **NOVA** |
| Tạm dừng | P/Esc | Nút **TẠM DỪNG** |
| Chơi tiếp | Nút tiếp tục | Nút tiếp tục |

Âm thanh tắt theo mặc định; người chơi có thể chủ động bật trong giao diện. Game tự tạm dừng khi chuyển sang ứng dụng khác.

## Bắn súng multiplayer

Phòng multiplayer cũ vẫn tồn tại với 2–8 phi công và 6 bản đồ. Các tính năng mới:

- Người chơi giữ nút bắn hoặc bật auto-fire. Server tạo đạn tại vị trí phi thuyền; client **không gửi tọa độ viên đạn, máu địch hoặc điểm hạ quái**.
- Các đội địch Scout, Zig, Diver, Turret, Armored, Phantom, kèm boss trong các mốc thời gian. Địch bắn đạn về phía người chơi.
- Tiêu diệt địch để lấy điểm, nâng cấp súng laser và nhặt NOVA/Rapid. Dùng NOVA tiêu đạn địch và gây sát thương diện rộng.
- Trên PC trong multiplayer: **Space** để bắn, **E** Dash, **N** NOVA, A/D/←/→ để lái.
- Phòng chơi Co-op/Race/Storm, chat, hồi sinh đồng đội và các chế độ cũ vẫn hoạt động.

**Giới hạn hạ tầng:** Máy chủ dùng một tiến trình Python; phòng đang chạy nằm trong RAM, không có đồng bộ nhiều instance hay chống DDoS quy mô lớn. Trình duyệt của từng thiết bị tự lưu tiến độ chơi đơn; game multiplayer server tính đạn và điểm hạ địch. Các bài kiểm thử tự động chưa thay thế được kiểm thử tải trên 8 điện thoại vật lý.

## Kiểm thử

\`\`\`bash
node tests/campaign-rules.mjs
node --check campaign.js
node --check multiplayer.js
python -m unittest discover -s tests -p 'test_*.py' -v
\`\`\`

GitHub Actions chạy Chromium smoke riêng cho chiến dịch và multiplayer tại bốn độ phân giải. Mọi hình ảnh/sprite trong game được tạo bằng Canvas, không dùng ảnh nhân vật/bản đồ bên thứ ba.

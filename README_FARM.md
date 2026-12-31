# Neon Drift · HA Infinite Farm 7.0

<p align="right"><a href="./README_FARM.md">🇻🇳 Tiếng Việt</a> · <a href="./README_FARM.en.md">🇬🇧 English</a></p>

## Chế độ cày xu HA độc lập

Mở **`/farm.html`** để vào **HA Mining Rift**: một bản đồ chơi đơn, tách biệt hẳn chiến dịch 18 màn và multiplayer. Quái xuất hiện vô tận; mỗi **5 wave** xuất hiện boss có HP tăng theo độ khó. Người chơi có thanh máu và chỉ mất một phần HP khi bị tấn công.

**Xu HA:** thưởng theo số quái, loại quái, boss, thiên thạch và các mốc thành tích. Xu được lưu ngay khi kiếm được; thua trận không mất xu.

**Cửa hàng:** 8 phi thuyền (Swift, Falcon, Atlas, Viper, Orion, Phantom, Titan, Phoenix), 10 màu sơn, 6 kỹ năng (HA bonus, hồi máu, tăng sát thương, hồi vòng nhanh, tăng tốc bắn, săn boss) và 4 nâng cấp vĩnh viễn. Tàu có HP, tốc độ, sát thương khác nhau.

**Đạn và vật phẩm:** Laser một tia, Triple ba tia, Thunder sét giật lan, tối đa 7 cấp. Vật phẩm xuất hiện ngẫu nhiên gồm đạn, xu HA, hồi HP, vòng bảo vệ, bom, khiên. Có thể bắn phá các vật thể rơi.

**Ví HA và các vật phẩm đã mua dùng chung với chiến dịch** trên cùng trình duyệt. Tiến độ bản 6.0 được chuyển từ `neon-assault-v5` sang `neon-ha-hangar-v7` nếu chưa có hồ sơ mới.

## Chạy với Termux

```bash
cd ~/neon-drift
git pull origin main
source .venv/bin/activate
python -m pip install -r requirements.txt
termux-wake-lock
HOST=0.0.0.0 PORT=8000 python multiplayer_server.py
```

Mở `http://127.0.0.1:8000/farm.html`. Nhấn Ctrl+C để dừng server cũ trước khi cập nhật.

**Điều khiển:** A/D hoặc ←/→ để lái, Space bắn, 1/2/3 đổi loại đạn, R bật vòng an toàn, B dùng NOVA, P hoặc Esc tạm dừng. Trên Android kéo trong sân hoặc dùng các nút lớn.

## Kiểm thử

```bash
node tests/farm-rules.mjs
node --check farm.js
python -m unittest discover -s tests -p 'test_*.py' -v
```

CI còn chạy Chromium ở 1440, 800, 390 và 320 px, kiểm tra mua/trang bị, lưu dữ liệu qua tải lại và đồng bộ với campaign.

**Lưu ý:** HA chỉ là tiền ảo lưu cục bộ trong trình duyệt, không đồng bộ giữa các máy hoặc có giá trị tiền thật. Xóa dữ liệu trình duyệt có thể làm mất xu và tiến độ.

## Bản vá 7.1 — Boss vô tận chính xác

- Khi số quái hạ tăng nhanh làm nhảy nhiều wave, các mốc boss 5/10/15/... được đưa vào hàng đợi, không bỏ sót boss kể cả lúc bản đồ đầy quái.
- Boss wave 5 dùng chùm đạn hình quạt; từ wave 10 bắn hình chữ thập, từ wave 15 bắn xoáy tròn. Khi boss cuồng nộ, số đạn tăng. HP của boss tiếp tục tăng theo wave.
- Tích hợp kiểm thử quy tắc tiến trình và mẫu đạn vào `node tests/farm-rules.mjs`.

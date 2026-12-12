# Bộ câu lệnh vẽ hình — Giai đoạn 2 (ADR-0002)

> Dùng để tạo hình bằng AI hoặc đưa cho họa sĩ. Token màu/chữ: `docs/design-system/duck-paladin/MASTER.md`.
> Câu lệnh viết tiếng Anh vì các công cụ hiểu tốt nhất; ghi chú tiếng Việt.
> Trước khi dùng cho bản public: đọc điều khoản dùng thương mại của công cụ (thường phải gói trả phí).

## 0. Quy trình đề xuất

1. **Tạo 1 nhân vật mẫu trước** (Thánh Gióng) bằng khối STYLE + câu lệnh riêng → chọn bản đẹp nhất.
2. Dùng bản đó làm **ảnh tham chiếu phong cách** (style reference) cho mọi hình sau, để cả bộ đồng bộ.
3. Mỗi nhân vật xin **2 thứ**: (a) ảnh toàn thân tư thế đứng, (b) **bảng bộ phận tách rời** (mục 4) để ghép chuyển động.
4. Xuất **SVG** nếu công cụ cho phép (Recraft), không thì PNG nền trong suốt ≥ 1024 px.
5. Đặt tên file theo id trong game: `giong_full.svg`, `giong_parts.svg`, `an_giao_full.svg`…

## 1. Khối STYLE (dán vào đầu MỌI câu lệnh)

```
Vietnamese Dong Ho woodblock folk painting style, chibi proportions (head about 40% of body height),
bold uniform black ink outline 3px, flat folk colors with soft two-tone gradient shading
(light top-left, dark bottom-right), small white highlight stroke, soft ellipse ground shadow,
limited palette: vermilion red #C8322B, turmeric yellow #E3AE2B, indigo #2D3E6E, leaf green #3F7D4A,
ink black #1D1A17, warm skin #FDE2C2, on rice-paper beige background #F1DDB4,
clean vector illustration, 2D game character, side view facing right, full body, centered,
dignified and heroic, not comical
```

## 2. Khối CẤM (negative prompt / "avoid")

```
no pixel art, no anime, no realistic photo, no 3D render, no neon, no dark background,
no Chinese or Japanese armor styling, no samurai, no modern clothing, no text, no watermark,
no extra limbs, no blur, no glossy plastic look
```

Phe địch (giặc Ân, truyền thuyết) thêm: `purple #6A3F86 dominant, fictional ancient bronze-age army, not tied to any modern nation`.

## 3. Câu lệnh từng nhân vật (chương 1)

| id | Câu lệnh (sau khối STYLE) |
| --- | --- |
| `giong` | `young boy-giant warrior Thanh Giong, iron helmet with red plume, indigo iron armor, red cape, holding a long green bamboo staff, determined calm face` |
| `sontinh` | `Mountain Lord Son Tinh, tall regal warrior, green and brown robe with stone-textured shoulder plates, mountain-shaped crown, holding a staff topped with a stone, wise stern face` |
| `danbinh` | `village militia man, brown tunic, conical leaf hat (non la), wooden spear, simple sandals` |
| `cungthu` | `village archer, green tunic, headband, wooden longbow, quiver on back` |
| `giaobinh` | `spearman, indigo tunic, round helmet, long spear with red tassel` |
| `khienmay` | `shield bearer, large round woven rattan shield, short sword, sturdy stance` |
| `thaylang` | `village healer, white and beige robe, herb basket, gentle face, holding a medicine gourd` |
| `trongdong` | `drummer carrying a small bronze Dong Son drum with sun pattern, red sash` |
| `ngua_sat` | `iron horse breathing fire, dark grey iron body with rivets, red flames from mouth, galloping` |
| `doi_tre` | `young villager with a sharpened bamboo spear, rolled-up trousers, eager face` |
| `voi_chin_nga` | `war elephant with nine tusks, decorated red and gold saddle cloth, heavy charging pose` |
| `son_binh` | `stone golem soldier made of grey rocks with moss, glowing amber eyes, massive fists` |
| `an_giao` | `enemy spearman, purple tunic, bronze helmet, bronze-tipped spear` |
| `an_cung` | `enemy archer, purple robe, bronze bow` |
| `an_khien` | `enemy heavy infantry with rectangular bronze shield` |
| `an_chienxa` | `enemy two-wheeled bronze war chariot pulled by one horse, purple banners` |
| `an_phuthuy` | `enemy sorcerer, purple hooded robe, bronze mask, staff with smoke` |
| `an_thuchien` | `enemy war beast, purple-armored tiger-like beast with bronze collar` |
| `an_tinhnhue` | `enemy elite guard, ornate bronze armor with purple cloak, halberd` |
| `an_tuong` | `enemy general boss, large, ornate bronze armor, purple cape, bronze axe, intimidating but not gory` |

## 4. Bảng bộ phận để ghép chuyển động (rig)

Thêm vào sau câu lệnh nhân vật:

```
character parts sheet for 2D skeletal animation, each body part separated with spacing on a plain
background: head, torso, upper arm left, forearm+hand left, upper arm right, forearm+hand right,
thigh left, shin+foot left, thigh right, shin+foot right, weapon, cape/accessory,
same style, same scale, no overlap, labeled order left to right
```

Ngựa sắt / voi / thú chiến / chiến xa: `body, head, neck, 4 legs, tail, rider (if any), weapon`.

## 5. Nền theo địa hình (2 lớp, ngang 2048 × 512, nối liền hai đầu)

| Địa hình | Lớp xa (`*_far`) | Mặt đất chỗ đứng (`*_ground`, cao 128 px) |
| --- | --- | --- |
| `village` | `Vietnamese village with red-tiled roofs, bamboo hedges, banyan tree, distant rice fields` | `packed earth village road with small stones and grass tufts` |
| `plain` | `wide green rice fields, dikes, distant low hills, sun disc` | `dirt path between rice paddies` |
| `bamboo` | `dense bamboo forest, tall green stalks with leaves` | `forest floor of fallen bamboo leaves` |
| `mountain` | `layered misty mountains (Soc Son), pine trees` | `rocky mountain path with grey stones` |
| `river` (chương sau) | `wide river with wooden boats and a thatched stilt pavilion` | `bamboo raft and wooden plank bridge` |

Thêm cho nền: `seamless horizontal tiling, no characters, flat Dong Ho style, low detail so characters stand out`.

## 6. Biểu tượng skill / item (512 × 512, nền giấy, khung tròn mực)

`nho_tre` bamboo stalk sweeping arc · `doi_non` rising rock wall · `hoi_mau` green healing herb leaf · `mua_ten` rain of arrows · `khien` round woven shield glowing · `com_nam` rice ball wrapped in leaf · `sam_set` lightning bolt · `trong_tran` war drum with motion lines · `giap_sat` iron armor · `kiem_dong` bronze sword · `ngoc_trai` pearl · `bao_gao` rice sack · `bua_ho_menh` red talisman paper · `cung_dai` longbow.

Thêm: `single centered icon, bold ink outline, flat folk colors, no text`.

## 7. Sau khi có hình

Gửi file vào `assets/incoming/` (hoặc đưa đường dẫn). Claude sẽ: kiểm tỉ lệ và màu với MASTER.md, tách/đặt điểm khớp cho rig, thay vào lớp hình mà không sửa logic game.

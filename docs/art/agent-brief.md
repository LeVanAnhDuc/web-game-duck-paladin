# Brief cho agent tạo hình — copy nguyên khối

> Cách dùng: mở công cụ vẽ (Recraft khuyên dùng; hoặc ChatGPT / Gemini / Scenario).
> **Bước 1** dán khối "CONTEXT" (mục A) một lần ở đầu cuộc trò chuyện / vào ô "style instructions".
> **Bước 2** gửi lần lượt từng "BATCH" (mục B). Mỗi batch = một lần tạo.
> **Bước 3** lưu file đúng tên + đúng thư mục (mục C). Xong báo Claude: "đã có hình batch X".
> Câu lệnh chi tiết từng nhân vật nằm ở `prompt-pack.md` (cùng thư mục) — brief này đã gộp sẵn.

---

## A. CONTEXT — dán một lần

```
You are the art generator for "Duck Paladin", a 2D side-scrolling lane-defense mobile web game
whose heroes are legendary and historical heroes of Vietnam. Chapter 1: Thanh Giong (legend)
fights the invading An army (a fictional ancient bronze-age army, NOT any modern nation).

ART DIRECTION (apply to every image, no exceptions):
- Vietnamese Dong Ho woodblock folk painting look, redrawn as clean modern vector art.
- Chibi proportions: head ~40% of body height, big readable silhouettes.
- Bold uniform black ink outline (#1D1A17), ~3px at 1024px canvas; rounded line caps.
- Flat folk colors with SOFT two-tone gradient shading (light top-left -> dark bottom-right),
  one small white highlight stroke per large shape, soft ink ground-shadow ellipse under feet.
- Palette ONLY: vermilion #C8322B (#E2493F/#9C231C), turmeric #E3AE2B (#F6C94A/#C28A14),
  indigo #2D3E6E (#4A63A3/#1F2D55), leaf green #3F7D4A (#4F9A5A/#2F6B3C), ink #1D1A17,
  skin #FDE2C2/#E9B384, rice-paper beige #F1DDB4. Enemy side uses purple #6A3F86
  (#8A5BB0/#4B2A68) as its dominant color; player side never uses purple.
- Heroes are dignified and heroic, never comical or disrespectful.
- Side view, facing RIGHT for player units/heroes, facing LEFT for enemies.

TECHNICAL RULES:
- Output SVG if possible; otherwise PNG with TRANSPARENT background, 1024x1024.
- One subject per image, centered horizontally, feet on a baseline at 92% of canvas height,
  subject height = 80% of canvas for normal units (heroes 90%, bosses/elephant/chariot fill width
  up to 90%). Keep the same scale across the whole set.
- No text, no watermark, no frame, no background scenery (except background batches).

AVOID: pixel art, anime, photorealism, 3D render, neon, dark backgrounds, Chinese/Japanese armor
or samurai styling, modern clothing, gore, extra limbs, blur, glossy plastic.
```

---

## B. BATCH — gửi lần lượt

**Batch 0 — hình chuẩn phong cách (làm trước, chọn bản đẹp nhất làm style reference cho mọi batch sau)**
```
Full-body character: young boy-giant warrior Thanh Giong, iron helmet with red plume, indigo iron
armor, red cape, holding a long green bamboo staff, determined calm face. Facing right. Give me 4 variations.
```

**Batch 1 — anh hùng (mỗi dòng một lần tạo, dùng ảnh batch 0 làm tham chiếu)**
```
1) Full-body: Thanh Giong (same design as reference). Facing right.
2) Full-body: Mountain Lord Son Tinh, tall regal warrior, green and brown robe with stone-textured
   shoulder plates, mountain-shaped crown, staff topped with a stone, wise stern face. Facing right.
```

**Batch 2 — lính phe ta (facing right)**
```
danbinh: village militia man, brown tunic, conical leaf hat (non la), wooden spear, sandals
cungthu: village archer, green tunic, headband, wooden longbow, quiver on back
giaobinh: spearman, indigo tunic, round helmet, long spear with red tassel
khienmay: shield bearer, large round woven rattan shield, short sword, sturdy stance
thaylang: village healer, white and beige robe, herb basket, medicine gourd, gentle face
trongdong: drummer carrying a small bronze Dong Son drum with sun pattern, red sash
ngua_sat: iron horse breathing fire, dark grey iron body with rivets, red flames, galloping (no rider)
doi_tre: young villager with a sharpened bamboo spear, rolled-up trousers, eager face
voi_chin_nga: war elephant with nine tusks, red and gold saddle cloth, charging pose
son_binh: stone golem soldier of grey mossy rocks, glowing amber eyes, massive fists
```

**Batch 3 — quân giặc Ân (facing LEFT, purple dominant)**
```
an_giao: enemy spearman, purple tunic, bronze helmet, bronze-tipped spear
an_cung: enemy archer, purple robe, bronze bow
an_khien: enemy heavy infantry with rectangular bronze shield
an_chienxa: enemy two-wheeled bronze war chariot pulled by one horse, purple banners
an_phuthuy: enemy sorcerer, purple hooded robe, bronze mask, smoking staff
an_thuchien: enemy war beast, purple-armored tiger-like beast with bronze collar
an_tinhnhue: enemy elite guard, ornate bronze armor, purple cloak, halberd
an_tuong: enemy general BOSS, large, ornate bronze armor, purple cape, bronze axe, intimidating, no gore
```

**Batch 4 — bảng bộ phận để ghép chuyển động (cho từng nhân vật đã chọn ở batch 1–3)**
```
Character parts sheet of <ID / description> for 2D skeletal animation, SAME design as the reference
image. Plain white background. A strict grid of 4 columns x 3 rows of equal square cells (target
1152x864, 288x288 per cell); one part per cell, centred, at the same scale as the full-body image,
nothing crossing a cell edge. Limbs drawn straight and vertical, joint end at the TOP of the part,
with a little extra overlap area at the joint ends. Faint light-grey grid lines are fine.
No labels, no text. Cells in reading order (left to right, top to bottom):
<TEMPLATE LIST — paste exactly one of the four below>
```

Chọn **một** mẫu theo id (`src/art/rig/templates.ts`); thay `<TEMPLATE LIST>` bằng đúng danh sách dưới đây:

- **humanoid** (mọi id còn lại):
  ```
  row 1: head (with helmet/hat), torso, accessory (cape/shield/basket/drum; leave EMPTY if none), weapon
  row 2: upper arm FRONT, forearm+hand FRONT, upper arm BACK, forearm+hand BACK
  row 3: thigh FRONT, shin+foot FRONT, thigh BACK, shin+foot BACK
  ```
- **quadruped** (`ngua_sat`, `voi_chin_nga`, `voi_me_linh`, `an_thuchien`):
  ```
  row 1: body, head, tail, accessory (saddle/armour; leave EMPTY if none)
  row 2: front upper leg NEAR, front lower leg NEAR, front upper leg FAR, front lower leg FAR
  row 3: back upper leg NEAR, back lower leg NEAR, back upper leg FAR, back lower leg FAR
  ```
- **chariot** (`an_chienxa`):
  ```
  row 1: horse body, horse head, chariot body, wheel
  row 2: driver torso, driver head, driver arm, weapon (banner or spear)
  row 3: horse front leg NEAR, horse front leg FAR, horse back leg NEAR, horse back leg FAR
  ```
- **rider** (`haibatrung`, `batrieu`, `han_ky` — người ngồi trên voi/ngựa):
  ```
  row 1: mount body (NO head, NO legs, NO rider; saddle cloth is fine), mount head, mount tail,
         the rider SEATED, as ONE piece, legs hanging down, WITHOUT the weapon arm
         (two riders sitting together stay one piece)
  row 2: rider weapon upper arm (vertical, shoulder at top), rider forearm+hand (vertical, elbow
         at top, fist closed to grip), weapon alone (vertical), accessory (flag on its pole; leave
         EMPTY if none)
  row 3: mount front leg NEAR, front leg FAR, back leg NEAR, back leg FAR (each a WHOLE leg,
         vertical, hip at top)
  ```
  Quay mặt thú và người theo hình toàn thân (quân ta sang phải, quân Hán sang trái; sheet quay trái thì `mirror: "all"` trong `config.ts`). Đầu voi/ngựa cần `anchors.head` ở cổ, đuôi cần `anchors.tail` ở gốc đuôi (xem `haibatrung_rig.json`, `han_ky_rig.json`); chỗ ngồi, vai và tay cầm cờ khai ở `config.ts` (ADR-0013).

"FRONT/NEAR" là phía gần người xem. File lưu `assets/incoming/parts/<id>_parts.png`; bảng vẽ lệch ô/xoay/khớp thì thêm `<id>_rig.json` (xem README, mục "Bảng bộ phận"). Nhập bằng `pnpm art:import`.

**Batch 5 — nền (2 lớp mỗi địa hình, ngang 2048 x 512, nối liền 2 đầu)**
```
Seamless horizontally tiling 2D game background layer, flat Dong Ho style, low detail, no characters.
far layer (2048x512, opaque): <FAR>
ground strip (2048x128, transparent above the ground line): <GROUND>

village  - FAR: Vietnamese village, red-tiled roofs, bamboo hedges, banyan tree, distant rice fields
           GROUND: packed earth village road with small stones and grass tufts
plain    - FAR: wide green rice fields, dikes, distant low hills, sun disc
           GROUND: dirt path between rice paddies
bamboo   - FAR: dense bamboo forest, tall green stalks and leaves
           GROUND: forest floor of fallen bamboo leaves
mountain - FAR: layered misty mountains (Soc Son), pine trees
           GROUND: rocky mountain path with grey stones
```

**Batch 6 — biểu tượng (512 x 512, một biểu tượng ở giữa, khung tròn mực, nền giấy #F1DDB4)**
```
nho_tre: bamboo stalk sweeping arc        doi_non: rising rock wall
hoi_mau: green healing herb leaf          mua_ten: rain of arrows
khien: round woven shield glowing         com_nam: rice ball wrapped in leaf
sam_set: lightning bolt                    trong_tran: war drum with motion lines
giap_sat: iron armor                       kiem_dong: bronze sword
ngoc_trai: pearl                           bao_gao: rice sack
bua_ho_menh: red talisman paper            cung_dai: longbow
```

---

## C. LƯU FILE Ở ĐÂU

Thư mục (tạo nếu chưa có):

```
D:\Learn\web-app-ecosystem\web-game\web-game-duck-paladin\assets\incoming\
  style\        giong_ref.svg                (batch 0 — bản bạn chọn)
  heroes\       giong_full.svg  giong_parts.svg  sontinh_full.svg  sontinh_parts.svg
  units\        danbinh_full.svg  danbinh_parts.svg  ...   (id đúng như batch 2)
  enemies\      an_giao_full.svg  an_giao_parts.svg  ...   (id đúng như batch 3)
  backgrounds\  village_far.png  village_ground.png  plain_far.png ...
  icons\        nho_tre.svg  hoi_mau.svg  giap_sat.svg ...
```

Bảng bộ phận (batch 4) đi vào `assets\incoming\parts\<id>_parts.png` (PNG, nền trắng, lưới 4×3), không vào thư mục nhóm.

Quy tắc tên: **chữ thường, đúng id ở trên, hậu tố `_full` / `_parts` / `_far` / `_ground`**, đuôi `.svg` hoặc `.png`.
Nhiều bản thử cho cùng một hình? Chỉ để **bản đã chọn** trong thư mục; bản loại để chỗ khác.

Không cần làm đủ mới gửi. Thứ tự gợi ý: style → heroes → units → enemies → backgrounds → icons → parts.

## D. Sau khi lưu, Claude làm gì

1. Đọc từng file, so với MASTER.md (màu, nét, hướng mặt, tỉ lệ) — báo lại hình nào cần vẽ lại và vì sao.
2. Tối ưu SVG / nén PNG, chuyển vào thư mục hình của game (định ở kế hoạch 2/4), đặt điểm khớp cho bảng bộ phận.
3. Thay hình vector tạm bằng hình mới qua lớp hình — không sửa logic game (ADR-0002).

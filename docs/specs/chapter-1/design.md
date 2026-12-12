# Chương 1 · Thánh Gióng: thiết kế

> **Liên quan:** US-01 · US-02 · US-03 · FR-01…FR-22 · ADR-0001 · ADR-0002 · ADR-0003
> **Ngày:** 2026-12-12
> **Trạng thái:** chờ duyệt

Tài liệu này mô tả **bộ khung game và trọn chương 1**. Các chương sau dùng lại
bộ khung, chỉ thêm nội dung. Những gì ghi **(Claude đề xuất)** là đề xuất đã
trình bày cho người dùng trong lúc brainstorm và chưa bị phản đối. Những gì ghi
**(để người làm quyết)** thì người hiện thực tự chọn được.

---

## 1. Ý định và lý do

Một game thủ thành theo làn ngang, cùng thể loại và cùng cơ chế với Paladog,
**chơi được trên điện thoại lẫn máy tính và public miễn phí cho cộng đồng**.
Điểm khác biệt là **thương hiệu Việt Nam**:
- nhân vật chính là anh hùng Việt, mỗi người một đơn vị lính đặc thù;
- hình ảnh theo tranh Đông Hồ;
- mỗi chương là một thời đại, đánh với đúng đối thủ của thời đó.

Game chỉ mượn **cơ chế**. Không lấy tên, nhân vật, hình, âm thanh hay màn chơi
của Paladog.

Người dùng muốn làm **trọn một chương cùng bộ khung trước**, rồi review kỹ từng
chi tiết (màn, skill, lính, thẻ…) trước khi mở rộng.

## 2. Mục tiêu · Không làm · Thất bại dù chạy được

**Mục tiêu của bản chương 1**
- Chơi trọn 10 màn của chương 1 trên trình duyệt điện thoại (màn ngang) và máy tính.
- Có đủ toàn bộ vòng lặp: chọn màn → chuẩn bị → đánh → chọn thẻ → nhận vàng → mua sắm → chơi màn tiếp hoặc chơi lại màn cũ.
- Cân bằng được người chơi bình thường qua chương ở độ khó Thường mà không phải cày quá nhiều.
- Mọi số liệu cân bằng nằm trong file dữ liệu, chỉnh không cần sửa logic.

**Không làm trong bản này**
- Không có tiền thật, nạp tiền, tài khoản hay máy chủ (ADR-0003).
- Không làm các chương 2 trở đi. Chỉ cần bộ khung sẵn sàng nhận chúng.
- Không cho tùy chỉnh phím. Đã ghi vào backlog.
- Không có chơi mạng, PvP hay bảng xếp hạng.
- Không có hình vẽ bởi AI hoặc họa sĩ. Đó là giai đoạn 2 (ADR-0002).

**Thất bại dù chạy được**
- Trông như một game Trung Quốc hay Nhật Bản, hoặc như bản sao Paladog.
- Anh hùng bị vẽ hay viết theo kiểu hề hóa, xuyên tạc sự tích.
- Gọi phe địch bằng tên quốc gia hiện đại, hoặc dùng từ miệt thị dân tộc.
- Giật hoặc khó bấm trên điện thoại: nút nhỏ, chữ to chiếm chỗ.
- Thẻ vĩnh viễn làm game quá dễ, hoặc quái tăng quá nhanh thành bức tường.

## 3. Ràng buộc

- Web tĩnh: chỉ có HTML, JS và asset, đặt trên GitHub Pages hoặc Vercel. Không có backend.
- pnpm 10, TypeScript (quy ước chung của workspace).
- Điện thoại chơi màn **ngang**. Máy tính dùng **cùng bố cục**, thêm phím tắt.
- Tiến trình lưu trên máy người chơi. Xóa dữ liệu trình duyệt là mất tiến trình (chấp nhận ở bản này).
- Hình do Claude dựng bằng vector. Lớp hình phải thay được bằng ảnh PNG sau này mà không sửa logic game (ADR-0002).
- Mọi chuỗi hiển thị lấy từ file ngôn ngữ, không hardcode (NFR-I18N-01). Bản này chỉ có tiếng Việt.

## 4. Các cách đã cân nhắc

**Nền tảng kỹ thuật** (chi tiết ở ADR-0001)

| Cách | Đánh đổi | Kết quả |
| --- | --- | --- |
| **Phaser + TypeScript + Vite** | Có sẵn camera, nhập liệu, co giãn, tween, particle, âm thanh. Đổi lại, màn hình nhiều chữ làm hơi cực hơn | **Người dùng chọn** |
| PixiJS + React | Giao diện chữ đẹp, dễ làm. Đổi lại phải tự viết camera, input, âm thanh, vòng lặp: khoảng gấp đôi phần nền móng | Loại |
| Canvas/SVG tự viết | Kiểm soát hết. Đổi lại phải làm lại mọi thứ, SVG chậm khi đông lính | Loại |
| Godot/Unity xuất web | Bản tải nặng, chậm trên điện thoại, lệch khỏi hệ pnpm/TS | Loại sớm |

**Nguồn hình** (ADR-0002): kho asset có sẵn không có anh hùng Việt và lệch
phong cách; AI hoặc họa sĩ thì đẹp nhưng chậm. Người dùng chọn **2 giai đoạn**:
(1) Claude dựng vector kiểu Đông Hồ + đổ bóng, (2) viết bộ hướng dẫn vẽ để thay
bằng hình AI hoặc họa sĩ.

**Phe địch:** người dùng chọn **kết hợp** cả ba hướng: lịch sử, truyền thuyết,
và hư cấu.

## 5. Những gì người dùng đã quyết

### 5.1 Toàn chiến dịch (định hướng, chỉ chương 1 làm ở bản này)

| Chương | Anh hùng chính | Phe địch | Loại |
| --- | --- | --- | --- |
| 1 | Thánh Gióng | giặc Ân | truyền thuyết |
| 2 | Hai Bà Trưng | quân Hán | lịch sử |
| 3 | Trần Hưng Đạo | quân Nguyên Mông | lịch sử |
| 4 | Quang Trung | quân Thanh | lịch sử |
| cuối | các anh hùng hội tụ | "Đạo quân Bóng Tối" | hư cấu |

Giữ an toàn: địch chỉ được gọi bằng tên đạo quân lịch sử như trong sách giáo
khoa. Anh hùng vẽ chibi nhưng trang trọng. Danh sách chương và thứ tự trên chỉ
là định hướng. Người dùng sẽ duyệt từng chương khi tới lượt.

### 5.2 Cấu trúc: chương → màn → round

- Mỗi chương có nhiều màn. Chương 1 có **10 màn**, màn 10 là trùm (Claude đề xuất).
- Mỗi màn có **số round ngẫu nhiên trong khoảng 3–6** (Claude đề xuất). Mỗi round là một đợt quân địch. Round cuối có quái tinh nhuệ, màn trùm thì có trùm.
- Giữa các round nghỉ vài giây. Lính, mana và vị trí trên sân giữ nguyên.
- Màn đã qua **chơi lại được**.

**Thắng / thua (người dùng chọn):**
- **Nhà địch có kết giới cho tới round cuối.** Trong các round trước, nhà địch không nhận sát thương: lính ta tới sát kết giới thì dừng lại và đánh quân địch vừa ra.
- **Vào round cuối thì kết giới vỡ**, quân tinh nhuệ xuất hiện (màn trùm thì trùm xuất hiện). **Phá nhà địch là thắng.**
- **Nhà mình vỡ là thua**, ở bất kỳ round nào.
- Round chuyển tiếp khi máy đã tung đủ lượng quân của round đó (5.7). Không cần diệt hết quân mới sang round mới (Claude quyết, giữ áp lực liên tục).

### 5.3 Chiến trường và camera

- Một làn ngang. Nhà mình ở trái, nhà địch ở phải.
- Chiến trường dài **khoảng 2,5–3 màn hình**, màn sau dài hơn (Claude đề xuất). Không bắt buộc hai nhà cùng nằm trong khung hình.
- **Camera bám theo anh hùng.** Nền có ít nhất 2 lớp: cảnh xa trôi chậm, mặt đất chỗ đứng trôi theo camera.
- **Bản đồ thu nhỏ** ở trên cùng hiện hai nhà, chấm lính hai phe, anh hùng và khung đang nhìn. Chạm hoặc giữ vào bản đồ để nhìn nhanh một chỗ, thả ra thì camera quay về anh hùng.
- **Mép màn hình** có mũi tên báo khoảng cách tới nhà địch. Khi nhà mình đang khuất mà bị đánh thì mép trái nhấp nháy đỏ.

### 5.4 Anh hùng

- Người chơi điều khiển anh hùng đi trái/phải. Anh hùng tự đánh khi địch trong tầm (Claude đề xuất).
- Anh hùng ngã thì **hồi sinh ở nhà sau vài giây**, không thua ngay (Claude đề xuất).
- Mỗi anh hùng có **1 skill riêng ★** cố định, cộng **3 ô** để lắp skill chung (Claude đề xuất số 3, người dùng chọn phím J K L + Space nên khớp 3 + 1).
- Mỗi anh hùng có **lính đặc thù ★** riêng.
- Anh hùng mặc **item trang bị** (5.9).
- **Anh hùng có level 1 tới 20, nâng bằng vàng**, mỗi level tăng chỉ số. Nâng luôn thành công (người dùng, giống lính).
- **Chọn anh hùng trước mỗi màn.**

### 5.5 Hai thanh năng lượng

- **Năng lượng lính** tự hồi theo thời gian, dùng để triệu lính.
- **Năng lượng kỹ năng** tự hồi theo thời gian, dùng để tung skill.
- Hai thanh độc lập nhau. Tốc độ hồi tăng được bằng thẻ và item.

### 5.6 Lính

- Dãy lính **hiện toàn bộ** lính chung đã mở cộng lính đặc thù ★ của anh hùng đang chơi. **Không chọn đội hình trước màn.** Nhiều lính thì vuốt ngang.
- Mỗi ô lính chỉ có **chân dung và giá**, không có chữ.
- Mỗi lính có **thời gian hồi** sau khi triệu (Claude đề xuất, mockup có trạng thái này).
- Lính tự đi về phía địch, gặp địch trong tầm thì đánh.
- **Lính chung mua bằng vàng để mở khóa** (người dùng). Dân binh có sẵn từ đầu để chơi được màn 1 (Claude quyết). **Lính ★ không mua**: sở hữu anh hùng là có luôn lính ★ của người đó (người dùng).
- **Mỗi lính có level, nâng bằng vàng**, mỗi level tăng chỉ số (người dùng). Áp cho cả lính chung lẫn lính ★. Level **1 tới 20** (người dùng). Nâng level **luôn thành công**, giá tăng dần (Claude đề xuất).
- **Sức mạnh lính đi theo giá năng lượng** (người dùng): lính càng tốn nhiều năng lượng thì chỉ số càng lớn. Lính ★ và lính chung dùng **cùng một thước đo** giá → chỉ số.
- **Lính ★ chỉ vượt lính chung khi đứng ở địa hình được buff** của anh hùng mình. Ở địa hình khác, lính ★ ngang lính chung cùng giá (người dùng).
- **Mỗi lính có phong cách riêng** (người dùng): vai trò (công/thủ/tầm xa/hỗ trợ), cách đánh và điểm yếu khác nhau. Không được là cùng một bộ chỉ số phóng to.
- **Khắc chế** giữa các loại (Claude đề xuất): giáo khắc kỵ, kỵ khắc cung, cung khắc bộ binh chậm. Quái địch dùng cùng bảng loại, để chọn lính theo đội hình địch là có ý nghĩa.

### 5.7 Máy (phe địch) và độ khó

- **Máy cũng có thanh năng lượng lính.** Máy tích năng lượng rồi **bốc ngẫu nhiên** quái trong bộ quái của chương để tung ra.
- **Độ khó** quyết định tốc độ hồi năng lượng của máy: **Dễ hồi chậm, Thường ở mức vừa, Khó hồi nhanh.**
- Mỗi round có một **lượng quân cần tung**. Máy tung đủ lượng đó thì round kết thúc và chuyển sang round sau (Claude đề xuất, gộp "round ngẫu nhiên" với "năng lượng máy" thành một cơ chế).
- Chọn độ khó **trước mỗi màn**. Khó cho nhiều vàng hơn (Claude đề xuất).
- Thanh năng lượng của máy **hiện trên HUD**, để người chơi đoán được lúc địch sắp tung quân.
- Cả 3 độ khó mở ngay từ đầu. Bản đồ chương ghi độ khó cao nhất đã thắng ở mỗi màn. Thắng ở độ khó nào cũng mở màn tiếp theo (Claude quyết).
- Chơi lại màn đã qua vẫn nhận đủ vàng. Thua nhận 25% vàng của màn (Claude quyết).

### 5.8 Quái mạnh dần

- Mỗi màn sau quái **máu trâu hơn, đánh đau hơn, nhanh hơn và to hơn**, kể cả kích thước nhìn thấy. Mỗi chương mạnh hơn chương trước.
- Mức tăng phải theo kịp sức mạnh thẻ người chơi có được tới màn đó, và "khó hơn một tí", không thành bức tường.
- Đề xuất ban đầu (Claude): máu và sát thương +8% mỗi màn. Tốc độ +2% mỗi màn, tối đa +20%. Kích thước +3% mỗi màn, tối đa +25%. Đây là số khởi điểm, sẽ chỉnh khi chơi thử.

### 5.9 Item trang bị

- Item là đồ **trang bị cho anh hùng**: tăng chỉ số hoặc cho hiệu ứng.
- Mua bằng vàng ở cửa hàng, gắn ở màn hình chuẩn bị.
- Số ô item mỗi anh hùng: **2** (để người làm quyết, có thể đổi).
- Item thuộc **kho chung**: mỗi bản sao là một món riêng, mỗi lúc chỉ một anh hùng đeo được món đó (Claude quyết).
- Skill chung và item **có cấp cường hóa +0…+10**, xem 5.11a.

### 5.10 Thẻ nâng cấp

- Mỗi màn có **nhiệm vụ nhỏ**, ví dụ "hạ 15 quân địch". Nhiệm vụ đang chạy hiện ở góc HUD.
- Hoàn thành nhiệm vụ thì hiện **3 thẻ, chọn 1**.
- Thẻ **giữ vĩnh viễn qua mọi màn.**
- Mỗi thẻ có **cấp**. Mỗi cấp tăng một lượng cố định, thẻ hiện rõ mức tăng mỗi cấp. Có **cấp tối đa**, đạt tối đa thì **mở thêm hiệu ứng đặc biệt**.
- Thẻ hiện: cấp hiện tại → cấp sau khi chọn, mức tăng mỗi cấp, và hiệu ứng khi đạt tối đa.
- Chơi lại màn cũ vẫn làm được nhiệm vụ nhỏ để "luyện thẻ". Trần sức mạnh là cấp tối đa (Claude đề xuất).
- **Mỗi màn có 1 nhiệm vụ, màn trùm có 2** (Claude quyết). Nhiệm vụ bốc từ một danh sách mẫu (hạ N địch, triệu N lính, dùng skill N lần, giữ nhà trên X% máu qua một round…).
- **Thẻ được lưu ngay khi chọn**, kể cả khi sau đó thua màn (Claude quyết, để thua không mất công).
- Thẻ chỉ được bốc từ những thứ người chơi đang có: không ra thẻ cho skill hay lính ★ của anh hùng chưa sở hữu. Thẻ đã đạt tối đa thì không ra nữa. Khi mọi thẻ đã tối đa, phần thưởng đổi thành vàng (Claude quyết), nhưng đây chỉ là đường lui hiếm khi xảy ra.
- **Kho thẻ lớn: khoảng 30 loại** (người dùng muốn nhiều thẻ hơn), để người chơi khó đạt tối đa hết.

### 5.11 Kinh tế

- **Chỉ có vàng kiếm trong game.** Qua màn nhận vàng, theo hệ số độ khó.
- Vàng dùng để: **mua anh hùng · nâng level anh hùng · mở khóa lính chung · nâng level lính · mua skill chung và item · trả phí cường hóa**.
- Skill và item **càng đắt càng mạnh**. Cửa hàng có thể bán sẵn món đã cường hóa (ví dụ +3), giá cao hơn tương ứng.
- **Trùm rơi đồ:** thắng màn trùm có thể rơi skill hoặc item, kèm cấp cường hóa ngẫu nhiên (ví dụ +0…+2). Cả hai đều là dữ liệu.
- Anh hùng có được theo hai cách: **tặng khi vào hoặc qua chương**, hoặc **mua bằng vàng**.

### 5.11a Cường hóa skill và item (người dùng chọn, kiểu đập thẻ FC Online)

- Mỗi skill chung và item có cấp **+0 tới +10**. Mỗi cấp tăng sức mạnh theo một tỉ lệ cố định của món đó.
- Mỗi lần cường hóa tốn vàng, và có **tỷ lệ thành công** giảm dần theo cấp.
- Đặt **tối đa 5 món không dùng** làm nguyên liệu để làm đầy **thanh tỷ lệ**. Nguyên liệu cấp cao hoặc đắt hơn làm đầy nhiều hơn. Nguyên liệu bị tiêu hủy dù thành công hay thất bại.
- **Thất bại: chỉ mất nguyên liệu và vàng, món đồ giữ nguyên cấp** (người dùng chọn).
- Tỷ lệ tối đa khi thanh đầy (Claude đề xuất, FC Online không công bố tỷ lệ chính thức nên đây là bảng riêng): +1 100% · +2 90% · +3 80% · +4 65% · +5 50% · +6 35% · +7 25% · +8 15% · +9 8% · +10 4%.
- Tỷ lệ lấy từ RNG có seed của core. Màn hình hiện rõ tỷ lệ thật trước khi bấm.
- Skill ★ riêng của anh hùng **không** cường hóa theo cách này: nó mạnh lên qua thẻ (Claude quyết).

### 5.12 Địa hình

- Mỗi màn có **một loại địa hình**. Cảnh nền và **mặt đất chỗ đứng** đổi theo địa hình (ví dụ đứng trên bè tre khi ở sông, trên đường đá khi ở núi).
- Anh hùng hợp địa hình, **và lính đặc thù của người đó**, được tăng sức mạnh. Anh hùng khác thì không.
- Màn hình chọn màn hiện rõ địa hình của màn, để người chơi chọn anh hùng hợp lý.
- Địa hình chương 1: làng quê, đồng bằng, rừng tre, núi.

### 5.13 Giao diện trận đánh (đã duyệt mockup v4)

- **Trên cùng:** tạm dừng · máu nhà mình · round hiện tại (ví dụ "Round 2/4") · máu nhà địch · năng lượng lính của máy. Ngay dưới là bản đồ thu nhỏ, kế đó là nhãn địa hình và buff.
- **Đáy:** **một thanh điều khiển duy nhất**, nền gỗ sơn viền vàng. Từ trái sang phải: ◀ ▶ · dãy lính (thanh năng lượng lính ở trên) · kỹ năng (thanh năng lượng kỹ năng ở trên). Mọi nút **thẳng một hàng**.
- **Kỹ năng nhỏ hơn ô lính.** Skill riêng ★ to hơn skill chung một chút.
- **Nhân vật đứng thấp**, ngay trên thanh điều khiển.
- Vùng bấm trên điện thoại ≥ 44×44 px (NFR-A11Y-03).

**Phím trên máy tính**

| Việc | Phím |
| --- | --- |
| Triệu lính | 1 2 3 4 5 6 7 8 9 0, theo thứ tự ô lính (từ ô 11 trở đi chỉ bấm chuột) |
| Skill chung | J K L |
| Skill riêng ★ | Space |
| Di chuyển | A / D và ← / → (Claude đề xuất) |
| Tạm dừng | Esc / P (Claude đề xuất) |

Trên máy tính mỗi nút có nhãn phím nhỏ ở góc. Trên thiết bị cảm ứng thì ẩn.

### 5.14 Phong cách hình ảnh (đã duyệt mockup)

> Mockup đã duyệt nằm **trên máy, không commit** (quy ước dự án: mockup không lưu trong repo): `.superpowers/brainstorm/1082-1797041113/content/` — `visual-style-v3.html` (phong cách) và `hud-v4.html` (HUD; `hud-v3.html` có bảng chọn thẻ). Trước khi làm UI, chạy skill `design-bootstrap` để sinh `docs/design-system/duck-paladin/MASTER.md` từ phong cách này. File đó mới là nguồn token chính thức.

- **Tranh Đông Hồ + đổ bóng mềm**: viền mực đậm; bảng màu đỏ son, vàng nghệ, chàm, lục; nền giấy dó; đổ bóng chuyển màu, bóng dưới chân, điểm sáng ở mắt.
- Thanh điều khiển và khung giao diện dùng chung chất liệu: gỗ sơn, viền vàng.
- Nhân vật **ghép từ bộ phận** (đầu, thân, tay, chân, vũ khí) và chuyển động bằng xương/tween: đứng, đi, đánh, trúng đòn, ngã.
- Lính hai phe phải phân biệt được ngay bằng bảng màu: ta chàm/đỏ, địch tím.

## 6. Nội dung chương 1 (đã duyệt ở mức số lượng; tên và chỉ số chờ người dùng review)

| Loại | Số lượng | Danh sách đề xuất (Claude) |
| --- | --- | --- |
| Màn | 10 | địa hình xen kẽ làng quê / đồng bằng / rừng tre / núi; màn 10 trùm |
| Anh hùng | 2 | **Thánh Gióng**: tặng khi vào chương, mạnh ở đồng bằng. **Sơn Tinh**: mua bằng vàng, mạnh ở núi |
| Lính chung | 6 | Dân binh (cận chiến rẻ) · Cung thủ (tầm xa) · Giáo binh (khắc kỵ) · Khiên mây (đỡ đòn) · Thầy lang (hồi máu) · Trống đồng (tăng sức mạnh xung quanh) |
| Lính ★ Gióng | 2 | Ngựa sắt (kỵ nhanh, phun lửa) · Đội tre làng (giáo tre đông, rẻ) |
| Lính ★ Sơn Tinh | 2 | Voi chín ngà (húc dồn) · Sơn binh (khổng lồ đá, đỡ đòn) |
| Quái giặc Ân | 6 + trùm | Lính giáo · Cung thủ · Khiên đồng · Chiến xa · Thầy phù thủy (tăng sức mạnh địch) · Thú chiến · **Trùm: Tướng giặc Ân** |
| Skill ★ | 2 | Gióng: **Nhổ tre** (quét rộng phía trước) · Sơn Tinh: **Dời non** (dựng vách đá chặn và đè địch) |
| Skill chung | 6 | Hồi máu · Mưa tên · Khiên · Cơm nắm (hồi năng lượng lính) · Sấm sét · Trống trận (lính chạy nhanh) |
| Item | 6 | tăng máu · tăng công · tăng hồi năng lượng kỹ năng · tăng hồi năng lượng lính · hồi sinh nhanh · tăng tầm đánh |
| Thẻ | ~30 | công/máu lính · công/máu anh hùng · máu nhà · hồi 2 loại năng lượng · vàng nhận được · thẻ riêng theo từng skill ★ và lính ★ |

Thánh Gióng là **truyền thuyết** nên rủi ro thấp khi public, lại tự do sáng tạo
quái. Trang phục của giặc Ân là hư cấu theo phong cách cổ, không gắn với dân tộc
hiện đại nào.

## 7. Các màn hình

Boot/tải · Menu chính · Bản đồ chương (10 nút màn, mỗi nút có biểu tượng địa
hình và đánh dấu đã qua) · Chuẩn bị (chọn anh hùng, lắp 3 skill, gắn item, chọn
độ khó) · Trận đánh · Chọn thẻ (phủ lên trận, game tạm dừng) · Tạm dừng · Kết quả
(thắng/thua, vàng, thẻ đã nhận) · Cửa hàng (anh hùng, lính, skill, item; hiện bằng hình
và giá) · Doanh trại (nâng level anh hùng và lính) · Lò rèn (cường hóa skill và item) · Cài đặt (âm lượng).

## 8. Kiến trúc kỹ thuật (Claude đề xuất, theo ADR-0001)

```
src/
  core/      luật chơi thuần TypeScript, KHÔNG import Phaser
             (mô phỏng bước cố định, RNG có seed, năng lượng, AI địch,
              sát thương, thẻ, độ khó, địa hình, kinh tế)
  content/   dữ liệu có kiểu: anh hùng, lính, quái, skill, item, thẻ,
             màn, địa hình, hệ số cân bằng
  art/       dựng hình vector → texture; rig bộ phận + bảng chuyển động
  scenes/    các scene Phaser: chỉ đọc trạng thái core và vẽ, gửi lệnh vào core
  ui/        HUD, thanh điều khiển, bản đồ thu nhỏ, bảng thẻ, cửa hàng
  save/      lưu localStorage, có số phiên bản schema và hàm chuyển đổi
  i18n/      vi.json
```

- **Core tách khỏi hiển thị.** Core chạy bước cố định (ví dụ 60 lần/giây) và nhận lệnh như "triệu lính X", "dùng skill Y", "di chuyển". Nhờ vậy test tự động được bằng Vitest, và có thể **chạy mô phỏng cân bằng không cần màn hình**: một con bot đơn giản chơi thử mọi màn để đo tỉ lệ thắng theo độ khó.
- **Nội dung là dữ liệu.** Thêm chương mới chủ yếu là thêm file trong `content/`.
- **Lớp hình thay được.** Mỗi đơn vị trỏ tới một "rig id". Giai đoạn 1 rig vẽ bằng vector, giai đoạn 2 thay bằng ảnh PNG từng bộ phận, cùng tên bộ phận và cùng điểm khớp.
- **Lưu trữ:** một bản lưu duy nhất gồm vàng, thẻ và cấp thẻ, anh hùng, skill, item đã sở hữu, màn đã qua, cài đặt. Có trường `version`.

## 9. Mục tiêu hiệu năng (Claude đề xuất, sẽ đưa vào nfr.md khi duyệt)

- Giữ 60 fps với khoảng 60 đơn vị trên sân trên một điện thoại Android tầm trung.
- Tải lần đầu dưới 5 MB, vào được menu dưới 3 giây trên mạng 4G.
- Hình sắc nét theo mật độ điểm ảnh của thiết bị, không bị mờ khi phóng.

## 10. Để người làm quyết

- Mọi con số cân bằng: giá, máu, sát thương, tốc độ hồi, hệ số độ khó, mức tăng mỗi màn, cấp tối đa của từng thẻ, vàng thưởng. Tất cả đặt trong `content/` để người dùng chỉnh sau khi chơi thử.
- Cách dựng chuyển động bộ phận: tween thủ công hay một rig nhỏ tự viết.
- Âm thanh: tạm dùng hiệu ứng CC0, nhạc nền để sau.
- Triển khai lên GitHub Pages hay Vercel.
- Chi tiết bố cục các màn hình ngoài trận đánh. Bám bảng màu và chất liệu ở 5.14, mockup từng màn hình sẽ được duyệt khi làm.
- Tên hiển thị cuối cùng của game. Tạm giữ tên repo `duck-paladin`.

## 11. Sau chương 1

- **Giai đoạn 2 về hình:** bộ hướng dẫn vẽ (bảng màu, tỉ lệ, danh sách bộ phận, câu lệnh mẫu cho AI) để thay hình vector.
- Tùy chỉnh phím.
- Xuất/nhập file lưu.
- Chương 2 trở đi, chương cuối ghép anh hùng nhiều thời.

# Báo cáo thực hiện S11 Bài 06 — Chỉ hủy được lịch chưa bắt đầu

## 1. Quy tắc nghiệp vụ (`docs/criteria.md`)

Chỉ cho phép hủy lịch **chưa bắt đầu**, so sánh theo **giờ địa phương của máy chạy máy chủ** (`new Date()`):

1. **Tiêu chí 1:** Hủy lịch trong tương lai thì được (`200`, đổi trạng thái thành `cancelled`).
2. **Tiêu chí 2:** Hủy lịch đã bắt đầu hoặc đã qua thì bị từ chối (`409`), lịch vẫn giữ trạng thái `"Đã đặt"` (`booked`).
3. **Tiêu chí 3:** `"Hủy các buổi còn lại"` (`scope: 'following'`) chỉ hủy những buổi chưa bắt đầu; các buổi đã bắt đầu hoặc đã qua trong chuỗi giữ nguyên `"Đã đặt"` (và nếu toàn bộ các buổi từ buổi được chọn trở đi đều đã bắt đầu/đã qua thì bị từ chối `409`).

---

## 2. Mốc Trước khi làm (Baseline)

- Commit gốc bản nhận được: `91d6038` (`Initial starter project (ex06/app)`).
- Chạy `npm test`: **8 tests, 8 pass, 0 fail** (xem `evidence/test-baseline.txt`).

---

## 3. Bước Đỏ (Red) — Viết test trước, chưa sửa mã nguồn

### 3.1. Tệp test mới

Viết tệp `tests/cancel-future-only.test.js` gồm 5 test bao phủ đủ 3 tiêu chí trong `docs/criteria.md` (sử dụng ngày địa phương tương đối theo đồng hồ máy chủ để không bị lỗi theo ngày chạy):

| # | Tiêu chí | Tên test | Kết quả ở bước Đỏ | Dòng lỗi chính / Giải thích |
|---|---|---|---|---|
| 1 | Tiêu chí 1 | `tiêu chí 1: hủy lịch trong tương lai thì được` | **PASS ngay** | **Giải thích vì sao qua ngay:** Mã nguồn cũ ở `PATCH /api/bookings/:id/cancel` không kiểm tra thời gian mà cho phép hủy **mọi** lịch đang ở trạng thái `booked` (cả quá khứ lẫn tương lai). Do đó lịch tương lai vốn đã trả `200` và đổi sang `cancelled`. Test này vẫn bắt buộc phải giữ lại để làm lưới bảo vệ hồi quy (đảm bảo sau khi thêm quy tắc từ chối ở bước Xanh không vô tình chặn nhầm lịch tương lai). |
| 2 | Tiêu chí 2 | `tiêu chí 2: hủy lịch đã qua (ngày hôm qua) bị từ chối 409, lịch vẫn Đã đặt` | **FAIL** | `AssertionError [ERR_ASSERTION]: Expected values to be strictly equal: 200 !== 409` (`tests/cancel-future-only.test.js:52`) — máy chủ vẫn cho hủy lịch ngày hôm qua thay vì trả `409`. |
| 3 | Tiêu chí 2 | `tiêu chí 2: hủy lịch đã bắt đầu trong hôm nay bị từ chối 409, lịch vẫn Đã đặt` | **FAIL** | `AssertionError [ERR_ASSERTION]: Expected values to be strictly equal: 200 !== 409` (`tests/cancel-future-only.test.js:71`) — lịch `00:00–23:59` hôm nay đã bắt đầu nhưng máy chủ vẫn cho hủy (`200`). |
| 4 | Tiêu chí 3 | `tiêu chí 3: hủy các buổi còn lại chỉ hủy những buổi chưa bắt đầu` | **FAIL** | `AssertionError [ERR_ASSERTION]: Expected values to be strictly deep-equal: actual [7, 8, 9, 10], expected [9, 10]` (`tests/cancel-future-only.test.js:96`) — câu lệnh SQL cũ hủy toàn bộ `date >= existing.date`, bao gồm cả buổi tuần trước (`id=7`) và buổi đã bắt đầu hôm nay (`id=8`). |
| 5 | Tiêu chí 3 | `tiêu chí 3: hủy các buổi còn lại khi tất cả buổi đều đã qua bị từ chối 409` | **FAIL** | `AssertionError [ERR_ASSERTION]: Expected values to be strictly equal: 200 !== 409` (`tests/cancel-future-only.test.js:123`) — chuỗi 2 buổi đều ở quá khứ vẫn trả `200` và bị hủy hết thay vì bị từ chối `409`. |

- Tổng kết `npm test` bước Đỏ: **13 tests, 9 pass, 4 fail** (8 test nền + 1 test tiêu chí 1 qua; 4 test tiêu chí 2 & 3 đỏ). Xem đầy đủ tại `evidence/test-red.txt`.

### 3.2. Kiểm tra `git status` và commit riêng tệp test

Trước khi commit, `git status` hiển thị tệp test mới ở mục chưa theo dõi (`Untracked files`):

```text
On branch master
Untracked files:
  (use "git add <file>..." to include in what will be committed)
	tests/cancel-future-only.test.js

nothing added to commit but untracked files present (use "git add" to track)
```

- Đã commit riêng tệp test tại commit **`92a11d1`** (`Red: add tests for cancelling only unstarted bookings`). Xem thêm `evidence/git-status-red.txt`.

---

## 4. Bước Xanh (Green) — Viết mã nguồn, không sửa tệp test

- Cập nhật `server/index.js`:
  - Lấy thêm `start_time AS startTime` khi truy vấn lịch cần hủy.
  - So sánh thời điểm bắt đầu cuộc họp (`new Date(year, month - 1, day, hour, minute, 0, 0)`) với thời điểm hiện tại của máy chủ (`new Date()`). Quy ước đã bắt đầu khi `startAt <= now`.
  - Với hủy đơn (`scope: 'single'`): nếu lịch đã bắt đầu/đã qua, trả `409` với `{error: 'Không thể hủy lịch đã bắt đầu hoặc đã qua'}` và không cập nhật CSDL.
  - Với hủy chuỗi (`scope: 'following'`): chỉ lọc và hủy các buổi `status = 'booked'` và chưa bắt đầu (`!hasStarted(row)`) trong giao dịch (`BEGIN`/`COMMIT`); nếu không còn buổi nào chưa bắt đầu để hủy thì trả `409` và giữ nguyên trạng thái `booked`.
- Kết quả `npm test`: **13 tests, 13 pass, 0 fail** (xem `evidence/test-green.txt`).
- Kết quả `git diff --stat`:
  ```text
   server/index.js | 44 ++++++++++++++++++++++++++++++++++----------
   1 file changed, 34 insertions(+), 10 deletions(-)
  ```
- Kết quả `git diff -- tests`: **trống** (tệp test hoàn toàn không bị chỉnh sửa). Xem `evidence/git-diff-stat-green.txt`.
- Commit bước Xanh: **`9f6e09e`** (`Green: reject cancelling started or past bookings`).

---

## 5. Kiểm tra thử làm hỏng (Mutation check)

Trước khi dọn mã, đã chủ động làm hỏng logic 2 lần (rồi khôi phục bằng `git checkout -- server/index.js`) để chứng minh bộ test thực sự bảo vệ quy tắc:

| Lần | Chỗ làm hỏng trong `server/index.js` | Kết quả `npm test` | Các test bắt được lỗi |
|---|---|---|---|
| 1 | Chỉ so sánh theo ngày (`< startOfToday`), bỏ qua giờ bắt đầu trong ngày hôm nay | **Đỏ (11 pass, 2 fail)** | `tiêu chí 2: hủy lịch đã bắt đầu trong hôm nay` (`200 !== 409`) và `tiêu chí 3: hủy các buổi còn lại chỉ hủy những buổi chưa bắt đầu` (`[8, 9, 10]` thay vì `[9, 10]`) |
| 2 | Bỏ lọc `!hasStarted(row)` trong nhánh `scope === 'following'` | **Đỏ (11 pass, 2 fail)** | Cả 2 test của tiêu chí 3 đều fail (`[7, 8, 9, 10]` thay vì `[9, 10]`, và `200 !== 409`) |

Xem chi tiết log chạy tại `evidence/test-mutation.txt`.

---

## 6. Bước Dọn (Refactor) — Làm sạch phần mã vừa thêm, không đổi hành vi

- Tách phần logic hủy vừa thêm trong `server/index.js` ra khỏi route handler thành các hàm nhỏ, rõ trách nhiệm và bỏ trùng lặp thông báo lỗi / câu lệnh SQL:
  - `CANCEL_STARTED_ERROR`: hằng thông báo lỗi dùng chung.
  - `parseBookingStart(date, startTime)` & `hasBookingStarted(booking, now = new Date())`: tính thời điểm bắt đầu theo giờ địa phương máy chủ và kiểm tra đã bắt đầu chưa.
  - `markBookingsCancelled(ids)`: cập nhật trạng thái `cancelled` trong transaction dùng chung cho cả hủy đơn và hủy chuỗi.
  - `cancelBooking(existing, scope, now = new Date())`: xử lý nghiệp vụ hủy gọn gàng, tách biệt khỏi lớp HTTP.
- Không thay đổi hành vi, không sửa tệp test (`git diff -- tests` trống).
- Chạy lại `npm test`: **13 tests, 13 pass, 0 fail** (xem `evidence/test-refactor.txt` và `evidence/git-diff-stat-refactor.txt`).
- Commit bước Dọn: **`14ef443`** (`Refactor: extract cancel start-time and cancellation helpers`).

---

## 7. Kiểm tra thực tế trên web & ảnh chụp màn hình

Ngày thực hiện kiểm tra trên máy chủ: **28/12/2026** (`2026-12-28`).
Đã chạy `npm run server` (cổng `5191`) và `npm run dev` (cổng `5190`), mở web tại `http://localhost:5190`:

| Bước | Thao tác trên web | Phản hồi API | Trạng thái trên giao diện | Minh chứng ảnh |
|---|---|---|---|---|
| 1 | Đặt lịch ngày hôm qua (`Họp tổng kết hôm qua`, Phòng Sen, `27/12/2026 · 09:00–10:00`) và lịch ngày mai (`Họp kế hoạch ngày mai`, Phòng Trúc, `29/12/2026 · 09:00–10:00`), mở tab `Lịch của tôi` | `POST /api/bookings` -> `201` (cả 2 lịch) | Cả 2 thẻ đều hiển thị nhãn `Đã đặt` và có nút `Hủy lịch` | `evidence/web-01-two-bookings.png` |
| 2 | Bấm `Hủy lịch` -> `Xác nhận hủy` ở lịch ngày hôm qua (`27/12/2026`) | `PATCH /api/bookings/4/cancel` -> **`409 Conflict`** (`{"error":"Không thể hủy lịch đã bắt đầu hoặc đã qua"}`) | Hiện thông báo lỗi đỏ `"Không thể hủy lịch đã bắt đầu hoặc đã qua"`, hộp thoại tự đóng, thẻ lịch ngày hôm qua **vẫn giữ trạng thái `Đã đặt`** | `evidence/web-02-cancel-yesterday-rejected.png` |
| 3 | Bấm `Hủy lịch` -> `Xác nhận hủy` ở lịch ngày mai (`29/12/2026`) | `PATCH /api/bookings/5/cancel` -> **`200 OK`** (`{"ok":true,"id":5,"status":"cancelled","cancelledIds":[5]}`) | Thẻ lịch ngày mai chuyển sang **`Đã hủy`** (mất nút `Hủy lịch`), lịch ngày hôm qua vẫn giữ `Đã đặt` | `evidence/web-03-cancel-tomorrow-success.png` |

**Lưu ý phát hiện thực tế khi kiểm tra web:** Ở lần bấm hủy lịch ngày hôm qua đầu tiên, phát hiện `src/MyBookingsView.jsx` không đóng hộp thoại xác nhận khi API trả lỗi `409` khiến thông báo lỗi bị che mờ phía sau lớp phủ tối (`evidence/web-02a-modal-open-before-ux-fix.png`). Đã sửa 1 dòng đưa `setConfirmTarget(null)` vào `finally` tại commit **`88e0d29`**, chạy lại `npm test` (`13/13` pass) và chụp lại ảnh sạch (`evidence/web-02-cancel-yesterday-rejected.png`).

### Ảnh chụp màn hình minh chứng

1. **Sau khi đặt lịch ngày hôm qua (`27/12/2026`) và lịch ngày mai (`29/12/2026`):**

![Hai lịch Đã đặt trên Lịch của tôi](evidence/web-01-two-bookings.png)

2. **Bấm hủy lịch ngày hôm qua (`27/12/2026`) — bị từ chối `409`, lịch vẫn `Đã đặt`:**

![Hủy lịch ngày hôm qua bị từ chối 409](evidence/web-02-cancel-yesterday-rejected.png)

3. **Bấm hủy lịch ngày mai (`29/12/2026`) — hủy thành công `200`, chuyển sang `Đã hủy` (lịch hôm qua vẫn `Đã đặt`):**

![Hủy lịch ngày mai thành công](evidence/web-03-cancel-tomorrow-success.png)

---

## 8. Tổng hợp lịch sử Git và đối chiếu tệp test

- `91d6038` — Initial starter project (`ex06/app`)
- `92a11d1` — Red: add tests for cancelling only unstarted bookings (chỉ thêm `tests/cancel-future-only.test.js`)
- `9f6e09e` — Green: reject cancelling started or past bookings (chỉ sửa `server/index.js`)
- `14ef443` — Refactor: extract cancel start-time and cancellation helpers (chỉ sửa `server/index.js`)
- `88e0d29` — Fix: close cancel confirmation dialog when server rejects with 409 (chỉ sửa `src/MyBookingsView.jsx`)
- Kiểm chứng `git diff 92a11d1..HEAD -- tests`: **không có bất kỳ thay đổi nào trên thư mục `tests/` sau bước Đỏ**.

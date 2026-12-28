# Nhật ký giao việc

## 1. Lời giao đã dùng

| Lần | Lời giao (chép nguyên văn) | Agent trả về gì | Bạn kiểm thế nào và quyết gì |
|---|---|---|---|
| 1 | "Đỏ: giao viết test cho ba tiêu chí trong docs/criteria.md (so theo giờ của máy chạy máy chủ) rồi dừng, chưa sửa code. Đọc dòng lỗi từng test. Test nào qua ngay thì giải thích vì sao." | Tạo mới tệp `tests/cancel-future-only.test.js` gồm 5 test phủ 3 tiêu chí; không sửa tệp mã nguồn nào; báo kết quả 9 pass / 4 fail và giải thích test tiêu chí 1 qua ngay vì mã cũ cho phép hủy mọi lịch `booked`. | Kiểm tra `git status` thấy duy nhất `tests/cancel-future-only.test.js` ở `Untracked files`, tự chạy `npm test` đối chiếu đúng 4 dòng lỗi `200 !== 409` và `[7, 8, 9, 10] !== [9, 10]`. Chốt commit riêng tệp test (`92a11d1`). |
| 2 | "Xanh: giao viết code để thỏa ba tiêu chí, không sửa tệp test. Tự chạy npm test, xem git diff --stat rồi commit." | Cập nhật nhánh `PATCH /api/bookings/:id/cancel` trong `server/index.js` kiểm tra thời điểm bắt đầu theo giờ địa phương máy chủ (`new Date()`) cho cả hủy đơn và hủy các buổi còn lại. | Tự chạy `npm test` thấy 13/13 pass; kiểm tra `git diff --stat` chỉ đổi 1 tệp `server/index.js` (+34/-10) và `git diff -- tests` trống hoàn toàn. Chốt commit bước Xanh (`9f6e09e`). |
| 3 | "Thử làm hỏng logic so giờ bắt đầu trong hôm nay và bỏ lọc ở nhánh hủy các buổi còn lại để kiểm chứng bộ test có bắt lỗi thật không." | Chạy 2 lần mutation test: (1) chỉ so theo ngày bỏ qua giờ bắt đầu hôm nay; (2) bỏ lọc `!hasStarted` trong `scope: 'following'`. Cả 2 lần đều làm test đỏ đúng 2 ca liên quan, sau đó hoàn nguyên bằng `git checkout -- server/index.js`. | Đọc log lỗi mutation trong `evidence/test-mutation.txt` xác nhận bộ test không bị "xanh giả", sau đó cho phép chuyển sang bước Dọn. |
| 4 | "Dọn: giao dọn phần vừa thêm trong server/index.js cho gọn và dễ đọc, không đổi hành vi, không sửa test; chạy lại npm test và commit." | Tách `CANCEL_STARTED_ERROR`, `parseBookingStart`, `hasBookingStarted`, `markBookingsCancelled` và `cancelBooking` trong `server/index.js`, rút gọn phần route handler và bỏ trùng lặp SQL/chuỗi lỗi. | Chạy lại `npm test` (13/13 pass), kiểm tra `git diff --stat` chỉ đổi `server/index.js` và `git diff -- tests` trống. Chốt commit bước Dọn (`14ef443`). |
| 5 | "Đặt một lịch ngày hôm qua và một lịch ngày mai, bấm hủy cả hai trên web, chụp màn hình. Nếu thấy lỗi hiển thị khi hủy bị từ chối thì sửa gọn và kiểm lại." | Khởi chạy app tại `http://localhost:5190`, đặt lịch ngày `27/12/2026` và `29/12/2026`. Khi bấm hủy lịch hôm qua, phát hiện modal xác nhận bị giữ mở che mờ thông báo lỗi 409 nên sửa 1 dòng trong `src/MyBookingsView.jsx` (`88e0d29`), chạy lại test và chụp đủ bộ ảnh màn hình. | Kiểm tra trực tiếp các ảnh chụp trong `evidence/`: lịch hôm qua báo lỗi đỏ rõ ràng và vẫn `Đã đặt`, lịch ngày mai đổi sang `Đã hủy`, `npm test` vẫn 13/13 pass. Chấp nhận và tổng hợp tài liệu nộp bài. |

## 2. Kết quả test

| Mốc | Lệnh | Dòng tổng kết (tests, pass, fail) | Dòng lỗi chính | Commit |
|---|---|---|---|---|
| Trước khi làm | `npm test` | `tests 8, pass 8, fail 0` | Không có | `91d6038` |
| Đỏ | `npm test` | `tests 13, pass 9, fail 4` | `200 !== 409` (3 test: lịch hôm qua, lịch đã bắt đầu hôm nay, chuỗi toàn buổi đã qua); `actual: [7, 8, 9, 10], expected: [9, 10]` (hủy các buổi còn lại hủy nhầm cả buổi đã qua & đã bắt đầu hôm nay) | `92a11d1` |
| Xanh | `npm test` | `tests 13, pass 13, fail 0` | Không có | `9f6e09e` |
| Dọn (Refactor) | `npm test` | `tests 13, pass 13, fail 0` | Không có | `14ef443` |
| Sau sửa UX modal 409 | `npm test` | `tests 13, pass 13, fail 0` | Không có | `88e0d29` |

## 3. Thử làm hỏng

| Làm hỏng chỗ nào | Test đỏ hay xanh | Mình làm gì tiếp |
|---|---|---|
| Trong `server/index.js`, đổi điều kiện `hasStarted` sang chỉ so `< startOfToday` (chỉ so theo ngày, bỏ qua giờ bắt đầu trong ngày hôm nay) | **Đỏ** (`tests 13, pass 11, fail 2`: fail test lịch đang diễn ra hôm nay và test hủy các buổi còn lại có buổi đã bắt đầu hôm nay) | Xác nhận bộ test bắt đúng lỗi so thiếu giờ/phút trong cùng ngày; khôi phục lại bằng `git checkout -- server/index.js`. |
| Trong `server/index.js`, bỏ bước lọc `.filter((row) => !hasStarted(row))` ở nhánh `scope === 'following'` | **Đỏ** (`tests 13, pass 11, fail 2`: fail cả 2 test của tiêu chí 3) | Xác nhận bộ test canh chặt quy tắc "Hủy các buổi còn lại" chỉ hủy buổi chưa bắt đầu; khôi phục lại bằng `git checkout -- server/index.js`. |

## 4. Một chỗ agent làm lệch hoặc làm thiếu

- **Lệch gì:** Sau bước Xanh và Dọn, phần backend đã trả đúng `409 Conflict` kèm thông báo `"Không thể hủy lịch đã bắt đầu hoặc đã qua"`, nhưng giao diện `src/MyBookingsView.jsx` không đóng hộp thoại xác nhận hủy (`setConfirmTarget(null)` chỉ nằm ở nhánh thành công). Khi người dùng bấm `Xác nhận hủy` với lịch ngày hôm qua, hộp thoại xác nhận vẫn mở giữa màn hình và che mờ dòng báo lỗi đỏ phía sau lớp phủ tối.
- **Phát hiện bằng cách nào:** Khi tự chạy ứng dụng web ở `http://localhost:5190`, đặt lịch ngày hôm qua (`27/12/2026`), bấm `Hủy lịch` -> `Xác nhận hủy` và kiểm tra trực tiếp ảnh chụp màn hình (`evidence/web-02a-modal-open-before-ux-fix.png`).
- **Đã xử lý và kiểm lại ra sao:** Chuyển `setConfirmTarget(null)` vào khối `finally` trong `handleConfirmCancel` của `src/MyBookingsView.jsx` (commit `88e0d29`), chạy lại `npm test` (`13/13` pass, không đổi tệp test), tải lại trang web và bấm hủy lại lịch ngày hôm qua: hộp thoại tự đóng gọn, thông báo lỗi đỏ hiển thị rõ ngay dưới tiêu đề `Lịch của tôi` và thẻ lịch vẫn giữ `Đã đặt` (`evidence/web-02-cancel-yesterday-rejected.png`).

## 5. Giải thích bằng lời của mình

- **Test nào canh quy tắc, nó gửi gì và mong gì?**
  - Toàn bộ 5 test trong `tests/cancel-future-only.test.js` dùng máy chủ test độc lập và ngày địa phương tương đối theo đồng hồ máy chủ:
    1. *Tiêu chí 1 (lịch tương lai):* Đặt lịch ngày mai (`tomorrow`, `09:00–10:00`), gửi `PATCH /api/bookings/:id/cancel` với `{scope: 'single'}`, mong nhận `200`, `cancelledIds` chứa đúng `id` đó và bản ghi trong CSDL chuyển sang `cancelled`.
    2. *Tiêu chí 2a (lịch đã qua):* Đặt lịch ngày hôm qua (`yesterday`, `09:00–10:00`), gửi `PATCH .../cancel` với `{scope: 'single'}`, mong nhận `409` và trạng thái trong CSDL vẫn là `booked`.
    3. *Tiêu chí 2b (lịch đã bắt đầu hôm nay):* Đặt lịch hôm nay khung `00:00–23:59` (chắc chắn đã bắt đầu tại mọi thời điểm trong ngày), gửi `PATCH .../cancel` với `{scope: 'single'}`, mong nhận `409` và trạng thái vẫn là `booked`.
    4. *Tiêu chí 3a ("Hủy các buổi còn lại" trên chuỗi có cả buổi cũ và buổi mới):* Tạo chuỗi lặp 4 tuần bắt đầu từ `7` ngày trước với giờ `00:00–01:00` (gồm 1 buổi tuần trước đã qua, 1 buổi hôm nay đã bắt đầu, 2 buổi tuần sau & tuần kế tiếp ở tương lai), gửi `PATCH .../cancel` trên buổi đầu tiên với `{scope: 'following'}`, mong nhận `200`, `cancelledIds` chỉ gồm đúng 2 buổi tương lai, 2 buổi cũ giữ `booked` còn 2 buổi tương lai chuyển `cancelled`.
    5. *Tiêu chí 3b ("Hủy các buổi còn lại" khi toàn bộ đã qua):* Tạo chuỗi lặp 2 tuần bắt đầu từ `14` ngày trước (`07:00–08:00`), gửi `PATCH .../cancel` với `{scope: 'following'}`, mong nhận `409` và cả 2 buổi vẫn giữ `booked`.
- **Bộ test còn chưa canh điều gì?**
  - Chưa test chính xác mốc biên từng giây/phút khi giờ bắt đầu trùng đúng thời điểm hiện tại `now` hoặc cách `now` đúng 1 phút (do không giả lập đồng hồ máy chủ qua biến môi trường/clock injection mà dùng đồng hồ thật `new Date()`).
  - Chưa có test tự động cho giao diện web (E2E) kiểm tra hiển thị nút `Hủy lịch`, thông báo lỗi đỏ và đóng mở hộp thoại xác nhận (phần này hiện kiểm thủ công trên trình duyệt và lưu ảnh minh chứng).
  - Chưa test tình huống người dùng ở múi giờ khác với múi giờ máy chủ (theo đặc tả, quy tắc hiện cố định so theo giờ máy chạy máy chủ) hoặc trường hợp chuỗi lặp có sẵn một số buổi tương lai đã bị hủy lẻ trước đó.

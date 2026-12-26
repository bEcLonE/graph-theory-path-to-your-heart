# Kết quả kiểm thử

Chạy Node.js 24 bằng `node Source/tests/test.js`.

```text
ĐẠT: các kiểm thử nhỏ (ma trận, hai hãng, cạnh có hướng, đường trung chuyển, đỉnh cô lập, giá 0, cạnh không hoạt động, ảnh chụp bước).
ĐẠT: 289 cặp của 17 thành phố, tổng giá và truy vết khớp.
SGN → NRT | 2590000 VND
SGN → PVG → CDG | 10145000 VND
SGN → KUL → BKK | 1463000 VND
```

Kiểm tra thêm: cú pháp JS Source và Release, ID HTML không trùng, hình ảnh và dữ liệu đã nhúng trong Release. Kiểm tra chức năng tìm kiếm, mô phỏng và các nút bằng môi trường mô phỏng DOM JavaScript. Chưa kiểm tra trực quan trên trình duyệt thực do môi trường không kết nối được máy chủ cục bộ.

## Bản Sakura Origami

- Kiểm thử JavaScript đối chiếu đúng 289 cặp thành phố.
- Trình duyệt cho tuyến SGN → PVG → CDG với giá 10.145.000 ₫, hai chặng và hai ô được tô trong ma trận.
- Kiểm tra kéo đến 100%, phát lại, tạm dừng và xem chi tiết chặng ở chiều rộng 390 px.

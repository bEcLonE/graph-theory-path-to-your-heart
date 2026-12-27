# Báo cáo kiểm thử

## Kết quả tự động

Chạy `node Source/tests/test.js` bằng Node.js 24.22.3 trên Windows. 23/23 ca đạt. TC22 dùng kho giả lập trong lần chạy Node và LocalStorage thật trong trang kiểm thử trình duyệt.

| Ca | Đầu vào | Mong đợi | Thực tế | Kết quả |
|---|---|---|---|---|
| TC01 | S→T với cạnh thẳng giá 3 | 3; S,T | 3; S,T | ĐẠT |
| TC02 | S→T cạnh thẳng giá 9 | 6 < 9 | 6 < 9 | ĐẠT |
| TC03 | S→T qua A,B | S,A,B,T | S,A,B,T | ĐẠT |
| TC04 | I→T | null | null | ĐẠT |
| TC05 | S→S | 0; S | 0; S | ĐẠT |
| TC06 | Hai cạnh S→A | 2 | 2 | ĐẠT |
| TC07 | S→T dùng cả X,Y | Y,Y,X | Y,Y,X | ĐẠT |
| TC08 | Tăng giá cạnh B→T lên 10 | 9 | 9 | ĐẠT |
| TC09 | Tắt cạnh S→A của Y | 8 | 8 | ĐẠT |
| TC10 | Chỉ chọn X | 9; X | 9; X | ĐẠT |
| TC11 | Giá -1 | true | true | ĐẠT |
| TC12 | Chu trình S→A→B→S | 6 | 6 | ĐẠT |
| TC13 | Cạnh thẳng đồng giá 6 | 6 | 6 | ĐẠT |
| TC14 | Đích Z không tồn tại | true | true | ĐẠT |
| TC15 | T→S có giá khác S→T | 12 | 12 | ĐẠT |
| TC16 | S→I với I cô lập | Infinity | Infinity | ĐẠT |
| TC17 | Giá S→A bằng 0 | 4 | 4 | ĐẠT |
| TC18 | Đếm hai cạnh song song S→A | 2 | 2 | ĐẠT |
| TC19 | CSV sai dấu ngoặc; CSV UTF-8 có dấu phẩy và nháy | true; Tên, "hãng" | true; Tên, "hãng" | ĐẠT |
| TC20 | Đọc ảnh chụp bước 0, 1 rồi 0 | Infinity,2,Infinity | Infinity,2,Infinity | ĐẠT |
| TC21 | Xóa phiên đang phát khi dữ liệu thay đổi | true; 0; true | true; 0; true | ĐẠT |
| TC22 | Lưu rồi đọc lại kho dữ liệu | 8 | 8 | ĐẠT |
| TC23 | Chạy thuật toán không có Leaflet | 6 | 6 | ĐẠT |

## Kiểm tra trên trình duyệt ở phiên bản dữ liệu giả lập

- Trang chủ hiển thị 5 thành phố, 2 hãng, 10 chuyến.
- SGN đến HND chọn SGN → BKK → ICN → HND, tổng 5.400.000 ₫, thấp hơn bay thẳng 2.600.000 ₫ (32,5%). Bản đồ tải ô nền và hiển thị các tuyến.
- Mô phỏng từ kết quả tìm kiếm tiến tới bước 1, lùi về bước 0 và kết thúc ở hành trình 5.400.000 ₫.
- Thực nghiệm cho thấy Airline A có phương án 6.500.000 ₫, Airline B không có đường đi, kết hợp hai hãng có phương án 5.400.000 ₫. Khi tạm ngừng F006 trong bản sao, phương án chuyển sang SGN → SIN → HND với 5.800.000 ₫.
- Sửa F006 thành 2.200.001 ₫ qua form làm mất phiên mô phỏng trước đó. Tải lại giữ giá vừa sửa. Sau kiểm tra, giá được trả về 2.200.000 ₫.
- Nhật ký trình duyệt không ghi lỗi JavaScript trong các thao tác trên. Ca TC23 kiểm tra thuật toán độc lập không có Leaflet. Việc chặn CDN trực tiếp và kiểm tra trình bày trên thiết bị di động chưa được thực hiện.

## Hiệu năng

Mỗi dòng là một lần đo bằng `performance.now()` trên dữ liệu sinh riêng trong bộ kiểm thử. Cột ghi trạng thái cộng thời gian tạo bản sao và đối tượng nhật ký trong một lần chạy có ghi. Dao động do đồng hồ, JIT và thu gom bộ nhớ có thể lớn ở các phép đo ngắn. Không tính thời gian dựng giao diện.

| V/E | Xây đồ thị (ms) | Dijkstra tắt ghi (ms) | Ghi trạng thái (ms) |
|---|---:|---:|---:|
| 20/100 | 0.057 | 0.116 | 0.492 |
| 50/500 | 0.156 | 0.336 | 19.948 |
| 100/1500 | 0.379 | 1.377 | 12.338 |
| 200/3000 | 0.846 | 3.865 | 44.773 |
| 500/10000 | 1.682 | 15.278 | 369.684 |


## Kiểm thử giao diện tìm vé và địa cầu ở phiên bản dữ liệu giả lập

- Bộ kiểm thử tự động vẫn đạt 23/23 sau khi thay giao diện.
- Mở website với bộ mặc định mới. SGN → SIN → DXB → LHR có tổng giá 16.000.000 ₫, so với vé thẳng 23.900.000 ₫. Giao diện hiển thị 33,1% tiết kiệm cùng ba chặng.
- Địa cầu hiển thị tuyến màu xanh, nhận thao tác phím mũi tên và chuyển được giữa địa cầu và bản đồ 2D.
- Đổi điểm đến sang HND và tìm lại. Giá quay về 5.400.000 ₫. Nút mô phỏng mở đúng bước 0 của kết quả.
- Quan sát bố cục một cột trong trình duyệt hẹp. Nhật ký không ghi lỗi JavaScript trong các thao tác kiểm tra.


## Ma trận Excel và mô phỏng ở phiên bản trước

- Đọc 17 thành phố và 280 giá theo chiều hàng đến cột, gồm 211 giá Vietnam Airlines và 69 giá VietJet Air.
- Kết quả SGN → PVG → LHR trên trình duyệt là 10.507.000 ₫ so với giá một chặng 17.833.000 ₫.
- Nút Tiến đổi từ bước 0 sang bước 1, thanh trượt đi đến bước 16, bảng chi tiết hiển thị đủ 17 thành phố. Đổi đích làm vô hiệu thanh trượt cho đến khi tìm lại.


## Giao diện SkyRoute theo bản mô tả Word

- Màn hình ban đầu hiện hai thành phố mặc định, đồ thị và lời nhắc tìm kiếm.
- SGN → NRT trả 2.590.000 ₫ với một chặng. SGN → PVG → LHR trả 10.507.000 ₫ với hai chặng màu xanh trên đồ thị.
- Nút hoán đổi đổi đúng chiều chọn. Bỏ trống điểm đi hoặc chọn hai điểm trùng nhau đều hiện thông báo tương ứng.
- Chọn cạnh SGN ↔ NRT bằng bàn phím hiển thị bốn mức giá theo chiều và hãng. Trường hợp không có đường đi được kiểm tra ở cấp thuật toán qua TC04 và TC16.

## Bản Sakura Origami

- Kiểm thử JavaScript đối chiếu đúng 289 cặp thành phố.
- Trình duyệt cho tuyến SGN → PVG → CDG với giá 10.145.000 ₫, hai chặng và hai ô được tô trong ma trận.
- Kiểm tra kéo đến 100%, phát lại, tạm dừng và xem chi tiết chặng ở chiều rộng 390 px.

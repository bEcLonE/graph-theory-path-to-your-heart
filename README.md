# FlightPath – Dijkstra Visualizer

Đồ án môn Lý thuyết đồ thị và Ứng dụng mô phỏng cách tìm hành trình một chiều có tổng giá vé thấp nhất giữa các thành phố. Website dùng HTML5, CSS3, JavaScript thuần, JSON, LocalStorage, SVG và Leaflet 1.9.4.

## Chạy website

Từ thư mục gốc, chạy:

```powershell
python -m http.server 8000 --directory Source
```

Mở [FlightPath](http://localhost:8000/) hoặc mở `Source/index.html` bằng **Open with Live Server** trong VS Code. Cần máy chủ HTTP tĩnh để trình duyệt cho phép tải module JavaScript và đọc các tệp JSON qua `fetch`. Leaflet và bản đồ nền OpenStreetMap cần mạng. Khi chúng gặp lỗi, phần tìm kiếm, mô phỏng và dữ liệu vẫn hoạt động. [Hướng dẫn Leaflet](https://leafletjs.com/examples/quick-start/)

## Cấu trúc

```text
.
├── Document/README.md
├── Source/
│   ├── index.html
│   ├── css/style.css
│   ├── js/{data,graph,dijkstra,map,simulation,app}.js
│   ├── data/{cities,airlines,flights}.json
│   ├── templates/{cities,airlines,flights}_template.csv
│   └── tests/{test.html,test.js}
├── Release/FlightPath.zip
├── README.md
├── CODE_EXPLANATION.md
├── TEST_REPORT.md
└── .gitignore
```

## Nhập dữ liệu hai hãng

1. Trong **Quản lý dữ liệu**, chọn tab **Thành phố**. Tải mẫu CSV, bổ sung các thành phố và sân bay đại diện với ID duy nhất, mã IATA và tọa độ. Tọa độ trong bộ mẫu chỉ dùng minh họa. Xác minh trước khi đưa vào dữ liệu chính thức.
2. Trong tab **Hãng hàng không**, thêm mỗi hãng thực tế bằng form hoặc mẫu CSV. Đặt ID ổn định và màu dạng `#RRGGBB`. Có thể sửa tên hai hãng mẫu nếu đồng thời thay bộ chuyến bay mẫu bằng dữ liệu thật. Xuất JSON trước nếu cần giữ bản sao.
3. Trong tab **Chuyến bay**, nhập giá nguyên VND, ID chuyến độc nhất, mã thành phố và hãng đã tồn tại, cùng nguồn và thời điểm thu thập. Ghi mỗi chiều thành một dòng riêng. Giữ các chuyến song song trong các bản ghi có ID khác nhau. Chọn **Thay thế danh sách** khi muốn bỏ các chuyến giả lập hoặc **Thêm bản ghi** khi muốn nối thêm.
4. Xuất từ Excel dưới dạng CSV UTF-8 có dấu phân cách là dấu phẩy. Giữ tên cột của mẫu. Trạng thái nhập là `true` hoặc `false`. Kiểm tra số dòng hợp lệ và nguyên nhân lỗi. Nếu có dòng lỗi hoặc việc thay thế làm mất tham chiếu, hệ thống giữ dữ liệu cũ.
5. Dùng các tab để tìm, lọc, sửa, xóa hoặc tạm ngừng bản ghi. Dữ liệu lưu theo trình duyệt và địa chỉ website. Dùng **Xuất JSON** cho từng tab để chuyển sang trình duyệt khác. **Khôi phục mặc định** đưa cả ba danh sách về bộ giả lập sau khi xác nhận.

## Tìm kiếm, mô phỏng và thực nghiệm

- Chọn thành phố đi, đến và các hãng, rồi bấm **Tìm hành trình rẻ nhất**. Kết quả có từng chặng và mức tiết kiệm so với bay thẳng nếu có. Trên bản đồ, bấm điểm hoặc đường nối để xem thông tin.
- Mở **Xem mô phỏng kết quả này** để xem bước khởi tạo, tiến hoặc lùi từng bước, phát tự động hoặc đến bước cuối. Bảng hiển thị chi phí tạm thời, đỉnh trước và trạng thái chốt. Nhật ký giải thích từng cạnh vừa xét.
- Mở **Thực nghiệm** để so sánh từng hãng với phương án kết hợp. Chọn một chuyến bay, nhập giá mới hoặc tạm ngừng, rồi chạy để so sánh trước và sau. Nút khôi phục đặt lại kịch bản. Các thay đổi thực nghiệm chỉ tác động bản sao.

## Kiểm thử và phát hành

Mở [trang kiểm thử](http://localhost:8000/tests/test.html) hoặc chạy `node Source/tests/test.js` trên Node.js 24. Node chỉ dùng để kiểm thử. Kết quả kiểm thử và thời gian đo có trong [TEST_REPORT.md](TEST_REPORT.md).

Để đưa lên GitHub Pages, dùng GitHub Actions đóng gói riêng thư mục `Source` làm thư mục xuất bản. Đặt `index.html` tại gốc gói Pages và chọn GitHub Actions trong thiết lập Pages. Các đường dẫn tài nguyên là đường dẫn tương đối. Khi chuẩn bị bản nộp, chạy lại bộ kiểm thử và nén Source cùng tài liệu vào Release, bỏ Git và dữ liệu cục bộ của trình duyệt.

## Giới hạn

Bộ mặc định gồm năm thành phố và mười chuyến với giá giả lập. Mô hình dùng một sân bay đại diện mỗi thành phố và xét tổng giá vé một chiều trong dữ liệu hiện tại. Thời gian nối chuyến, visa, hành lý và điều kiện đặt vé nằm ngoài mô hình. Các đường nối trên bản đồ chỉ minh họa. Với đồ thị lớn, hình SVG giới hạn số đỉnh hiển thị để dễ đọc, còn bảng và thuật toán vẫn dùng toàn bộ đồ thị.

# PathToYourHeart

Server C++ tìm đường bay rẻ nhất bằng Dijkstra trên ma trận kề, quản lý kho dữ liệu và kiểm tra dữ liệu nhập. Giao diện dùng HTML, CSS và JavaScript để gọi API, vẽ mô phỏng và đọc tệp Excel bằng SheetJS.

## Chạy server local trên Windows

**Chạy trực tiếp từ repo:** Mở [Release/PathToYourHeart.exe](Release/PathToYourHeart.exe). Giữ thư mục Release và Source cùng cấp để server tìm được giao diện và dữ liệu.

**Từ bản ZIP:** Giải nén [PathToYourHeart.zip](Release/PathToYourHeart.zip) vào một thư mục có quyền ghi rồi chạy `PathToYourHeart.exe`. Giữ cửa sổ server mở khi dùng website.

**Từ mã nguồn:** Cài MinGW-w64 có `g++` hỗ trợ C++17. Mở PowerShell tại thư mục gốc và chạy:

```powershell
g++ -std=c++17 -O2 -static -o Source/PathToYourHeart.exe Source/cpp/server.cpp -lws2_32 -lshell32
.\Source\PathToYourHeart.exe
```

Server tự mở trình duyệt. Nếu cần mở thủ công, dùng địa chỉ in trong terminal. Cổng mặc định là [127.0.0.1:8080](http://127.0.0.1:8080). Nếu cổng đang bận, server thử cổng tiếp theo. Nhấn Ctrl+C để dừng.

Kho đã chỉnh sửa được lưu trong `data/warehouse.json` cạnh tệp `index.html` mà server phục vụ.

## Cấu trúc thư mục

- [Document](Document/) ghi danh sách tài liệu cần bổ sung.
- [Source](Source/) chứa server C++, giao diện, dữ liệu mẫu và kiểm thử.
- [Release](Release/) chứa bản chạy Windows và các tài nguyên website cần thiết.

## Quản lý kho dữ liệu

Mở **Kho dữ liệu**, chọn hoặc kéo thả tệp Excel, xem số thành phố mới, hãng mới và chặng thay đổi rồi bấm **Xác nhận nhập**.

- Sheet **Thành phố** cần cột **Thành phố** và **Mã sân bay**. Cột **Quốc gia** là tùy chọn. Mã IATA gồm ba chữ cái.
- Mỗi sheet hãng là ma trận vuông. Hàng đầu ghi mã sân bay đến, cột đầu ghi mã sân bay đi. Hai trục dùng cùng tập mã và có thể sắp xếp khác nhau.
- Giá là số nguyên VND không âm. Đường chéo ghi 0. Ô trống giữ nguyên chặng đã lưu. Giá -1 gỡ đúng chiều bay của hãng trong sheet.
- Sheet **Thông tin** có thể bỏ qua. Dùng **Tải file Excel mẫu** để lấy cấu trúc.
- **Ma trận kề tổng hợp** hiển thị giá thấp nhất theo từng chiều giữa các hãng. Rê chuột lên ô giá để xem hãng tương ứng.
- **Xóa toàn bộ dữ liệu** làm trống kho sau khi xác nhận. **Khôi phục dữ liệu mẫu** đưa về 17 thành phố và hai hãng ban đầu.

## Tìm vé và mô phỏng

Chọn điểm đi, điểm đến rồi bấm **Tìm chuyến bay rẻ nhất**. Khi tìm được đường bay, mô phỏng hiện giá từng chặng và tổng giá. Hành trình có thành phố thiếu tọa độ sẽ được vẽ theo thứ tự chặng. Bấm **Về sân bay** để quay lại ảnh ban đầu.

## Thuật toán và kiểm thử

Với kho có dưới 30 cạnh có hướng, tìm một chuyến bay rồi chọn **Mô phỏng Dijkstra** ngay trong khung **Hành trình của bạn**. Dùng nút chuyển bước hoặc thanh trượt để xem sân bay vừa chốt, chặng vừa cập nhật và chi phí tạm tính trên bản đồ. Mỗi chặng có giá trong ma trận kề tổng hợp tính là một cạnh, trừ các ô đường chéo. Hai chiều bay tính riêng. Từ 30 cạnh trở lên, chức năng tìm đường vẫn hoạt động.

`Source/cpp/dijkstra.hpp` quét các đỉnh chưa chốt để chọn đỉnh có chi phí nhỏ nhất, rồi duyệt hàng tương ứng trong ma trận. Độ phức tạp O(n²). Chạy các bài kiểm thử C++ từ thư mục gốc:

```powershell
g++ -std=c++17 -O2 -static -o Source/tests/test.exe Source/tests/test.cpp
.\Source\tests\test.exe
```

SheetJS Community Edition 0.20.3 được lưu trong `Source/vendor` cùng giấy phép.

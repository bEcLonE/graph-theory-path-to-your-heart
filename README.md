# PathToYourHeart

Tìm giá bay thấp nhất bằng Dijkstra trên ma trận kề có trọng số. Website dùng HTML, CSS và JavaScript.

[Mở bản demo PathToYourHeart trên GitHub Pages](https://beclone.github.io/graph-theory-path-to-your-heart/)

## Mở website

Mở `Source/index.html` trực tiếp trong trình duyệt hoặc bằng Live Server trong VS Code.

Kho đã sửa được lưu trong localStorage. Khả năng lưu khi mở tệp trực tiếp phụ thuộc vào trình duyệt. Kho ở địa chỉ Live Server dùng vùng lưu trữ riêng.

## Cấu trúc thư mục

- [Document](Document/) chứa tài liệu và danh sách tệp cần bổ sung.
- [Source](Source/) chứa mã nguồn website và kiểm thử.
- [Release](Release/) chứa bản chạy đóng gói. Giải nén [PathToYourHeart.zip](Release/PathToYourHeart.zip) rồi mở index.html trong thư mục vừa giải nén.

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

`Source/js/dijkstra.js` quét các đỉnh chưa chốt để chọn đỉnh có chi phí nhỏ nhất, rồi duyệt hàng tương ứng trong ma trận. Độ phức tạp O(n²). Chạy `node Source/tests/test.js` để đối chiếu 289 cặp trong dữ liệu mẫu. Node chỉ phục vụ kiểm thử.

SheetJS Community Edition 0.20.3 được lưu trong `Source/vendor` cùng giấy phép.

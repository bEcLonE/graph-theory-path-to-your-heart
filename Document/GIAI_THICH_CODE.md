# Giải thích mã nguồn

`Source/js/graph.js` lập ma trận có hướng từ dữ liệu giá. Mỗi ô giữ giá thấp nhất của chiều tương ứng. Infinity biểu thị không có cạnh.

`Source/js/dijkstra.js` quét các đỉnh chưa chốt để chọn chi phí nhỏ nhất, rồi quét hàng tương ứng để cập nhật dist và prev. Khi đến đích, chương trình lần theo prev và đảo thứ tự để lấy đường đi. Phần tìm đường có độ phức tạp O(n²).

`Source/js/map.js` vẽ bản đồ giấy gấp và nội suy vị trí máy bay theo đường cong. `Source/js/app.js` kết nối giao diện, ma trận nhập, thuật toán và mô phỏng hành trình.

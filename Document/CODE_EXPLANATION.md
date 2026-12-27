# Giải thích mã nguồn FlightPath

## Chương 1. Cơ sở lý thuyết

Mạng đường bay là đa đồ thị có hướng và trọng số. Mỗi thành phố là một đỉnh, mỗi chuyến một chiều là một cạnh và giá vé VND là trọng số. Chiều về là cạnh riêng. Một cặp thành phố có thể có nhiều cạnh cùng chiều. Danh sách kề dùng object với ID thành phố làm khóa và mảng chuyến bay xuất phát làm giá trị. Mảng chỉ lưu cạnh có thật, kể cả nhiều cạnh song song. Mỗi cạnh chứa dữ liệu chuyến bay với `airlineId` và giá.

## Chương 2. Phân tích bài toán

Đầu vào là hai thành phố và tập hãng. Mỗi lần chạy xem giá là cố định. Dữ liệu giá nguyên không âm giúp Dijkstra chốt đỉnh đúng. Chi phí là tổng từng vé một chiều. Có thể trộn hãng. Lịch, điều kiện nối chuyến và các chi phí khác nằm ngoài mô hình.

## Chương 3. Mô hình và giải pháp

1. `buildGraph` tạo mảng rỗng cho từng thành phố, đưa các hãng đã chọn vào Set, duyệt từng chuyến và giữ chuyến đang hoạt động thuộc tập hãng. Với V đỉnh, E bản ghi và A hãng được chọn, thời gian O(V + E + A), danh sách kề dùng O(V + E).
2. `vertices` là danh sách ID. `dist` lưu chi phí tạm thời, ban đầu là ∞ vì chưa biết đường đi. Đỉnh nguồn có dist bằng 0 vì chưa mua vé. `visited` đánh dấu đỉnh đã chốt. `prev` lưu đỉnh đứng trước và `prevFlight` lưu cạnh cụ thể.
3. Vòng ngoài chạy tối đa V lần. Vòng quét trong tìm `u` chưa chốt có `dist[u]` nhỏ nhất hữu hạn. Nếu không còn đỉnh như vậy thì phần còn lại không tiếp cận được. Chốt u bằng cách bật visited. Nếu u là đích thì dừng.
4. Duyệt cạnh xuất phát từ u. Với đích cạnh v, `newCost = dist[u] + flight.price`. Nếu v chưa chốt và chi phí mới nhỏ hơn, cập nhật dist, prev và prevFlight. Điều kiện nhỏ hơn nghiêm ngặt cho phép giữ một đường tối ưu hợp lệ khi đồng giá.
5. Chứng minh bước chốt. Nếu có đường rẻ hơn đến u, xét đỉnh chưa chốt đầu tiên x trên đường đó. Tiền tố đến x đã được xét khi chốt đỉnh liền trước. Do giá không âm, chi phí tiền tố không vượt tổng của đường giả định, suy ra dist[x] phải nhỏ hơn dist[u], trái với cách chọn u. Khi đích được chốt, lập luận tương tự bảo đảm chi phí đã tối ưu.
6. Nếu dist đích hữu hạn, lần theo prev và prevFlight từ đích tới nguồn rồi đảo mảng. Trả cả thành phố, cạnh, hãng trên mỗi cạnh, tổng giá, số chặng và số quá cảnh. Nguồn bằng đích cho hành trình một đỉnh với giá 0 ở API thuật toán.
7. `getDirectFlight` quét riêng mảng cạnh từ nguồn để lấy cạnh thẳng rẻ nhất. Tỷ lệ tiết kiệm chỉ xác định khi giá thẳng dương.

Vòng quét có thời gian O(V²), tổng duyệt cạnh O(E), bộ nhớ phụ trợ O(V) khi tắt mô phỏng. Khi bật, mỗi lần chốt sao chép ba bảng O(V), thêm chi phí O(V² + E) thời gian và bộ nhớ cho ảnh trạng thái và nhật ký xét cạnh. Bản sao cuối và khởi tạo đều được lưu. Lưu ảnh chụp giúp chuyển bước mà không chạy lại.

## Chương 4. Xây dựng và thực nghiệm

| Tệp | Vai trò |
|---|---|
| index.html, style.css | Một màn hình gồm tìm kiếm, đồ thị và kết quả |
| data.js | Đọc JSON, phân tích CSV, chuẩn hóa, kiểm tra tham chiếu, đọc và lưu LocalStorage |
| graph.js | Danh sách kề và so sánh chuyến thẳng |
| dijkstra.js | Tính chi phí, sinh trạng thái, truy vết |
| map.js | Đồ thị SVG, nhóm tuyến theo cặp sân bay, xem giá và tô hành trình |
| simulation.js | Bộ phát và điều hướng qua các bước đã ghi |
| app.js | Kiểm tra điểm đi, điểm đến, tìm kiếm và hiển thị kết quả |
| tests/test.js | Kiểm thử và đo thời gian |

`app.js` đọc dữ liệu đã lưu hoặc dùng ba tệp JSON. Khi nhập, hệ thống tạo danh sách dự kiến, kiểm tra toàn bộ rồi lưu nguyên bộ vào một khóa. Xóa thành phố hoặc hãng đang được tham chiếu bị chặn. Khi dữ liệu hoặc tham số tìm kiếm đổi, giao diện xóa kết quả cũ và dừng bộ phát. Bản đồ nhóm đường theo cặp sân bay chỉ ở tầng hiển thị.

### Ví dụ chạy tay trên nhóm năm sân bay châu Á

Ví dụ chạy tay dùng 10 chuyến giả lập của phiên bản trước. Giá trong các bảng tính theo triệu VND. Mỗi cạnh ghi dạng ID / hãng / giá.

| Đỉnh | Danh sách kề và các chuyến bay |
|---|---|
| SGN | SIN F001/A/2,5; SIN F002/B/1,8; HND F003/A/8; BKK F005/A/2 |
| SIN | HND F004/A/4; ICN F008/B/3,8 |
| BKK | ICN F006/B/2,2; HND F010/A/5,2 |
| ICN | HND F007/A/1,2 |
| HND | SGN F009/B/6,9 |

| Đỉnh vừa chốt | SGN | SIN | BKK | ICN | HND | prev thay đổi |
|---|---:|---:|---:|---:|---:|---|
| Khởi tạo | 0 | ∞ | ∞ | ∞ | ∞ | Tất cả rỗng |
| SGN | 0 | 1,8 | 2 | ∞ | 8 | SIN, BKK, HND nhận SGN |
| SIN | 0 | 1,8 | 2 | 5,6 | 5,8 | ICN, HND nhận SIN |
| BKK | 0 | 1,8 | 2 | 4,2 | 5,8 | ICN nhận BKK |
| ICN | 0 | 1,8 | 2 | 4,2 | 5,4 | HND nhận ICN |
| HND | 0 | 1,8 | 2 | 4,2 | 5,4 | Dừng khi chốt đích |

SGN xét hai cạnh SIN và cập nhật lần thứ hai nhờ F002. SIN thử mở đường tới Seoul và Tokyo. BKK đưa giá tới Seoul xuống 4,2 và thử tới Tokyo với 7,2 nên giữ 5,8. ICN hạ giá Tokyo còn 5,4. Truy vết thu được SGN → BKK → ICN → HND qua F005, F006, F007. Lưu đồ có thể vẽ theo thứ tự khởi tạo, tìm u, kiểm tra u và đích, duyệt cạnh, quay về tìm u, rồi truy vết.

### Câu hỏi bảo vệ

1. **Đỉnh đại diện cho gì?** Một thành phố cùng sân bay đại diện trong cities.json.
2. **Vì sao có hướng?** Chuyến SGN đến HND và chiều HND đến SGN có bản ghi, hãng và giá khác nhau.
3. **Trọng số lưu ở đâu?** Giá nguyên VND nằm trong `flight.price`.
4. **Vì sao là đa đồ thị?** F001 và F002 là hai cạnh độc lập từ SGN tới SIN.
5. **Vì sao dùng danh sách kề?** Mỗi đỉnh lưu mảng cạnh thực tế, thuận tiện để duyệt cạnh xuất phát và giữ cạnh song song.
6. **Đỉnh cô lập lưu thế nào?** Khóa đỉnh có mảng rỗng, dist sẽ giữ ∞ nếu không thể đến.
7. **Cách lọc hãng?** Set tra cứu airlineId khi dựng đồ thị.
8. **Chuyến bị hủy xử lý ra sao?** buildGraph bỏ qua bản ghi có active bằng false.
9. **Tại sao dist ban đầu là ∞?** Chưa biết có đường đi và mọi chi phí hữu hạn đều nhỏ hơn ∞.
10. **Tại sao nguồn có dist bằng 0?** Chi phí của đường đi rỗng là 0.
11. **Tìm đỉnh nhỏ nhất thế nào?** Quét toàn bộ vertices, bỏ đỉnh đã chốt và lấy dist nhỏ nhất.
12. **visited biểu diễn gì?** Đỉnh đã chốt chi phí tối ưu từ nguồn.
13. **Khi nào sửa dist?** newCost phải nhỏ hơn giá cũ và đỉnh kề chưa chốt.
14. **Khi nào dừng?** Đích được chốt hoặc không còn đỉnh chưa chốt có chi phí hữu hạn.
15. **Vì sao có thể dừng ở đích?** Mọi đường qua đỉnh chưa chốt đều có tiền tố giá ít nhất bằng chi phí đích lúc đó.
16. **Cạnh âm gây vấn đề gì?** Một chặng âm có thể làm đường qua đỉnh xét sau rẻ hơn chi phí đã chốt.
17. **Giá bằng 0 thì sao?** Điều kiện không âm vẫn đúng và thuật toán xử lý được.
18. **Vì sao cần prevFlight?** prev chỉ biết đỉnh trước. prevFlight xác định giá, hãng và ID của cạnh thực tế.
19. **Đồng giá thì sao?** Điều kiện cập nhật nhỏ hơn giữ đường được tìm trước theo thứ tự xét, không thêm tiêu chí quá cảnh.
20. **Không có đường đi thì sao?** dist đích giữ ∞ và giao diện bỏ truy vết, hiển thị thông báo.
21. **Độ phức tạp chính?** Quét O(V²) và xét O(E), bộ nhớ phụ O(V) khi không ghi bước.
22. **Vì sao cần sao chép các bảng?** Mỗi bước phải giữ trạng thái riêng để tiến lùi đúng.
23. **Giá bay thẳng tìm thế nào?** Quét cạnh tới đích trong danh sách kề của nguồn và lấy giá nhỏ nhất.
24. **Nhập CSV có lỗi ảnh hưởng gì?** Dữ liệu được kiểm tra trước khi lưu, nên bản hiện tại vẫn sử dụng được.
25. **Dữ liệu được khôi phục thế nào?** Màn hình chính đọc ba tệp JSON đã được kiểm tra.
26. **Ma trận Excel được chuyển thế nào?** Hàng là điểm đi, cột là điểm đến. Mỗi ô giá ngoài đường chéo tạo một cạnh riêng theo hãng.
27. **Bản đồ mất kết nối thì sao?** Đồ thị SVG dựng từ tọa độ và dữ liệu JSON có sẵn trong dự án.
28. **Vì sao số ghi bước tăng nhanh?** Mỗi vòng chốt sao chép ba bảng cho toàn bộ V đỉnh, cộng nhật ký cho từng cạnh xét.
29. **Số lần quá cảnh tính ra sao?** Lấy số chặng trừ một và chặn dưới ở 0.
30. **Điều kiện để chuyển kết quả sang thực tế?** Cần thêm dữ liệu xác minh được và kiểm tra lịch nối chuyến, visa, hành lý cùng ràng buộc của hành khách.

## Chương 5. Kết luận và hướng phát triển

Phần mềm tính đúng đường đi chi phí thấp nhất trong dữ liệu đã nhập và giải thích quá trình chốt từng đỉnh. Nhóm có thể thay dữ liệu thử bằng giá đã thu thập có ngày và nguồn. Nếu sau này xét thời điểm bay và điều kiện nối chuyến, cần mở rộng mô hình trạng thái trước khi chọn thuật toán cho bài toán mới.

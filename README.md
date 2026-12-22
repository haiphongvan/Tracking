# Theo dõi doanh số SS / NVBH – NPP Hải Phong Vân

## Cấu trúc
```
index.html            khung trang
css/style.css         giao diện
js/config.js          tên repo, địa chỉ dữ liệu, chu kỳ kiểm tra
js/core.js            đọc file Excel, tính toán
js/github.js          ghi JSON lên GitHub
js/data.js            tải JSON, phát hiện bản mới
js/app.js             hiển thị bảng, nút bấm
js/vendor/            thư viện đọc Excel (SheetJS)
data/target.json      Turnover target
data/raw.json         RPT061
data/mcp.json         RPT145
data/version.json     thời điểm cập nhật từng loại
```

## Đưa lên bằng GitHub Desktop
1. Pull origin.
2. Chép toàn bộ nội dung thư mục này vào thư mục repo, ghi đè index.html. Giữ nguyên thư mục .github.
3. Commit, Push origin.

## Tạo token (làm một lần)
1. GitHub > Settings > Developer settings > Personal access tokens > Fine-grained tokens > Generate new token.
2. Repository access: Only select repositories > Tracking.
3. Permissions > Repository permissions > Contents: Read and write.
4. Mở trang web > Cài đặt đồng bộ > dán token > Lưu và kiểm tra.

Không gửi token cho người khác và không ghi token vào file trong repo.

## Lưu ý
- Mỗi lần Import tạo một commit. Trước khi sửa và push từ máy, luôn Pull origin.
- Khi chép bản mã mới sau này, không ghi đè thư mục data/ (sẽ mất dữ liệu mới nhất).
- Chạy trên VSCode: mở bằng Live Server. Trang đọc dữ liệu từ bản đã đưa lên GitHub Pages.
- Repo công khai thì mọi người đều xem được dữ liệu trong data/.

## Thẻ Doanh số / % đạt (đóng đơn đúng hạn)
- Chỉ tính đơn có Đội bán hàng = MIX_LE; bỏ đơn chưa có ngày Đã đóng đơn.
- Hạn đóng đơn = ngày làm việc thứ 2 sau ngày tạo đơn (không tính Chủ nhật và ngày nghỉ đã chọn).
- Nút "Ngày nghỉ" chọn ngày nghỉ theo lịch, chỉ ảnh hưởng thẻ này.
- RPT061 phải có cột "Đã đóng đơn" và "Mã NVBH"; RPT145 phải có cột "MÃ NVBH".

# LỊCH LIVE TOPUNI – bản chuyển đổi Vercel
Bản gốc là Cloudflare Worker. Bản này giữ HTML/CSS/JS, logo, QR, renderer PNG, bộ lọc, nhóm thông báo; middleware Node.js dùng Vercel Functions thay cho Worker. Không có khóa, thông tin Google Sheet hoặc lịch học thực tế trong GitHub.

## Kiểm thử local
`npm ci`, `npm test`, `npm run dev`. Server dev dùng dữ liệu minh họa, không kết nối hệ thống thật. Mọi bài kiểm thử sử dụng kho mô phỏng.

## Vercel
Giữ nhánh chính đang chạy. Chỉ triển khai nhánh `vercel-preview` để kiểm thử trước. Framework: Other; sử dụng `vercel.json` và Node 24. Truy cập URL Preview do Vercel cung cấp (không phải tên miền chính).

Nếu chưa có kho dữ liệu, Preview hiển thị dữ liệu minh họa có cảnh báo. Production không hiển thị dữ liệu minh họa. Không chuyển sang Production khi chưa hoàn thành các bước sau:

1. Kiểm tra gói Vercel phù hợp mục đích sử dụng; không mua/nâng cấp dịch vụ nếu chưa được phép.
2. Trong dashboard Vercel, tạo/kết nối **Private Blob** (chỉ khi điều khoản, hạn mức và chi phí phù hợp). Kết nối riêng biến môi trường Preview. SDK hỗ trợ OIDC thông qua BLOB_STORE_ID hoặc BLOB_READ_WRITE_TOKEN. Kho riêng, không dùng Public Blob. Đường dẫn lưu trữ của Preview và Production được tách biệt.
3. Trong Settings → Environment Variables, cấu hình cho Preview:
  - ADMIN_PASSWORD: mật khẩu ngẫu nhiên dài ít nhất 24 ký tự, lưu dưới dạng Secret (không đưa vào repo/chat).
  - ADMIN_SESSION_SECRET: giá trị ngẫu nhiên khác mật khẩu, ít nhất 32 ký tự, Secret. Thay đổi giá trị sẽ thu hồi phiên đăng nhập.
  - SHEET_ID: ID tệp Google Sheet Lịch Live (phần nằm giữa /d/ và /edit của URL).
  - SHEET_GID: gid của đúng tab Lịch Live (phần gid=).
  Cấu hình production riêng sau khi kiểm thử. Redeploy sau khi thay đổi biến.
4. Mở Preview, vào Quản trị; đăng nhập rồi chọn tạo mã kết nối. Sao chép Apps Script sinh ra vào một **dự án Apps Script mới** hoặc file riêng trong project hiện tại, không ghi đè script đang đồng bộ website cũ. Chạy `setupHocmaiVercelSync` và cấp quyền cần thiết. Script đọc cột đã sử dụng ở website cũ (A:G, AD:AI), không gửi các cột khác. Nó đồng bộ tuần hiện tại và tương lai mỗi 5 phút. Nếu Vercel bảo vệ Preview, yêu cầu truy cập có thể bị chặn: chờ chủ sở hữu phê duyệt cách cấp quyền trước, không vô hiệu hóa bảo vệ một cách tùy tiện. Chạy `stopHocmaiVercelSync` để dừng lịch thử nghiệm.
5. Nạp tệp CSV chuyển đổi riêng tư trong trang quản trị. Chọn Bao gồm các tuần đã qua để khôi phục lịch sử, rồi Nạp tất cả tuần trong tệp (hoặc nạp từng tuần). Xác nhận các tuần sắp được thay thế; chỉ nạp các tuần được phép công khai. Theo dõi số tuần nạp thành công, xử lý từng tuần báo lỗi. Kiểm tra dữ liệu thật, ảnh, link, thông báo và quyền quản trị. Không xóa R2 hay ngắt đồng bộ của hệ thống cũ.
6. Chỉ promote/merge sau khi kiểm thử thực tế thành công, đã chuẩn bị kho và biến Production, đồng bộ lại nguồn sang URL chính thức. Khi thay đổi phiên bản, giữ lại khả năng rollback và xác nhận dữ liệu thật trên domain chính.

## Phân quyền
Bản Vercel dùng mật khẩu quản trị ngẫu nhiên mạnh, phiên ký HMAC, HttpOnly/Secure/SameSite=Strict, 8 giờ. Không còn tin header xác thực ChatGPT. API ghi dữ liệu cần quản trị đã xác thực và Origin cùng host; Apps Script dùng khóa riêng được sinh trong trang quản trị (chỉ lưu hash trong Blob). Connector MCP cũ của ChatGPT vẫn liên kết website cũ, không tự động chuyển địa chỉ.

# Jenny Blog Remote MCP

Endpoint dự kiến là `https://api.hohoangnhan.cv/mcp`. Server chạy chung với Express trong container backend. Giao thức [Streamable HTTP](https://modelcontextprotocol.io/specification/2025-11-25/basic/transports) dùng POST không lưu phiên. Không cần mở thêm cổng hoặc tạo bảng. Server không cung cấp OAuth hay SSE riêng.

## Chọn quyền

| Khóa | Công cụ |
| --- | --- |
| draft | list_posts, get_post, create_draft, update_draft, list_projects, get_project, create_project, update_project, list_media, get_media, get_media_usage, upload_image |
| publish | Toàn bộ quyền draft và publish_post, publish_project, unpublish_project, reorder_projects, update_media |

Mỗi quyền có một khóa dùng chung. Cả hai đều đọc được mọi bài, kể cả bản nháp, và sửa được mọi bản nháp. Chỉ cấp cho agent đáng tin cậy. Khóa publish có thể xuất bản ngay, không có bước duyệt bắt buộc bên server. Nếu muốn duyệt thủ công, chỉ bật khóa draft và xuất bản từ Content Studio. Không có quyền xóa hoặc sửa bài đã xuất bản.

## Kiểm thử local

Chạy từ thư mục gốc dự án với Node 22 và các dependency đã cài.

```sh
npx tsx --test tests/mcp.test.ts
node deploy/mcp/key.mjs draft
```

Lệnh thứ hai in khóa thật và mã băm. Chạy trong terminal riêng. Giữ khóa thật trong trình quản lý bí mật và truyền vào môi trường agent qua JENNY_MCP_TOKEN. Chỉ chuyển dòng MCP_DRAFT_SHA256 vào môi trường backend. Không gửi khóa qua chat, không commit, không đặt khóa trong URL. Nếu cần quyền đăng, chạy riêng `node deploy/mcp/key.mjs publish` và dùng MCP_PUBLISH_SHA256.

Để thử backend local, đặt mã băm vào .env của backend, khởi động lại bằng `npm run start:server`. Ở terminal client đã có JENNY_MCP_TOKEN, chạy PowerShell như sau.

```powershell
$env:JENNY_MCP_URL = "http://127.0.0.1:4000/mcp"
node deploy/mcp/check.mjs
Remove-Item Env:JENNY_MCP_URL
```

Script kiểm tra từ chối request không có khóa, danh sách quyền và đọc tối đa 20 bản ghi mỗi loại (bài, dự án, ảnh). Không ghi dữ liệu. Với khóa xuất bản, dùng `node deploy/mcp/check.mjs publish`.

## Khi triển khai VPS

1. Xác nhận DNS và TLS cho api.hohoangnhan.cv. Repo tự deploy khi push main. Workflow chỉ chuyển Compose và image, không tự cài file Nginx hay khóa.
2. Thêm các dòng mã băm cần dùng vào `/srv/apps/jenny-blog/.env`, giữ nguyên các biến khác. Không cấu hình khóa thì endpoint trả 404. MCP_ALLOWED_ORIGIN để trống cho CLI không gửi Origin. Chỉ điền chính xác origin tin cậy nếu client gửi header này.
3. Deploy phiên bản backend chứa MCP. Nếu đổi khóa sau deploy, tạo lại container từ đúng image đang chạy. Tại thư mục Compose của VPS, chạy các lệnh sau.

```sh
export BACKEND_IMAGE=$(docker inspect -f '{{.Config.Image}}' jenny-blog-backend)
docker compose up -d --no-build --pull never --force-recreate backend
curl -fsS http://127.0.0.1:4000/api/health
```

4. Nếu dùng Nginx trên host, ghép [nginx.conf](nginx.conf) vào server block HTTPS đang phục vụ đúng tên miền. Đổi port nếu PORT khác 4000. Giữ cổng backend trên loopback. Không ghi Authorization vào access log. Kiểm tra bằng `sudo nginx -t && sudo systemctl reload nginx`. Nếu đã có proxy chuyển nguyên đường dẫn /mcp tới backend, không thêm location trùng.
5. Trên máy client, bỏ JENNY_MCP_URL local và chạy lại check.mjs. Mặc định script dùng tên miền VPS. HTTP 401 cho biết thiếu hoặc sai khóa, 403 là Origin không được phép, 405 cho GET là dự kiến. Khi cần thu hồi quyền, xóa mã băm tương ứng và tạo lại container.

## Kết nối Codex

Ghép [codex.toml](codex.toml) vào ~/.codex/config.toml, không ghi đè các cấu hình khác. Đảm bảo tiến trình Codex nhận được biến JENNY_MCP_TOKEN trước khi khởi động. Xem [hướng dẫn MCP của Codex](https://developers.openai.com/codex/mcp/).

Ví dụ yêu cầu agent tạo bản nháp từ file Markdown, tách frontmatter ra thành title, slug, tags và excerpt rồi gửi phần còn lại vào markdown. Nội dung chuyển thành JSON Tiptap để mở được trong Content Studio. Dùng H2, H3, danh sách, liên kết, code và ảnh URL. Không hỗ trợ bảng Markdown, H4–H6 hay chạy JSX/MDX. Mỗi lần gửi tối đa 100.000 ký tự Markdown và 12 MiB JSON.

Đọc lại bằng get_post trước khi sửa hoặc đăng. update_draft và publish_post cần id và updatedAt mới nhất. Nếu bị từ chối do phiên bản cũ, xem lại thay đổi của biên tập viên. Khi sửa markdown, gửi toàn bộ nội dung mới. Muốn hẹn giờ, thêm publishedAt theo ISO 8601 kèm múi giờ, ví dụ 2030-01-15T08:00:00+07:00. Bỏ trường này để đăng ngay. Frontend hiển thị sau khi cache Next.js được làm mới.

## Work và Projects

Work là tên của trang /projects. Công cụ list_projects trả về 20 mục theo thứ tự hiển thị, bao gồm cả dự án ẩn. Dùng offset để đọc trang tiếp theo. Dùng get_project với id để lấy chi tiết.

Ví dụ tham số create_project, luôn tạo ở trạng thái ẩn.

```json
{
  "title": "CRM Automation",
  "summary": "Tự động phân loại khách hàng và đồng bộ CRM.",
  "year": "2026",
  "role": "Developer",
  "tags": ["n8n", "CRM"],
  "highlights": ["Đồng bộ danh bạ"],
  "link": "https://example.org/demo"
}
```

- update_project nhận id, updatedAt và các trường cần sửa. Đặt link thành null để bỏ liên kết. Draft chỉ sửa được dự án ẩn. Publish có thể sửa trực tiếp dự án đang hiển thị.
- publish_project và unpublish_project nhận id và updatedAt mới nhất. Dùng get_project sau mỗi thay đổi để lấy lại phiên bản nếu cần.
- reorder_projects nhận mảng projects gồm các đối tượng có id, updatedAt và order. Số nhỏ đứng trước. Chỉ các mục trong mảng thay đổi. Nếu một phiên bản đã cũ, toàn bộ giao dịch bị hủy.
- Không có công cụ xóa dự án. Mô hình Project hiện chưa có trường ảnh bìa.

## Media Library

1. Cấu hình SUPABASE_URL, SUPABASE_KEY và SUPABASE_BUCKET ở backend theo Media Library hiện có. Nginx và Express cần cho phép JSON 12 MiB để chứa ảnh mã hóa base64.
2. Tìm ảnh có sẵn bằng list_media với query và offset. Dùng get_media hoặc get_media_usage với id để xem chi tiết hoặc các bài viết và cấu hình đang tham chiếu ảnh.
3. Cả hai khóa đều dùng được upload_image. Gửi filename, base64 chuẩn có padding, không có tiền tố data URI, kèm label và alt nếu cần. Chấp nhận JPEG, PNG, GIF, WebP và AVIF tối đa 8 MiB trước mã hóa. GIF được giữ nguyên. Các ảnh còn lại được chuyển thành WebP. Client có thể giới hạn dung lượng nhỏ hơn.
4. URL trả về công khai ngay cả khi bài còn ở dạng nháp. Chỉ tải ảnh được phép công khai. Dùng url cho heroImageUrl hoặc chèn vào Markdown. Server không tự truy cập đường dẫn trên máy của agent.
5. Khóa Publish có thể đổi label và alt bằng update_media với id. Giá trị null xóa nội dung trường tương ứng. MCP không hỗ trợ xóa tệp.

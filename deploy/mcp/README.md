# Jenny Blog Remote MCP

Endpoint dự kiến là `https://api.hohoangnhan.cv/mcp`. Server chạy chung với Express trong container backend. Giao thức [Streamable HTTP](https://modelcontextprotocol.io/specification/2025-11-25/basic/transports) dùng POST không lưu phiên. Không cần mở thêm cổng. Khóa API không cần bảng, OAuth dùng bảng OAuthGrant. Không có SSE riêng. Agent dòng lệnh dùng khóa API. ChatGPT kết nối qua OAuth 2.1, xem [Kết nối ChatGPT](#kết-nối-chatgpt).

## Chọn quyền

| Khóa | Công cụ |
| --- | --- |
| draft | list_posts, get_post, create_draft, update_draft, update_post_hero_image, update_post_seo, update_post_content, replace_post_link (bốn tool này chỉ với bài nháp), list_projects, get_project, create_project, update_project, list_media, get_media, get_media_usage, upload_image |
| publish | Toàn bộ quyền draft, bốn tool sửa bài ở trên cho cả bài đã đăng, và publish_post, publish_project, unpublish_project, reorder_projects, update_media |

Với khóa API, mỗi quyền có một khóa dùng chung. Cả hai đều đọc được mọi bài, kể cả bản nháp, và sửa được mọi bản nháp. Chỉ cấp cho agent đáng tin cậy. Khóa publish có thể xuất bản ngay, không có bước duyệt bắt buộc bên server. Nếu muốn duyệt thủ công, chỉ bật khóa draft và xuất bản từ Content Studio. Không có quyền xóa bài. Bài đã xuất bản chỉ sửa được qua bốn tool sửa bài (ảnh hero, SEO, nội dung, liên kết) và cần quyền publish.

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

4. Nếu dùng Nginx trên host mà proxy chưa chuyển /mcp tới backend, ghép [nginx.conf](nginx.conf) vào server block HTTPS đang phục vụ đúng tên miền. Đổi port nếu PORT khác 4000 (VPS hiện tại dùng 4300, qua site reverse proxy của CloudPanel đã chuyển mọi đường dẫn). Giữ cổng backend trên loopback. Không ghi Authorization vào access log. Kiểm tra bằng `sudo nginx -t && sudo systemctl reload nginx`. Nếu đã có proxy chuyển nguyên đường dẫn /mcp tới backend, không thêm location trùng.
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

## Sửa bài mà không gỡ xuống

Bốn tool dưới đây sửa được cả bài nháp lẫn bài đã đăng mà không cần gỡ bài. Mỗi tool chỉ đổi đúng phần của nó, cần `id` và `updatedAt` mới nhất từ get_post, và lưu một bản revision (khôi phục được trong Content Studio). Quyền draft chỉ sửa bài nháp; bài đã đăng cần quyền publish. updatedAt cũ thì tool báo "Version conflict" và không ghi gì.

| Tool | Đổi gì | Ghi chú |
| --- | --- | --- |
| update_post_hero_image | ảnh hero | xem mục Ảnh hero |
| update_post_seo | seoTitle (≤120), seoDescription (≤320), excerpt (≤1000) | null hoặc chuỗi rỗng để xóa; trang dùng title, rồi excerpt làm giá trị dự phòng |
| update_post_content | toàn bộ nội dung, gửi Markdown | thay thế toàn bộ, nên đọc bài trước và giữ phần không sửa. Từ chối nếu bài có thứ Markdown không giữ được (YouTube, ảnh đã chỉnh kích thước, gạch chân, H4–H6…); sửa những bài đó trong Content Studio |
| replace_post_link | URL của các liên kết khớp chính xác oldUrl | giữ chữ của liên kết và phần còn lại. newUrl phải là http(s), mailto hoặc đường dẫn nội bộ như /blog/slug. Không khớp thì lỗi liệt kê các liên kết trong bài |

## Ảnh hero

update_post_hero_image chỉ thay ảnh hero của một bài, không cần gỡ bài xuống. Nội dung, tiêu đề, slug, SEO, trạng thái và ngày đăng giữ nguyên. Server vẫn lưu một bản revision như các lần sửa khác.

- Tham số: id, updatedAt mới nhất lấy từ get_post, và heroImageUrl.
- heroImageUrl phải là URL https công khai, không chứa tài khoản/mật khẩu, không trỏ tới localhost, tên miền nội bộ hay IP riêng. Thường dùng url trả về từ upload_image.
- Quyền draft chỉ đổi được bài nháp. Bài đã đăng cần quyền publish. Với ChatGPT, đặt `MCP_OAUTH_ALLOW_PUBLISH=true`, tạo lại container, rồi kết nối lại và chọn Publish.
- Nếu updatedAt đã cũ, tool báo "Version conflict" và không ghi gì. Đọc lại bằng get_post rồi thử lại.
- Kết quả gồm id, title, heroImageUrl, status và updatedAt mới.

Ví dụ yêu cầu trong ChatGPT: "Tạo ảnh cho bài 15 theo master prompt, tải lên thư viện rồi đặt làm ảnh hero". ChatGPT sẽ gọi upload_image với file ảnh, rồi get_post và update_post_hero_image.

## Media Library

1. Cấu hình SUPABASE_URL, SUPABASE_KEY và SUPABASE_BUCKET ở backend theo Media Library hiện có. Nginx và Express cần cho phép JSON 12 MiB để chứa ảnh mã hóa base64.
2. Tìm ảnh có sẵn bằng list_media với query và offset. Dùng get_media hoặc get_media_usage với id để xem chi tiết hoặc các bài viết và cấu hình đang tham chiếu ảnh.
3. Cả hai khóa đều dùng được upload_image. Gửi đúng một trong hai nguồn, kèm filename, label và alt nếu cần:
   - `file`: ảnh đính kèm hoặc ảnh ChatGPT vừa tạo. Tool khai báo `openai/fileParams`, nên ChatGPT gửi link tải tạm thời thay vì mã hóa ảnh vào cuộc trò chuyện. Server tự tải về, chỉ chấp nhận URL https công khai, chặn địa chỉ nội bộ sau khi tra DNS, tối đa 3 lần redirect, 20 giây và 8 MiB. Link hết hạn thì đính kèm lại ảnh.
   - `base64`: cho client khác, base64 chuẩn có padding, không có tiền tố data URI. Chấp nhận JPEG, PNG, GIF, WebP và AVIF tối đa 8 MiB trước mã hóa. GIF được giữ nguyên. Các ảnh còn lại được chuyển thành WebP. Client có thể giới hạn dung lượng nhỏ hơn.
4. URL trả về công khai ngay cả khi bài còn ở dạng nháp. Chỉ tải ảnh được phép công khai. Dùng url cho heroImageUrl hoặc chèn vào Markdown. Server không tự truy cập đường dẫn trên máy của agent.
5. Khóa Publish có thể đổi label và alt bằng update_media với id. Giá trị null xóa nội dung trường tương ứng. MCP không hỗ trợ xóa tệp.

## Kết nối ChatGPT

ChatGPT không dùng được khóa API tĩnh mà cần OAuth. Backend tự làm máy chủ OAuth 2.1 cho đúng một client là ChatGPT. Hỗ trợ authorization code kèm PKCE S256, refresh token và thu hồi. Không có đăng ký client động, nên Client ID và Client Secret phải nhập tay trong ChatGPT.

| Endpoint | Vai trò |
| --- | --- |
| `/.well-known/oauth-protected-resource/mcp` | Metadata của tài nguyên /mcp, trỏ về issuer |
| `/.well-known/oauth-authorization-server` | Metadata của máy chủ OAuth |
| `/oauth/authorize` | Trang đồng ý: đăng nhập admin và chọn quyền |
| `/oauth/token` | Đổi code hoặc refresh token lấy access token |
| `/oauth/revoke` | Thu hồi access hoặc refresh token |

Cách hoạt động:

- Người kết nối đăng nhập bằng tài khoản admin của Content Studio trên trang đồng ý. Trang này dùng chung giới hạn số lần đăng nhập sai với trang đăng nhập admin. Nếu nhập sai, trang hiện lại kèm thông báo lỗi.
- Quyền mặc định là draft. Lựa chọn publish chỉ hiện khi đặt `MCP_OAUTH_ALLOW_PUBLISH=true`. Công cụ của từng quyền giống bảng khóa API ở trên.
- Access token sống 15 phút. Mỗi lần làm mới, refresh token được thay mới. Dùng lại refresh token cũ sẽ hủy cả lượt kết nối. Một lượt kết nối hết hạn sau 30 ngày kể từ khi đồng ý, sau đó ChatGPT yêu cầu kết nối lại.
- Đổi mật khẩu admin làm mọi kết nối ChatGPT của tài khoản mất hiệu lực. Nút "Revoke ChatGPT access" trong Account cũng cắt mọi kết nối mà không ảnh hưởng khóa API.
- Server chỉ lưu mã băm SHA-256 của client secret, code và token.

### Cấu hình

1. Tạo client secret trong terminal riêng:

   ```sh
   node deploy/mcp/key.mjs oauth
   ```

   Lệnh in Client ID (`jenny-chatgpt`), Client Secret và dòng `MCP_OAUTH_SECRET_SHA256`. Giữ secret trong trình quản lý bí mật, chỉ dán vào ChatGPT. Không commit, không gửi qua chat.
2. Thêm vào `/srv/apps/jenny-blog/.env` trên VPS:

   ```sh
   MCP_OAUTH_ISSUER=https://api.hohoangnhan.cv
   MCP_OAUTH_SECRET_SHA256=<mã băm từ bước 1>
   MCP_OAUTH_ALLOW_PUBLISH=false
   ```

   Issuer phải là origin HTTPS không có đường dẫn hay dấu `/` cuối. Backend từ chối khởi động nếu issuer, mã băm hoặc callback sai định dạng. Để trống `MCP_OAUTH_ISSUER` là tắt OAuth.
3. Deploy phiên bản backend có OAuth, hoặc tạo lại container như mục "Khi triển khai VPS" nếu chỉ đổi biến môi trường. Container backend chạy `prisma migrate deploy` mỗi khi khởi động, nên bảng OAuthGrant được tạo tự động.

4. Đảm bảo proxy chuyển nguyên đường dẫn `/.well-known/...` và `/oauth/...` tới backend.
   - VPS hiện tại dùng site reverse proxy của CloudPanel cho api.hohoangnhan.cv. Site này đã chuyển mọi đường dẫn tới backend (`127.0.0.1:4300`), nên bỏ qua bước này, không thêm location. Cần chỉnh thì sửa trong CloudPanel → Sites → api.hohoangnhan.cv → Vhost, không sửa trực tiếp `/etc/nginx`.
   - Chỉ khi proxy chỉ chuyển riêng `/api` và `/mcp`, mới ghép khối location OAuth trong [nginx.conf](nginx.conf) và đổi cổng 4000 thành giá trị PORT của backend.
   - Trước khi đặt biến OAuth, các đường dẫn này trả trang lỗi `Cannot GET /oauth/authorize` của Express. Thấy trang đó là proxy đã chuyển đúng. Nếu nhận 404 trang trắng của nginx thì proxy chưa chuyển.

   Sau khi bật OAuth, kiểm tra:

   ```sh
   curl -fsS https://api.hohoangnhan.cv/.well-known/oauth-protected-resource/mcp
   curl -fsS https://api.hohoangnhan.cv/.well-known/oauth-authorization-server
   curl -si -X POST https://api.hohoangnhan.cv/mcp | grep -i www-authenticate
   ```

   Hai lệnh đầu trả JSON có `resource` và `issuer` đúng tên miền. Lệnh cuối trả 401 kèm `resource_metadata`.
5. Trong ChatGPT, tạo connector mới với URL `https://api.hohoangnhan.cv/mcp`, chọn xác thực OAuth và nhập Client ID, Client Secret ở phần cài đặt OAuth nâng cao. Callback mặc định là `https://chatgpt.com/connector_platform_oauth_redirect`. Nếu ChatGPT hiện callback dạng `https://chatgpt.com/connector/oauth/<id>`, đặt giá trị đó vào `MCP_OAUTH_REDIRECT_URI` rồi tạo lại container.
6. Bấm kết nối. ChatGPT mở trang đồng ý trên api.hohoangnhan.cv. Đăng nhập, chọn quyền và bấm Allow access.

### Kiểm thử local

Test OAuth đầy đủ cần một Postgres riêng chạy trên localhost, không dùng database thật:

```sh
docker run -d --name jenny-oauth-test -e POSTGRES_PASSWORD=<mật khẩu tạm> -p 127.0.0.1:55432:5432 postgres:16-alpine
DATABASE_URL=postgresql://postgres:<mật khẩu tạm>@127.0.0.1:55432/postgres npx prisma migrate deploy
OAUTH_TEST_DATABASE_URL=postgresql://postgres:<mật khẩu tạm>@127.0.0.1:55432/postgres npx tsx --test tests/oauth.test.ts
docker rm -f jenny-oauth-test
```

Không đặt `OAUTH_TEST_DATABASE_URL` thì chỉ chạy phần kiểm tra cấu hình, phần còn lại được bỏ qua. Test từ chối mọi host không phải localhost.

### Thu hồi

- Một tài khoản: bấm "Revoke ChatGPT access" trong Account.
- Toàn bộ, ngay lập tức: xóa `MCP_OAUTH_ISSUER` rồi tạo lại container. Endpoint OAuth biến mất và mọi token bị từ chối.
- Đổi client secret: chạy lại bước 1, cập nhật mã băm trên VPS và secret trong ChatGPT, rồi tạo lại container. Access token đã cấp vẫn dùng được tới khi hết 15 phút, sau đó ChatGPT không làm mới được bằng secret cũ.

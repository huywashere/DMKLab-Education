# TÀI LIỆU KIẾN TRÚC HỆ THỐNG WEBSITE GIÁO DỤC TRỰC TUYẾN K–12 DMKLAB
## (DMKLab Education Platform)

> Sơ đồ diagrams.net có thể chỉnh sửa: [docs/DMKLab-System-Architecture.drawio](docs/DMKLab-System-Architecture.drawio). Sơ đồ này phản ánh các dịch vụ trong `docker-compose.yml`; phần mô tả chi tiết bên dưới có thể gồm định hướng chưa được triển khai.

> **Dự án**: Nền Tảng Giáo Dục Trực Tuyến K–12 (Lớp 1 đến Lớp 12)  
> **Thương hiệu**: DMKLab Education  
> **Mô hình kiến trúc**: Modular Monolith tách biệt Client-Server + Dual-ORM Support (Spring Data JPA & Prisma ORM)  
> **Ngày cập nhật sơ đồ**: Tháng 11/2026  

---

## MỤC LỤC
1. [Tổng Quan Hệ Thống & Nguyên Tắc Thiết Kế](#1-tổng-quan-hệ-thống--nguyên-tắc-thiết-kế)
2. [Sơ Đồ Kiến Trúc Tổng Thể](#2-sơ-đồ-kiến-trúc-tổng-thể)
3. [Phân Tầng Công Nghệ (Technology Stack)](#3-phân-tầng-công-nghệ-technology-stack)
4. [Kiến Trúc Bảng Điều Khiển Đa Vai Trò (Multi-Role Dashboard)](#4-kiến-trúc-bảng-điều-khiển-đa-vai-trò-multi-role-dashboard)
5. [Cơ Chế Tích Hợp Dual-ORM (Spring Data JPA & Prisma)](#5-cơ-chế-tích-hợp-dual-orm-spring-data-jpa--prisma)
6. [Mô Hình Bảo Mật & Phân Quyền (RBAC + Audit Logging)](#6-mô-hình-bảo-mật--phân-quyền-rbac--audit-logging)
7. [Luồng Nghiệp Vụ Trọng Yếu](#7-luồng-nghiệp-vụ-trọng-yếu)
   * [7.1. Video Streaming & Đồng Bộ Tiến Độ (Heartbeat Sync)](#71-video-streaming--đồng-bộ-tiến-độ-heartbeat-sync)
   * [7.2. Gia Sư AI (OpenAI gpt-4o-mini + Kho Tri Thức Theo Chủ Đề)](#72-gia-sư-ai-openai-gpt-4o-mini--kho-tri-thức-theo-chủ-đề)
   * [7.3. Tải Lên Media Trực Tiếp Lên Cloudinary (Signed Upload)](#73-tải-lên-media-trực-tiếp-lên-cloudinary-signed-upload)
8. [Cơ Sở Dữ Liệu & Sơ Đồ Thực Thể Quan Hệ (PostgreSQL ERD)](#8-cơ-sở-dữ-liệu--sơ-đồ-thực-thể-quan-hệ-postgresql-erd)
9. [Danh Mục RESTful API Endpoints](#9-danh-mục-restful-api-endpoints)
10. [Hướng Dẫn Cài Đặt & Vận Hành](#10-hướng-dẫn-cài-đặt--vận-hành)

---

## 1. Tổng Quan Hệ Thống & Nguyên Tắc Thiết Kế

Hệ thống được thiết kế theo đúng tiêu chuẩn trong tài liệu đặc tả 12 trang:
* **Tính sẵn sàng & Khả năng mở rộng**: Backend xây dựng dưới dạng **Modular Monolith** phân chia rõ ràng theo Domain-Driven Design (Identity, Academics, Content, Progress, Assessment, AI, Audit). Sẵn sàng tách thành microservices khi lượng truy cập vượt ngưỡng 10,000 CCU.
* **Bảo mật tuyệt đối**: Toàn bộ luồng dữ liệu bảo vệ qua Spring Security kết hợp JSON Web Token (JJWT) sử dụng thuật toán **HMAC-SHA512** và mã băm mật khẩu **BCrypt (Cost Factor 10)**.
* **Giao diện hiện đại DMKLab**: Gamification toàn diện (Điểm năng lượng, chuỗi học tập Streak, huy hiệu), bố cục tối giản tập trung, tone màu nhận diện thương hiệu (`#14BF96`, `#1865F2`, `#0A2540`).

---

## 2. Sơ Đồ Kiến Trúc Tổng Thể

### Sơ Đồ C4 Container Diagram
```mermaid
graph TB
    subgraph Client ["Client Tier (Trình duyệt Người dùng)"]
        Browser["Trình duyệt Web (SPA / Next.js)"]
    end

    subgraph FrontendServer ["Frontend Server (Node.js / Next.js 16.4)"]
        NextServer["Next.js Server (Turbopack)"]
        PrismaClient["Prisma Client ORM 6.4.0"]
        NextServer --> PrismaClient
    end

    subgraph BackendServer ["Application Tier (Spring Boot 3.3.4 / Java 23)"]
        API["REST API Controller (Bearer Auth)"]
        Security["Spring Security (HMAC-SHA512)"]
        Modules["Modular Monolith Services:
        - Identity & Auth
        - Academics (K-12 Grades)
        - Content & Quiz
        - Progress & Heartbeat
        - Socratic AI Engine
        - Audit Logging"]
        JPA["Spring Data JPA (Hibernate)"]
        Hikari["HikariCP Connection Pool (Max: 15)"]

        API --> Security --> Modules --> JPA --> Hikari
    end

    subgraph StorageTier ["Data Tier & External Services"]
        PostgreSQL[("PostgreSQL 17 (learning_db)")]
        CloudS3[("AWS S3 / Cloudflare R2
(Direct Presigned Upload)")]
        AIProvider[("OpenAI API / Socratic Fallback")]
    end

    Browser -- "HTTP / React 19" --> NextServer
    Browser -- "RESTful API (Bearer JWT)" --> API
    Browser -- "PUT Video Files (Presigned URL)" --> CloudS3
    Hikari --> PostgreSQL
    PrismaClient -- "Direct Read-Only / SSR Queries" --> PostgreSQL
    Modules -- "Generative AI API" --> AIProvider
```

---

## 3. Phân Tầng Công Nghệ (Technology Stack)

| Tầng hệ thống | Công nghệ sử dụng | Vai trò & Mục đích |
| :--- | :--- | :--- |
| **Frontend Framework** | **Next.js 16.4 (Turbopack)** | Server-side rendering (SSR), Client routing, Static generation |
| **Giao diện (UI)** | **React 19 + Tailwind CSS v4** | Hệ thống component chuẩn K-12 DMKLab, micro-interactions |
| **Frontend ORM** | **Prisma 6.4.0** | Hỗ trợ Server Actions & Route Handlers truy vấn trực tiếp DB |
| **Backend Framework** | **Java 23 + Spring Boot 3.3.4** | Tầng nghiệp vụ trung tâm (Business Logic & Authorization) |
| **Kiến trúc Backend**| **Modular Monolith** | Chia module rành mạch theo ngữ cảnh (Bounded Contexts) |
| **ORM Backend** | **Spring Data JPA / Hibernate** | Quản lý vòng đời Entity, Caching, Batch Fetching chống N+1 |
| **Database** | **PostgreSQL 17** | Cơ sở dữ liệu quan hệ ACID, hỗ trợ UUID gen_random_uuid() |
| **Migration** | **Flyway 10.x** | Quản lý phiên bản schema tự động (`V1`, `V2`, `V3`) |
| **Xác thực (Auth)** | **Spring Security + JJWT 0.12.6**| Stateless JWT token mã hóa thuật toán **HMAC-SHA512** |
| **Mật khẩu** | **BCrypt** | Mã băm mật khẩu 1 chiều, độ an toàn cao (Cost factor 10) |
| **Video & Streaming** | **HTML5 + WebVTT** | Phát video, phụ đề CC song ngữ, kiểm soát playback speed (0.5x - 2x) |
| **Tài liệu API** | **SpringDoc OpenAPI 3.0** | Swagger UI tương tác trực tiếp (`/swagger-ui.html`) |

---

## 4. Kiến Trúc Bảng Điều Khiển Đa Vai Trò (Multi-Role Dashboard)

Hệ thống cung cấp 2 phương thức truy cập Bảng điều khiển:
1. **Truy cập nhanh trong ứng dụng (`SPA ActiveView`)**: Nút **"Bảng Điều Khiển"** ngay trên thanh Header cho phép chuyển đổi tức thì không cần tải lại trang.
2. **Đường dẫn riêng biệt (`/dashboard`)**: Route Next.js độc lập [http://localhost:3000/dashboard](http://localhost:3000/dashboard) hỗ trợ đầy đủ 4 chế độ hiển thị theo vai trò người dùng (RBAC):

```mermaid
graph LR
    User([Người dùng đăng nhập]) --> CheckRole{Vai trò người dùng?}
    CheckRole -- "STUDENT" --> StudentDash["Bảng Điều Khiển Học Viên:
    - Khóa học đã ghi danh
    - Tiếp tục bài giảng đang dở
    - Streak học tập & Điểm năng lượng
    - Hệ thống huy hiệu Tinh Thông"]
    CheckRole -- "TEACHER" --> TeacherDash["Bảng Điều Khiển Giáo Viên:
    - Quản lý học sinh Lớp 5A1
    - Theo dõi tiến độ hoàn thành bài
    - Giao bài tập & nhắc nhở học viên"]
    CheckRole -- "PARENT" --> ParentDash["Cổng Thông Tin Phụ Huynh:
    - Giám sát học viên liên kết (Trần Văn An)
    - Tổng hợp giờ học trong tuần
    - Lịch sử làm bài trắc nghiệm"]
    CheckRole -- "ADMIN" --> AdminDash["Cổng Quản Trị Hệ Thống:
    - Báo cáo số liệu toàn diện (KPIs)
    - Phân quyền & Khóa tài khoản (RBAC)
    - Quản lý nội dung bài học & Xuất bản
    - Cấp S3 Presigned URL
    - Nhật ký kiểm toán hệ thống (Audit Logs)"]
```

---

## 5. Cơ Chế Tích Hợp Dual-ORM (Spring Data JPA & Prisma)

Dự án áp dụng mô hình **Dual-ORM chuyên nghiệp**:

1. **Spring Data JPA (Master Write & Core Business Engine)**:
   * Chịu trách nhiệm toàn quyền đối với các luồng ghi dữ liệu phức tạp: chấm điểm tự động, tính streak, trừ quota AI, mã hóa mật khẩu, ghi nhật ký kiểm toán (Audit Log).
   * Schema database được đồng bộ và kiểm soát thông qua **Flyway Migration**.

2. **Prisma ORM (High-Performance Client & Next.js Server Side)**:
   * Tọa lạc tại `education-frontend/prisma/schema.prisma`.
   * Sử dụng lệnh `npx prisma db pull` để tự động đọc toàn bộ cấu trúc bảng từ PostgreSQL `learning_db`.
   * Cung cấp **Singleton Client** `education-frontend/src/lib/prisma.ts` cho truy vấn phía máy chủ. Endpoint kiểm tra Prisma công khai đã được gỡ bỏ.

---

## 6. Mô Hình Bảo Mật & Phân Quyền (RBAC + Audit Logging)

### Ma Trận Phân Quyền (RBAC Matrix)

| Chức năng / API Endpoint | STUDENT | TEACHER | PARENT | ADMIN |
| :--- | :---: | :---: | :---: | :---: |
| Xem danh mục khối lớp, môn học, bài giảng | ✅ | ✅ | ✅ | ✅ |
| Xem video bài học & Tải phụ đề WebVTT | ✅ | ✅ | ✅ | ✅ |
| Gửi Heartbeat lưu vị trí video | ✅ | ✅ | ❌ | ✅ |
| Làm bài trắc nghiệm & Nhận điểm năng lượng | ✅ | ❌ | ❌ | ✅ |
| Chat với Gia sư Socratic Khanmigo (Quota 30/ngày)| ✅ | ✅ | ❌ | ✅ |
| Quản lý lớp học & Phân công bài tập | ❌ | ✅ | ❌ | ✅ |
| Giám sát tiến độ học tập của con cái | ❌ | ❌ | ✅ | ✅ |
| Tạo / Cập nhật / Xuất bản bài giảng | ❌ | ✅ | ❌ | ✅ |
| Bật / Tắt trạng thái tài khoản người dùng | ❌ | ❌ | ❌ | ✅ |
| Xem nhật ký kiểm toán hệ thống (Audit Logs) | ❌ | ❌ | ❌ | ✅ |
| Cấp Presigned S3 Upload URL | ❌ | ✅ | ❌ | ✅ |

### Cơ Chế Ghi Nhật Ký Kiểm Toán (Audit Logging)
Mọi tác vụ nhạy cảm (Đổi trạng thái tài khoản, Cấp URL tải lên, Đổi mật khẩu) đều được `AuditService` ghi nhận vào bảng `audit_logs` bao gồm:
* `user_id`: ID người thực hiện
* `action`: Tên hành động (`USER_STATUS_CHANGE`, `GENERATE_UPLOAD_URL`,...)
* `resource_type` & `resource_id`: Đối tượng tác động
* `details`: Chi tiết thay đổi trước và sau
* `ip_address` & `created_at`: Địa chỉ IP và thời điểm thực hiện

---

## 7. Luồng Nghiệp Vụ Trọng Yếu

### 7.1. Video Streaming & Đồng Bộ Tiến Độ (Heartbeat Sync)
```mermaid
sequenceDiagram
    autonumber
    actor HọcViên as Học Viên (Browser)
    participant Player as HTML5 Video Player
    participant Backend as Spring Boot (/progress)
    participant DB as PostgreSQL (learning_progress)

    HọcViên ->> Player: Bấm xem video bài học
    Player ->> Backend: GET /api/v1/lessons/{id}/progress
    Backend ->> DB: Query vị trí xem gần nhất
    DB -->> Backend: Trả về position_seconds (VD: 180s)
    Backend -->> Player: JSON { positionSeconds: 180, isCompleted: false }
    Player ->> Player: Tự động tua đến giây thứ 180

    loop Mỗi 10-15 giây khi đang phát
        Player ->> Backend: PUT /api/v1/lessons/{id}/progress { positionSeconds: 195 }
        Backend ->> DB: UPSERT learning_progress
    end

    Player ->> Backend: Video kết thúc (>90% thời lượng)
    Backend ->> DB: Cập nhật is_completed = true, mastery_level = 'PROFICIENT'
    Backend -->> Player: Trả về trạng thái hoàn thành & Cấp +50 Điểm năng lượng
```

### 7.2. Gia Sư AI (OpenAI gpt-4o-mini + Kho Tri Thức Theo Chủ Đề)
Backend gọi OpenAI trực tiếp; khóa API không bao giờ xuống trình duyệt. Thiếu `OPENAI_API_KEY`, OpenAI lỗi, hoặc chạm trần `AI_MONTHLY_BUDGET_USD` thì tự chuyển sang bộ máy trả lời viết sẵn (`engine: "FALLBACK"` trong phản hồi).

```mermaid
sequenceDiagram
    autonumber
    actor HọcViên as Học Viên
    participant Bot as DMK AI UI
    participant AIService as Spring Boot (AiService)
    participant DB as PostgreSQL
    participant OpenAI as OpenAI API

    HọcViên ->> Bot: "Làm hộ em bài toán 1/2 + 1/3"
    Bot ->> AIService: POST /api/v1/ai/learning/chat (mode, gradeLevel, lessonId?)
    AIService ->> DB: Khóa theo user, đếm tin nhắn trong ngày (giờ VN), lưu câu hỏi đã che SĐT/CCCD/email
    alt Quota >= 30 câu / ngày
        AIService -->> Bot: 429 + Retry-After (đến 0h giờ Việt Nam)
    else Còn Quota
        AIService ->> DB: Tìm đoạn tài liệu trong đúng chủ đề (bài / môn / tài liệu chung, cùng khối lớp)
        AIService ->> OpenAI: Embedding câu hỏi (text-embedding-3-small) → xếp hạng cosine
        AIService ->> OpenAI: Chat Completions (gpt-4o-mini, JSON): quy tắc chế độ + chủ đề + tài liệu + 10 tin gần nhất
        Note over AIService: Không giữ kết nối DB trong lúc chờ OpenAI.<br/>Trích dẫn chỉ lấy từ tài liệu thật trong kho.
        AIService ->> DB: Lưu câu trả lời (tokens_used thật) + ai_usage_log (chi phí USD)
        AIService -->> Bot: reply, gợi ý từng bước, quiz, trích dẫn, engine, model, quota còn lại
    end
```

**Kho tri thức AI** (`/api/v1/admin/knowledge`, chỉ ADMIN): nạp PDF có chữ / .txt / .md (≤ 10 MB) gắn với môn học hoặc khối lớp, hoặc đồng bộ tiêu đề + mô tả của các bài đã xuất bản (không đưa đáp án trắc nghiệm vào). Tài liệu được cắt đoạn ~1000 ký tự, vector hóa và lưu ở `knowledge_documents` / `knowledge_chunks` (vector dạng BYTEA, tính cosine trong Java). Chưa có khóa OpenAI thì vẫn tìm được theo từ khóa (khớp cả khi gõ không dấu); bấm "Vector hóa" sau khi thêm khóa.

### 7.3. Tải Lên Media Trực Tiếp Lên Cloudinary (Signed Upload)
Mặc định `STORAGE_PROVIDER=cloudinary`. Đặt `STORAGE_PROVIDER=r2` để quay lại luồng Presigned URL của Cloudflare R2 (trình duyệt `PUT` thẳng lên R2).

```mermaid
sequenceDiagram
    autonumber
    actor Admin as Quản Trị
    participant Browser as Admin Dashboard UI
    participant Backend as Spring Boot (/admin/media)
    participant CDN as Cloudinary

    Admin ->> Browser: Chọn tệp (video / ảnh / PDF)
    Browser ->> Backend: POST /api/v1/admin/media/upload-url { filename, contentType, fileSizeBytes }
    Backend ->> Backend: UploadPolicy kiểm tra đuôi, MIME, dung lượng; ký public_id + timestamp bằng API secret
    Backend -->> Browser: { uploadUrl, uploadMethod: "POST_FORM", formFields: { api_key, timestamp, public_id, signature } }
    Browser ->> CDN: POST multipart/form-data (file + formFields), không qua backend
    CDN -->> Browser: 200 { secure_url, public_id, bytes }
```

Giới hạn mặc định: video 100 MB, ảnh 10 MB, PDF 10 MB (đổi qua `UPLOAD_MAX_*_BYTES`). Chữ ký có hiệu lực 1 giờ; API secret chỉ nằm ở backend.

---

## 8. Cơ Sở Dữ Liệu & Sơ Đồ Thực Thể Quan Hệ (PostgreSQL ERD)

```mermaid
erDiagram
    users ||--o{ learning_progress : tracks
    users ||--o{ chat_sessions : initiates
    users ||--o{ audit_logs : generates
    users ||--o{ user_relations : relates

    grades ||--o{ subjects : contains
    subjects ||--o{ lessons : contains
    lessons ||--o{ quiz_questions : includes
    lessons ||--o{ learning_progress : logs
    chat_sessions ||--o{ chat_messages : includes

    users {
        uuid id PK
        varchar username UK
        varchar email UK
        varchar password_hash
        varchar full_name
        varchar role
        int energy_points
        int streak_days
        boolean is_active
        timestamptz created_at
    }

    grades {
        uuid id PK
        varchar name
        varchar code UK
        varchar level
        int display_order
    }

    subjects {
        uuid id PK
        uuid grade_id FK
        varchar name
        varchar code
        varchar color
        varchar icon
    }

    lessons {
        uuid id PK
        uuid subject_id FK
        varchar title
        text description
        varchar video_url
        int video_duration_seconds
        boolean is_published
    }

    quiz_questions {
        uuid id PK
        uuid lesson_id FK
        text question
        varchar option_a
        varchar option_b
        varchar option_c
        varchar option_d
        varchar correct_answer
        text explanation
    }

    learning_progress {
        uuid id PK
        uuid user_id FK
        uuid lesson_id FK
        int position_seconds
        boolean is_completed
        varchar mastery_level
        timestamptz last_accessed_at
    }

    chat_sessions {
        uuid id PK
        uuid user_id FK
        varchar session_type
        timestamptz created_at
    }

    chat_messages {
        uuid id PK
        uuid session_id FK
        varchar sender_role
        text content
        int tokens_used
    }

    audit_logs {
        uuid id PK
        uuid user_id FK
        varchar action
        varchar resource_type
        varchar resource_id
        text details
        varchar ip_address
        timestamptz created_at
    }
```

---

## 9. Danh Mục RESTful API Endpoints

Toàn bộ các endpoints đều được tài liệu hóa trực tiếp qua Swagger UI: [http://localhost:8080/swagger-ui.html](http://localhost:8080/swagger-ui.html)

### Nhóm Xác Thực & Hồ Sơ (`/api/v1/auth`)
* `POST /api/v1/auth/login`: Đăng nhập, nhận JWT Token (HMAC-SHA512).
* `POST /api/v1/auth/register`: Đăng ký tài khoản (Học sinh, Giáo viên, Phụ huynh).
* `GET /api/v1/auth/me`: Kiểm tra thông tin phiên đăng nhập qua Bearer Token.
* `PUT /api/v1/auth/profile`: Cập nhật thông tin cá nhân, bio, avatar.
* `POST /api/v1/auth/change-password`: Đổi mật khẩu tài khoản.

### Nhóm Học Liệu & Khối Lớp (`/api/v1/grades`, `/subjects`, `/lessons`)
* `GET /api/v1/grades`: Lấy danh sách 12 khối lớp K-12.
* `GET /api/v1/grades/{gradeId}/subjects`: Lấy môn học theo khối lớp.
* `GET /api/v1/subjects/{subjectId}/lessons`: Lấy bài học theo môn học.
* `GET /api/v1/lessons/{lessonId}`: Chi tiết bài học, video URL, phụ đề.
* `GET /api/v1/lessons/{lessonId}/quiz`: Lấy câu hỏi trắc nghiệm kiểm tra độ tinh thông.

### Nhóm Tiến Độ Học Tập & Chấm Điểm (`/api/v1/lessons`, `/quiz`)
* `PUT /api/v1/lessons/{lessonId}/progress`: Nhận heartbeat cập nhật vị trí video.
* `GET /api/v1/lessons/{lessonId}/progress`: Lấy vị trí xem video gần nhất.
* `GET /api/v1/progress/summary`: Thống kê bài học đã xong, streak, điểm năng lượng.
* `POST /api/v1/lessons/{lessonId}/quiz/submit`: Chấm điểm tự động và cấp điểm năng lượng.

### Nhóm Trí Tuệ Nhân Tạo Socratic (`/api/v1/ai`)
* `POST /api/v1/ai/learning/chat`: Gia sư AI 5 chế độ (gpt-4o-mini + kho tri thức theo chủ đề; quota 30 câu/ngày).
* `POST /api/v1/ai/admin/chat`: Trợ lý thông minh hỗ trợ giáo viên và quản trị viên (dùng cả kho tri thức).
* `GET /api/v1/ai/sessions/{sessionId}/history`: Xem lại lịch sử các câu hỏi trong phiên.

### Nhóm Kho Tri Thức AI (`/api/v1/admin/knowledge`, chỉ ADMIN)
* `GET /documents`, `POST /documents` (multipart: `file`, `title?`, `subjectId?`, `gradeLevel?`), `DELETE /documents/{id}`.
* `GET /topics`: Danh sách môn học theo khối lớp để gắn tài liệu.
* `POST /sync-lessons`: Đồng bộ bài học đã xuất bản vào kho. `POST /reindex`: Vector hóa các đoạn còn thiếu.

### Nhóm Quản Trị Hệ Thống (`/api/v1/admin`)
* `GET /api/v1/admin/reports/overview`: Báo cáo số liệu KPIs, trạng thái JVM và HikariCP Pool.
* `GET /api/v1/admin/users`: Danh sách người dùng theo phân quyền RBAC.
* `PATCH /api/v1/admin/users/{userId}/status`: Bật / Tắt trạng thái hoạt động tài khoản.
* `GET /api/v1/admin/audit-logs`: Truy xuất nhật ký kiểm toán hệ thống.
* `POST /api/v1/admin/media/upload-url`: Cấp S3 Presigned URL để upload file video.

---

## 10. Hướng Dẫn Cài Đặt & Vận Hành

### Yêu cầu môi trường
* **Java**: OpenJDK 21 hoặc Java 23
* **Node.js**: Node.js 20 LTS trở lên & npm 10+
* **PostgreSQL**: PostgreSQL 16 hoặc 17 chạy tại cổng `5432`

### Bước 1: Khởi tạo Cơ sở dữ liệu
```sql
CREATE DATABASE learning_db;
```
*(Flyway sẽ tự động chạy các script migration `V1`, `V2`, `V3` ngay khi backend khởi động)*.

### Bước 2: Chạy Backend Spring Boot
```bash
cd education-backend
mvn spring-boot:run
```
* Backend lắng nghe tại: `http://localhost:8080`
* Swagger UI tương tác: `http://localhost:8080/swagger-ui.html`

### Bước 3: Chạy Frontend Next.js
```bash
cd education-frontend
npm install
npx prisma generate
npm run dev
```
* Trang chủ ứng dụng: `http://localhost:3000`
* Bảng điều khiển đa vai trò: `http://localhost:3000/dashboard`

### Danh sách tài khoản thử nghiệm có sẵn
Các tài khoản seed còn dùng mật khẩu mẫu đã bị vô hiệu hóa tại migration V5. Xem hướng dẫn tạo tài khoản quản trị thật trong `WALKTHROUGH.md`.

| Tên đăng nhập | Vai trò | Tên hiển thị | Ghi chú |
| :--- | :--- | :--- | :--- |
| **`admin`** | `ADMIN` | Quản Trị Viên Hệ Thống | Toàn quyền quản trị, kiểm toán, cấp URL S3 |
| **`teacher_mai`** | `TEACHER` | Cô Nguyễn Thị Mai | Quản lý lớp 5A1, tạo bài giảng, phân công |
| **`student_an`** | `STUDENT` | Trần Văn An | 2,500 điểm năng lượng, chuỗi học 7 ngày |

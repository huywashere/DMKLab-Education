"""Generate the editable diagrams.net architecture map from current services."""

from datetime import datetime, timezone
from pathlib import Path
import xml.etree.ElementTree as ET


OUT = Path(__file__).with_name("DMKLab-System-Architecture.drawio")
root = ET.Element("mxfile", host="app.diagrams.net", modified=datetime.now(timezone.utc).isoformat(), agent="Codex", version="24.7.17", type="device")


def page(name, width=2200, height=1350):
    diagram = ET.SubElement(root, "diagram", id=name.lower().replace(" ", "-"), name=name)
    model = ET.SubElement(diagram, "mxGraphModel", dx="1600", dy="900", grid="1", gridSize="10", guides="1", tooltips="1", connect="1", arrows="1", fold="1", page="1", pageScale="1", pageWidth=str(width), pageHeight=str(height), math="0", shadow="0")
    layer = ET.SubElement(model, "root")
    ET.SubElement(layer, "mxCell", id="0")
    ET.SubElement(layer, "mxCell", id="1", parent="0")
    return layer


def box(layer, ident, label, x, y, w, h, fill="#FFFFFF", stroke="#CBD5E1", font=18, bold=False, rounded=True):
    font_color = "#FFFFFF" if fill == "#0A2540" else "#14283D"
    style = f"rounded={int(rounded)};whiteSpace=wrap;html=1;fillColor={fill};strokeColor={stroke};strokeWidth=2;fontColor={font_color};fontSize={font};fontStyle={1 if bold else 0};align=center;verticalAlign=middle;spacing=12;"
    cell = ET.SubElement(layer, "mxCell", id=ident, value=label, style=style, vertex="1", parent="1")
    ET.SubElement(cell, "mxGeometry", x=str(x), y=str(y), width=str(w), height=str(h), **{"as": "geometry"})
    return ident


def edge(layer, ident, source, target, label="", color="#64748B", dashed=False):
    style = f"edgeStyle=orthogonalEdgeStyle;rounded=1;orthogonalLoop=1;jettySize=auto;html=1;endArrow=block;endFill=1;strokeColor={color};strokeWidth=2;dashed={int(dashed)};fontSize=14;fontColor=#334155;labelBackgroundColor=#FFFFFF;"
    cell = ET.SubElement(layer, "mxCell", id=ident, value=label, style=style, edge="1", parent="1", source=source, target=target)
    ET.SubElement(cell, "mxGeometry", relative="1", **{"as": "geometry"})


blue, mint, purple, amber, gray = "#DBEAFE", "#D1FAE5", "#EDE9FE", "#FEF3C7", "#F1F5F9"

p = page("01 - Toan canh")
box(p, "title", "DMKLab Education | Kiến trúc hệ thống hiện tại", 60, 35, 2080, 70, "#0A2540", "#0A2540", 30, True)
box(p, "client", "Người học · Giáo viên · Phụ huynh · Quản trị viên<br>Trình duyệt / thiết bị di động", 60, 180, 360, 125, blue, font=19, bold=True)
box(p, "next", "Frontend · Next.js 16 / React 19<br>App Router · UI · cổng 3000", 520, 175, 390, 135, blue, font=19, bold=True)
box(p, "spring", "Backend · Spring Boot 3.3.4 / Java 21<br>REST API · JWT/RBAC · cổng 8080", 1050, 165, 520, 155, mint, font=20, bold=True)
box(p, "live", "Live gateway · Go<br>WebSocket heartbeat · 8087", 520, 410, 390, 120, purple, font=18, bold=True)
box(p, "ai", "AI streaming proxy · Go<br>SSE · prompt cache · 8086", 1050, 410, 520, 120, purple, font=18, bold=True)
box(p, "ai_service", "AI service · Python / FastAPI<br>Chat · history · feedback · SSE · 8000", 1050, 570, 520, 120, purple, font=18, bold=True)
box(p, "worker", "Video worker · Go / FFmpeg<br>HLS transcoding · 8085", 1660, 410, 430, 120, purple, font=18, bold=True)
box(p, "pg", "PostgreSQL 16 + pgvector<br>learning_db · Flyway / JPA", 230, 750, 390, 135, amber, font=18, bold=True)
box(p, "redis", "Redis 7<br>cache · rate limit · hàng đợi", 745, 750, 390, 135, amber, font=18, bold=True)
box(p, "storage", "Object storage<br>MinIO cục bộ / Cloudflare R2", 1260, 750, 390, 135, amber, font=18, bold=True)
box(p, "openai", "AI providers<br>Gemini · Groq · OpenAI", 1775, 750, 310, 135, gray, font=18, bold=True)
box(p, "note", "Nét đứt = luồng nội bộ hoặc cấu hình tùy chọn. Compose dùng MinIO cục bộ, có cấu hình R2 cho môi trường triển khai.", 120, 1050, 1960, 85, gray, font=16)
for i, a, b, label, dash in [
    (1,"client","next","HTTPS",False),(2,"client","spring","REST / Bearer JWT",False),
    (3,"client","live","WebSocket",False),(4,"client","ai_service","AI REST / SSE",False),
    (5,"spring","pg","JPA / SQL",False),
    (6,"spring","redis","cache / queue",False),(7,"spring","storage","media",False),
    (8,"live","redis","heartbeat",False),(9,"ai_service","openai","completion",False),
    (10,"worker","storage","HLS output",False),(11,"ai_service","pg","history",False),
    (12,"ai_service","redis","cache / quota",False),
]: edge(p,f"e{i}",a,b,label,dashed=dash)

p = page("02 - Backend va bao mat")
box(p, "title", "Backend modular monolith | lớp bảo mật và dữ liệu", 60, 35, 2080, 70, "#0A2540", "#0A2540", 30, True)
box(p, "entry", "REST controllers · /api/v1", 780, 170, 640, 95, blue, font=22, bold=True)
box(p, "security", "Spring Security · JWT · RBAC<br>CORS theo origin · rate limit · internal API key", 660, 325, 880, 120, mint, font=21, bold=True)
modules = [
    ("identity","Identity & Auth<br>đăng ký / đăng nhập / hồ sơ",80,570),
    ("academics","Academics<br>lớp / môn / khóa học",500,570),
    ("content","Content & Media<br>bài học / video",920,570),
    ("progress","Progress<br>heartbeat / tiến độ",1340,570),
    ("assessment","Assessment<br>quiz / kết quả",80,775),
    ("ai","AI tutor ở FastAPI<br>phiên chat / quota",500,775),
    ("audit","Audit<br>nhật ký hoạt động",920,775),
    ("admin","Admin & Platform<br>quản trị / vận hành",1340,775),
]
for ident,label,x,y in modules: box(p,ident,label,x,y,360,125,purple,font=18,bold=True)
box(p,"db","PostgreSQL 16 + pgvector<br>Flyway migrations V1–V10 · Spring Data JPA",320,1080,710,130,amber,font=19,bold=True)
box(p,"cache","Redis 7<br>cache · rate limit · hàng đợi",1170,1080,710,130,amber,font=19,bold=True)
edge(p,"b1","entry","security","request")
for i,(ident,_,_,_) in enumerate(modules): edge(p,f"b{i+2}","security",ident)
edge(p,"bd","identity","db","entity data")
edge(p,"bc","progress","cache","buffer")

p = page("03 - Luong nghiep vu")
box(p,"title","Luồng nghiệp vụ chính | đọc từ trái sang phải",60,35,2080,70,"#0A2540","#0A2540",30,True)
flows = [
    ("auth","1 · Đăng nhập & phân quyền",170,["Trình duyệt","Spring Auth API","JWT + vai trò","API có quyền truy cập"],blue),
    ("media","2 · Tải lên và xử lý video",445,["Giáo viên upload","Storage MinIO / R2","Redis queue → Go worker","HLS + callback nội bộ"],purple),
    ("study","3 · Học bài và lưu tiến độ",720,["Trình phát bài học","WebSocket live gateway","Redis buffer","Batch sync → Spring → PG"],mint),
    ("tutor","4 · Gia sư AI",995,["Học viên hỏi","FastAPI: JWT / quota","DB + Redis / SSE","Gemini · Groq · OpenAI"],amber),
]
for key,label,y,steps,color in flows:
    box(p,key+"label",label,60,y,370,95,"#0A2540","#0A2540",20,True)
    ids=[]
    for i,step in enumerate(steps): ids.append(box(p,f"{key}{i}",step,485+i*410,y,340,95,color,font=18,bold=True))
    for i in range(3): edge(p,f"{key}e{i}",ids[i],ids[i+1])
box(p,"legend","Bảo vệ: Bearer JWT ở API người dùng; X-Internal-Api-Key ở batch sync và transcode callback; dữ liệu chính nằm trong PostgreSQL.",100,1210,2000,80,gray,font=17)

p = page("04 - Du lieu PostgreSQL")
box(p,"title","Dữ liệu quan hệ | 10 bảng trong Flyway V1",60,35,2080,70,"#0A2540","#0A2540",30,True)
tables = [
    ("users","users · tài khoản / vai trò",100,190),
    ("relations","user_relations · quan hệ người dùng",760,190),
    ("grades","grades · lớp học",1420,190),
    ("subjects","subjects · môn học",100,445),
    ("lessons","lessons · bài học / media",760,445),
    ("questions","quiz_questions · câu hỏi",1420,445),
    ("progress","learning_progress · tiến độ",100,700),
    ("sessions","chat_sessions · phiên AI",760,700),
    ("messages","chat_messages · tin nhắn AI",1420,700),
    ("audit","audit_logs · nhật ký",760,955),
]
for ident,label,x,y in tables: box(p,ident,label,x,y,570,125,amber,font=20,bold=True)
for i,a,b in [(1,"users","relations"),(2,"grades","subjects"),(3,"subjects","lessons"),(4,"lessons","questions"),(5,"users","progress"),(6,"lessons","progress"),(7,"users","sessions"),(8,"sessions","messages"),(9,"users","audit")]: edge(p,f"d{i}",a,b)
box(p,"dbnote","Quan hệ tham chiếu rút gọn để dễ đọc. Schema chính xác: education-backend/src/main/resources/db/migration/V1__initial_schema.sql; V2–V5 bổ sung dữ liệu, trường hồ sơ, chỉ mục và vô hiệu hóa mật khẩu seed.",100,1170,1900,100,gray,font=16)

p = page("05 - Trien khai va CI")
box(p,"title","Triển khai cục bộ và kiểm thử tự động",60,35,2080,70,"#0A2540","#0A2540",30,True)
box(p,"source","Git repository<br>frontend · backend · FastAPI · 3 dịch vụ Go",110,230,480,130,blue,font=21,bold=True)
box(p,"ci","GitHub Actions<br>Maven test / JAR · pnpm format / lint / build",800,230,600,130,purple,font=20,bold=True)
box(p,"compose","Docker Compose<br>14 services (bản local)",1570,230,480,130,mint,font=21,bold=True)
box(p,"web","Frontend :3000<br>Next.js / Node.js",100,620,430,125,blue,font=20,bold=True)
box(p,"api","Backend :8080<br>Spring Boot / Java",600,620,430,125,mint,font=20,bold=True)
box(p,"go","FastAPI :8000 + Go :8085 / :8086 / :8087<br>AI service · worker · proxy · live",1100,620,580,125,purple,font=20,bold=True)
box(p,"state","Stateful services<br>PostgreSQL :5432 · Redis :6379 · MinIO :9000",1740,620,390,125,amber,font=18,bold=True)
box(p,"config","Cấu hình môi trường: JWT_SECRET · INTERNAL_API_KEY · APP_CORS_ALLOWED_ORIGINS · STORAGE_PROVIDER · AI_PROVIDER. R2 và các AI provider là tích hợp bên ngoài, phụ thuộc cấu hình.",130,1000,1940,140,gray,font=18)
edge(p,"c1","source","ci","push / PR")
edge(p,"c2","source","compose","Dockerfiles")
for i,target in enumerate(["web","api","go","state"]): edge(p,f"c{i+3}","compose",target)


def feature_page(name, title, groups):
    layer = page(name)
    box(layer,"title",title,60,35,2080,70,"#0A2540","#0A2540",30,True)
    for index,(heading,items,status) in enumerate(groups):
        col,row=index%2,index//2
        x,y=80+col*1060,155+row*270
        color=mint if status=="API" else amber if status=="HỖN HỢP" else gray
        box(layer,f"h{index}",f"{heading} · {status}",x,y,980,65,color,font=21,bold=True)
        box(layer,f"v{index}",items,x,y+75,980,150,"#FFFFFF",font=18)
    return layer


feature_page("06 - Chuc nang cong khai", "Chức năng công khai, tài khoản và học viên", [
    ("Trang công khai", "Trang chủ, giới thiệu, bài viết, liên hệ, sitemap và robots. Bài viết là nội dung mẫu trong frontend; liên hệ có POST /public/contact.", "HỖN HỢP"),
    ("Tài khoản", "Đăng ký, đăng nhập, xem/sửa hồ sơ, đổi mật khẩu, đăng xuất. Spring Auth API, JWT và Redis blacklist. Hồ sơ có giao diện huy hiệu mẫu.", "HỖN HỢP"),
    ("Khám phá bài học", "Danh sách lớp, môn, bài học gần đây, nội dung bài học, câu hỏi quiz. Frontend dùng API và có fallback dữ liệu MOCK khi API lỗi hoặc rỗng.", "HỖN HỢP"),
    ("Học và đánh giá", "Trình phát video, lưu/đọc tiến độ, tổng hợp tiến độ, nộp quiz và chấm điểm. Live gateway nhận heartbeat WebSocket, đồng bộ theo lô vào backend.", "API"),
    ("Gia sư AI", "FastAPI xử lý chat, lịch sử, feedback và SSE; PostgreSQL lưu phiên, Redis hỗ trợ cache/quota. AI provider phụ thuộc khóa Gemini, Groq hoặc OpenAI.", "HỖN HỢP"),
    ("Cá nhân hóa giao diện", "Bookmark, ngôn ngữ, theme, trợ năng và phím tắt ở frontend; nhiều trạng thái lưu trong trình duyệt, không phải dữ liệu tài khoản trên server.", "GIAO DIỆN"),
])

feature_page("07 - Chuc nang quan tri", "Chức năng quản trị và trạng thái triển khai", [
    ("Vận hành có API", "Báo cáo tổng quan, danh sách/lọc người dùng, khóa/mở tài khoản, thu hồi phiên, nhật ký audit, thống kê/mở khóa rate limit, thống kê/xóa cache.", "API"),
    ("Media có API", "Cấp presigned upload URL, kiểm tra storage, gửi yêu cầu transcode, callback nội bộ. Redis queue, Go worker, FFmpeg và MinIO/R2 xử lý video HLS.", "API"),
    ("Nội dung khóa học", "Trang quản trị có tab curriculum, bảng và form bài học. Backend hiện có GET lớp/môn/bài học/quiz; chưa có controller CRUD bài học được kiểm chứng.", "GIAO DIỆN"),
    ("Giáo viên và phụ huynh", "Trang quản trị có tab không gian giáo viên và cổng phụ huynh. Schema có user_relations; chưa thấy API riêng cho lớp học giáo viên hay theo dõi con.", "GIAO DIỆN"),
    ("An toàn và độ tin cậy", "Trang có tab bảo vệ dữ liệu, backup/rollback và các bảng chỉ số. Một số chỉ số/thao tác là dữ liệu minh họa; xác minh vận hành cần môi trường chạy thật.", "HỖN HỢP"),
    ("Chất lượng AI và trợ lý admin", "Trang có tab kiểm định AI và chat admin. POST /ai/admin/chat tồn tại; bộ benchmark chất lượng AI trên trang chủ yếu là giao diện minh họa.", "HỖN HỢP"),
])

feature_page("08 - API theo domain", "Bản đồ REST API /api/v1 theo domain", [
    ("Identity", "POST auth/register, auth/login, auth/change-password, auth/logout; GET auth/me; PUT auth/profile.", "API"),
    ("Academics + Content", "GET grades, grades/{id}/subjects, subjects/{id}/lessons, lessons/{id}, lessons/{id}/quiz, lessons/recent.", "API"),
    ("Progress + Assessment", "PUT/GET lessons/{id}/progress; GET progress/summary; POST lessons/{id}/quiz/submit; POST internal/progress/batch-sync.", "API"),
    ("AI + Public", "FastAPI: POST ai/learning/chat, ai/admin/chat, ai/messages/{id}/feedback; GET/POST ai/learning/chat/stream; GET ai/sessions/{id}/history. Spring: POST public/contact.", "API"),
    ("Admin users + reports", "GET admin/reports/overview, admin/users, admin/roles, admin/audit-logs; PATCH admin/users/{id}/status; POST revoke-sessions.", "API"),
    ("Admin media + ops", "POST upload-url, transcode/submit, transcode-callback; GET storage/status, ratelimit-stats, cache/stats; POST ratelimit/unblock, cache/clear.", "API"),
])

ET.indent(root, space="  ")
ET.ElementTree(root).write(OUT, encoding="utf-8", xml_declaration=True)
print(OUT)

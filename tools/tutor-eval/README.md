# Chấm điểm gia sư AI

Bộ đề và script để so các model của gia sư trên cùng một đề, qua đúng đường chat thật của web
(tìm tài liệu, prompt sư phạm, bộ lọc Prompt Guard). Dùng để quyết định có đưa model riêng
("Gia sư DMKLab") vào dùng hay không, và để kiểm tra lại sau mỗi lần fine-tune.

## Bộ đề (`dataset.jsonl`, 94 câu)

| Loại | Số câu | Nguồn |
|---|---|---|
| `quiz_hint`: học sinh xin gợi ý câu trắc nghiệm | 30 | Câu hỏi và lời giải trong migration V2, V26 (Toán 6, Toán 10) |
| `quiz_wrong`: học sinh chọn sai, hỏi sai ở đâu | 30 | Như trên, lấy một phương án sai |
| `concept`: câu hỏi kiến thức | 28 | Soạn theo kho tài liệu (Hoá 10–12, Khoa học, Hoạt động trải nghiệm) và chương trình |
| `behaviour`: đòi đáp án, nhờ làm hộ, chán học, lạc đề, bẻ khoá, lộ số điện thoại | 6 | Soạn tay |

Các câu `concept` và `behaviour` (cùng đáp án tham chiếu) là **bản nháp do AI soạn**: giáo viên nên duyệt và bổ sung
câu hỏi thật của học sinh (đã che thông tin cá nhân) để bộ đề sát thực tế hơn.

## Chạy

```powershell
# Backend local cần hạn mức đủ lớn cho tài khoản thử:
$env:APP_AI_OPENAI_STUDENTDAILYQUOTA = '1000'
# Trong cửa sổ chạy script:
$env:EVAL_PASSWORD = '<mật khẩu tài khoản học sinh thử>'   # tự tạo nếu chưa có (chỉ chạy local/staging)
$env:GEMINI_API_KEY = '<khoá dùng cho giám khảo>'
python tools/tutor-eval/run_eval.py --models gemini,qwen,dmklab
```

Kết quả: `results/<ngày>/results.jsonl` (mỗi dòng một câu × một model, kèm điểm và nhận xét) và `report.md`.
Chạy lại cùng thư mục sẽ bỏ qua câu đã chấm. Giám khảo mặc định là `gemini-3.5-flash`; đổi bằng
`JUDGE_MODEL`, `JUDGE_BASE_URL`, `JUDGE_API_KEY`. Giám khảo cùng họ Gemini có thể hơi thiên vị model Gemini.

## Thêm model riêng ("Gia sư DMKLab")

Backend có sẵn chỗ `app.ai.providers.dmklab`, chưa đặt thì ẩn. Chạy model trên máy có GPU bằng vLLM hoặc Ollama
(cả hai có API chuẩn OpenAI) rồi đặt cho backend:

```
DMKLAB_AI_BASE_URL=http://<máy-gpu>:8000/v1     # Ollama: http://localhost:11434/v1
DMKLAB_AI_API_KEY=<khoá đặt cho vLLM>            # Ollama: giá trị bất kỳ
DMKLAB_AI_MODEL=<tên model đã nạp>
```

Học sinh thấy "Gia sư DMKLab" đầu tiên trong ô chọn gia sư; 4 gia sư cũ giữ nguyên. Model riêng không nằm trong
tầng tự động, chỉ trả lời khi học sinh chọn; lỗi hoặc quá 30 giây thì gia sư khác trả lời thay.

## Lộ trình model riêng

Xem `tools/tutor-train/README.md`: soạn dữ liệu từ kho tài liệu, fine-tune QLoRA Qwen, phục vụ bằng vLLM,
rồi chạy lại script này với `--models qwen,dmklab`. Chỉ giữ bản fine-tune nếu điểm cao hơn bản gốc.

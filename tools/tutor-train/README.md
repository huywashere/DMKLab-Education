# Huấn luyện Gia sư DMKLab

Hai việc khác nhau, cần cả hai:

- **Biết tài liệu của web**: gia sư tra kho tài liệu mỗi lần trả lời (RAG). Không cần huấn luyện; tài liệu mới
  được nạp và vector hoá tự động. Fine-tune không thay được việc này: model không nhớ chính xác hàng nghìn trang.
- **Dạy giỏi, trả lời đa dạng, đúng định dạng**: fine-tune model nền (Qwen) trên hội thoại mẫu soạn từ chính kho
  tài liệu, ở cả 6 chế độ (gợi mở, giải thích theo lớp, luyện tập, chẩn đoán lỗi, giải bài, trích dẫn).

## 1. Xuất kho tài liệu

```powershell
$env:PGPASSWORD = '<mật khẩu DB>'; $env:PGCLIENTENCODING = 'UTF8'
psql -h <host> -p <port> -U <user> -d learning_platform -At -o chunks.jsonl -c "select json_build_object('id',c.id,'title',d.title,'content',c.content)::text from knowledge_chunks c join knowledge_documents d on d.id=c.document_id"
```

`chunks.jsonl` chứa nội dung sách: để ngoài repo, không commit.

## 2. Soạn dữ liệu (`make_dataset.py`, chỉ cần Python)

```powershell
$env:GROQ_API_KEY = '<khoá Groq>'
python tools/tutor-train/make_dataset.py --chunks chunks.jsonl --out train.jsonl --per-chunk 3
```

Mỗi đoạn tài liệu (bỏ đoạn dưới 300 ký tự):

1. Model soạn `openai/gpt-oss-120b` (Apache 2.0) viết 3 tình huống ở 3 chế độ khác nhau, có câu gõ tắt hoặc không dấu, câu đòi đáp án.
2. Script loại mẫu sai dạng (quiz không đủ 4 phương án, gợi mở mà lộ đáp án, không xưng thầy - em…).
3. Model đọc lại như giáo viên và loại mẫu sai kiến thức, tính sai, dịch thuật ngữ sai.

Chạy lại cùng lệnh sẽ làm tiếp từ đoạn chưa xong. Đổi model soạn bằng `GEN_BASE_URL`, `GEN_API_KEY`, `GEN_MODEL`;
chỉ dùng model mà giấy phép cho phép dùng đầu ra để huấn luyện (Gemini và OpenAI cấm).

Lưu ý:
- Kho hiện có khoảng 4 600 đoạn, tức khoảng 9 000 lượt gọi. Gói miễn phí của Groq giới hạn token mỗi ngày, nên chạy hết sẽ mất nhiều ngày.
- Lượt chạy này dùng chung hạn mức với gia sư Groq/Qwen và bộ lọc Prompt Guard đang chạy trên web. Nên dùng một khoá Groq riêng cho việc soạn dữ liệu.
- Lượt kiểm duyệt bằng máy vẫn có thể bỏ sót. Giáo viên nên đọc ngẫu nhiên khoảng 100 mẫu trong `train.jsonl` trước khi huấn luyện.

## 3. Huấn luyện (`train.py`, cần GPU NVIDIA)

```bash
pip install unsloth
python train.py --base <repo Qwen trên Hugging Face> --data train.jsonl --out dmklab-tutor --merge
```

QLoRA, chỉ học phần trả lời của gia sư. Cần bao nhiêu GPU:

| Model nền | GPU | Ghi chú |
|---|---|---|
| Qwen khoảng 27B (bản đã chọn) | 1 GPU 48 GB (A6000, L40S) hoặc 80 GB, thuê theo giờ | Vài giờ cho vài nghìn mẫu |
| Model nhỏ khoảng 8B trở xuống | Kaggle (miễn phí, T4 16 GB) | Để chạy thử quy trình; thêm `--max-len 2048` |

**Kaggle**:
- Miễn phí khoảng 30 giờ GPU mỗi tuần, mỗi phiên tối đa 12 giờ, card T4 16 GB hoặc P100.
- Riêng trọng số 4-bit của model 27B đã gần 16 GB, nên không còn chỗ để huấn luyện. Unsloth cũng chỉ dùng 1 GPU, nên 2 card T4 không cộng dồn được.
- Dùng Kaggle để thử toàn bộ quy trình với model nhỏ trước khi thuê GPU lớn.
- Cách chạy: tải `train.jsonl` lên làm Dataset của Kaggle, bật GPU T4 trong notebook, rồi chạy 2 lệnh trên.

## 4. Phục vụ và gắn vào web

Phục vụ bằng vLLM (API chuẩn OpenAI) trên máy GPU, rồi đặt cho backend:

```
DMKLAB_AI_BASE_URL=http://<máy-gpu>:8000/v1
DMKLAB_AI_API_KEY=<khoá đặt cho vLLM>
DMKLAB_AI_MODEL=<tên model trong vLLM>
```

"Gia sư DMKLab" hiện đầu tiên trong ô chọn gia sư; 4 gia sư cũ giữ nguyên và học sinh đổi tự do.

## 5. Chấm trước khi dùng

```powershell
python tools/tutor-eval/run_eval.py --models qwen,dmklab
```

Chỉ bật bản fine-tune nếu điểm cao hơn model gốc (xem `tools/tutor-eval/README.md`).

Chưa chạy thử `train.py` (máy này không có GPU); `make_dataset.py` đã chạy thử trên 5 đoạn tài liệu.

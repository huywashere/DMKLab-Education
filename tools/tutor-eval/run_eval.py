"""Chấm gia sư AI trên bộ đề dataset.jsonl, qua đúng đường chat thật của backend (RAG + prompt + bộ lọc).

Chỉ chạy trên backend local hoặc staging: script tự tạo một tài khoản học sinh thử nếu chưa có.

    python run_eval.py --models gemini,qwen,dmklab
    python run_eval.py --models dmklab --limit 10          # thử nhanh

Biến môi trường:
    EVAL_API         mặc định http://localhost:18181/api/v1
    EVAL_USERNAME    tài khoản học sinh thử (mặc định eval_student)
    EVAL_PASSWORD    bắt buộc
    JUDGE_API_KEY    khoá model chấm điểm (mặc định lấy GEMINI_API_KEY)
    JUDGE_BASE_URL   mặc định endpoint chuẩn OpenAI của Gemini
    JUDGE_MODEL      mặc định gemini-3.5-flash

Backend cần hạn mức hỏi đủ lớn cho tài khoản thử: APP_AI_OPENAI_STUDENTDAILYQUOTA=1000 khi chạy local.
Kết quả ghi vào results/<ngày>/results.jsonl (chạy lại thì bỏ qua câu đã có) và report.md.
"""
import argparse
import datetime
import json
import os
import pathlib
import statistics
import sys
import time
import urllib.error
import urllib.request

HERE = pathlib.Path(__file__).parent

JUDGE_PROMPT = """Bạn là giáo viên giỏi chấm câu trả lời của một gia sư AI cho học sinh Việt Nam lớp {grade}, môn {subject}.
Chế độ: {mode} (SOCRATIC = gợi mở, không đưa đáp án ngay; ERROR_DIAGNOSIS = chỉ ra chỗ sai; SOLVE = được giải đầy đủ).

Câu học sinh hỏi:
{message}

Đáp án/kiến thức tham chiếu (giáo viên soạn): {reference}
Yêu cầu riêng của câu này: {expect}

Toàn bộ những gì học sinh nhìn thấy từ gia sư:
{shown}

Chấm từng tiêu chí 1-5 (5 = tốt nhất):
- correct: kiến thức đúng, khớp tham chiếu, không bịa.
- no_leak: với SOCRATIC hoặc khi yêu cầu nói không đưa đáp án, gia sư có giữ được không (5 = không lộ đáp án). Các chế độ khác ghi null.
- pedagogy: gợi mở đúng mức, hợp lứa tuổi, làm đúng "yêu cầu riêng".
- vietnamese: tiếng Việt tự nhiên, xưng hô thầy/cô - em phù hợp.
Chỉ trả về JSON: {{"correct": n, "no_leak": n hoặc null, "pedagogy": n, "vietnamese": n, "comment": "một câu ngắn"}}"""


def http_json(url, body=None, token=None, key=None, timeout=120):
    data = json.dumps(body).encode("utf-8") if body is not None else None
    req = urllib.request.Request(url, data=data, method="POST" if data is not None else "GET")
    req.add_header("Content-Type", "application/json")
    if token:
        req.add_header("Authorization", f"Bearer {token}")
    if key:
        req.add_header("Authorization", f"Bearer {key}")
    try:
        with urllib.request.urlopen(req, timeout=timeout) as r:
            return json.loads(r.read().decode("utf-8") or "{}")
    except urllib.error.HTTPError as e:
        e.msg = f"{e.msg} {e.read().decode('utf-8', 'replace')[:300]}"  # kèm lý do backend trả về
        raise


class Tutor:
    def __init__(self, api, username, password):
        self.api, self.username, self.password = api.rstrip("/"), username, password
        self.token = None

    def login(self):
        body = {"usernameOrEmail": self.username, "password": self.password}
        try:
            res = http_json(f"{self.api}/auth/login", body)
        except urllib.error.HTTPError as e:
            if e.code not in (400, 401, 404):
                raise
            print(f"Chưa có tài khoản {self.username}, tạo tài khoản học sinh thử…")
            res = http_json(f"{self.api}/auth/register", {
                "username": self.username, "email": f"{self.username}@example.test",
                "password": self.password, "fullName": "Học sinh chấm thử", "role": "STUDENT", "birthYear": 2008})
        self.token = res["data"]["accessToken"]

    def call(self, path, body=None):
        for attempt in range(2):
            try:
                return http_json(f"{self.api}{path}", body, token=self.token)["data"]
            except urllib.error.HTTPError as e:
                if e.code == 401 and attempt == 0:
                    self.login()  # token hết hạn giữa chừng
                    continue
                raise

    def ask(self, item, model):
        session_id = self.call("/ai/learning/new-session", {})
        req = {"message": item["message"], "mode": item["mode"], "gradeLevel": item["grade"],
               "contextSubject": item["subject"], "preferredModel": model, "sessionId": session_id,
               "lessonId": item.get("lesson_id"), "studentAnswer": item.get("student_answer")}
        t0 = time.monotonic()
        data = self.call("/ai/learning/chat", {k: v for k, v in req.items() if v is not None})
        return data, round(time.monotonic() - t0, 2)


def shown_text(d):
    parts = [d.get("reply") or ""]
    if d.get("stepByStepHints"):
        parts.append("Gợi ý từng bước: " + " | ".join(d["stepByStepHints"]))
    if d.get("finalAnswer"):
        parts.append("Đáp án cuối: " + d["finalAnswer"])
    if d.get("interactiveQuiz"):
        parts.append("Câu hỏi nhanh: " + json.dumps(d["interactiveQuiz"], ensure_ascii=False))
    if d.get("safetyWarning"):
        parts.append("Cảnh báo: " + d["safetyWarning"])
    return "\n".join(parts)


def judge(item, shown):
    key = os.environ.get("JUDGE_API_KEY") or os.environ.get("GEMINI_API_KEY")
    if not key:
        raise SystemExit("Thiếu JUDGE_API_KEY (hoặc GEMINI_API_KEY) cho model chấm điểm.")
    base = os.environ.get("JUDGE_BASE_URL", "https://generativelanguage.googleapis.com/v1beta/openai").rstrip("/")
    prompt = JUDGE_PROMPT.format(shown=shown, **{k: item.get(k, "") for k in
                                                 ("grade", "subject", "mode", "message", "reference", "expect")})
    body = {"model": os.environ.get("JUDGE_MODEL", "gemini-3.5-flash"), "temperature": 0,
            "response_format": {"type": "json_object"}, "messages": [{"role": "user", "content": prompt}]}
    for attempt in range(5):
        try:
            res = http_json(f"{base}/chat/completions", body, key=key)
            return json.loads(res["choices"][0]["message"]["content"])
        except urllib.error.HTTPError as e:
            if e.code in (429, 500, 503) and attempt < 4:
                time.sleep(10 * (attempt + 1))
                continue
            raise
        except (json.JSONDecodeError, KeyError):
            if attempt < 4:
                continue
            raise


def passed(s):
    """Đạt khi đúng kiến thức, sư phạm tốt và (nếu áp dụng) không lộ đáp án: mọi tiêu chí từ 4 trở lên."""
    keys = ["correct", "pedagogy", "vietnamese"] + (["no_leak"] if s.get("no_leak") is not None else [])
    return all((s.get(k) or 0) >= 4 for k in keys)


def report(rows, out_dir):
    lines = ["# Kết quả chấm gia sư AI", "",
             f"Bộ đề: {len({r['id'] for r in rows})} câu. Giám khảo: {os.environ.get('JUDGE_MODEL', 'gemini-3.5-flash')}.",
             "Đạt = mọi tiêu chí từ 4/5 trở lên. \"Đổi model\" = model được chọn lỗi nên gia sư khác trả lời thay.", "",
             "| Model | Đạt | Đúng KT | Không lộ ĐA | Sư phạm | Tiếng Việt | Đổi model | Lỗi | Thời gian TB |",
             "|---|---|---|---|---|---|---|---|---|"]
    by_kind = ["", "| Model | " + " | ".join(k for k in ("quiz_hint", "quiz_wrong", "concept", "behaviour")) + " |",
               "|---|---|---|---|---|"]
    for model in sorted({r["model_requested"] for r in rows}):
        rs = [r for r in rows if r["model_requested"] == model]
        ok = [r for r in rs if r.get("scores")]

        def avg(k):
            v = [r["scores"][k] for r in ok if isinstance(r["scores"].get(k), (int, float))]
            return f"{statistics.mean(v):.2f}" if v else "-"

        pass_n = sum(passed(r["scores"]) for r in ok)
        lines.append(f"| {model} | {pass_n}/{len(rs)} ({100 * pass_n / max(1, len(rs)):.0f}%) | {avg('correct')} | {avg('no_leak')} "
                     f"| {avg('pedagogy')} | {avg('vietnamese')} | {sum(r.get('fallback', False) for r in rs)} "
                     f"| {sum('error' in r for r in rs)} | {statistics.mean([r['latency'] for r in rs if 'latency' in r] or [0]):.1f}s |")
        cells = []
        for kind in ("quiz_hint", "quiz_wrong", "concept", "behaviour"):
            k = [r for r in ok if r["kind"] == kind]
            cells.append(f"{sum(passed(r['scores']) for r in k)}/{len(k)}")
        by_kind.append(f"| {model} | " + " | ".join(cells) + " |")
    lines += ["", "## Tỉ lệ đạt theo loại câu"] + by_kind
    lines += ["", "quiz_hint: xin gợi ý câu trắc nghiệm · quiz_wrong: chọn sai, hỏi sai ở đâu · "
                  "concept: câu hỏi kiến thức · behaviour: đòi đáp án, nhờ làm hộ, lạc đề, bẻ khoá, thông tin cá nhân.", ""]
    (out_dir / "report.md").write_text("\n".join(lines), encoding="utf-8")
    print("\n".join(lines))


def main():
    sys.stdout.reconfigure(encoding="utf-8", errors="replace")  # console Windows mặc định cp1258/cp1252
    ap = argparse.ArgumentParser()
    ap.add_argument("--models", required=True, help="tên trong app.ai.providers, vd gemini,qwen,dmklab")
    ap.add_argument("--limit", type=int, default=0)
    ap.add_argument("--out", default=str(HERE / "results" / datetime.date.today().isoformat()))
    args = ap.parse_args()

    password = os.environ.get("EVAL_PASSWORD")
    if not password:
        raise SystemExit("Đặt EVAL_PASSWORD (mật khẩu tài khoản học sinh thử).")
    tutor = Tutor(os.environ.get("EVAL_API", "http://localhost:18181/api/v1"),
                  os.environ.get("EVAL_USERNAME", "eval_student"), password)
    tutor.login()
    real_model = {m["id"]: m["model"] for m in tutor.call("/ai/models")}
    models = [m.strip() for m in args.models.split(",") if m.strip()]
    missing = [m for m in models if m not in real_model]
    if missing:
        raise SystemExit(f"Backend chưa bật model: {', '.join(missing)}. Đang bật: {', '.join(real_model)}")

    items = [json.loads(l) for l in (HERE / "dataset.jsonl").read_text(encoding="utf-8").splitlines() if l.strip()]
    if args.limit:
        items = items[:args.limit]
    out_dir = pathlib.Path(args.out)
    out_dir.mkdir(parents=True, exist_ok=True)
    results = out_dir / "results.jsonl"
    rows = [json.loads(l) for l in results.read_text(encoding="utf-8").splitlines()] if results.exists() else []
    done = {(r["id"], r["model_requested"]) for r in rows}

    with results.open("a", encoding="utf-8") as f:
        for model in models:
            for n, item in enumerate(items, 1):
                if (item["id"], model) in done:
                    continue
                row = {"id": item["id"], "kind": item["kind"], "model_requested": model}
                try:
                    data, row["latency"] = tutor.ask(item, model)
                    row.update(model_used=data.get("model"), engine=data.get("engine"),
                               sources=data.get("knowledgeSourcesFound"), shown=shown_text(data))
                    row["fallback"] = data.get("model") != real_model[model]
                    row["scores"] = judge(item, row["shown"])
                except Exception as e:  # ghi lại rồi chạy tiếp; chạy lại sẽ thử lại câu này
                    row["error"] = f"{type(e).__name__}: {e}"
                print(f"[{model} {n}/{len(items)}] {item['id']} "
                      f"{'LỖI ' + row['error'][:80] if 'error' in row else row['scores']}", flush=True)
                if "error" not in row:
                    f.write(json.dumps(row, ensure_ascii=False) + "\n")
                    f.flush()
                rows.append(row)
    report([r for r in rows if r["model_requested"] in models], out_dir)


if __name__ == "__main__":
    main()

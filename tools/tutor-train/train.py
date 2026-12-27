"""Fine-tune QLoRA cho Gia sư DMKLab bằng Unsloth. Chạy trên máy có GPU NVIDIA (thuê theo giờ hoặc Kaggle).

  pip install unsloth
  python train.py --base <repo model trên Hugging Face> --data train.jsonl --out dmklab-tutor --merge

Chỉ học phần trả lời của gia sư; prompt hệ thống và tài liệu tham khảo không bị học thuộc.
Kết quả: <out>/lora (adapter nhỏ) và, với --merge, <out>/merged (model đầy đủ để vLLM phục vụ).
"""
import argparse

from unsloth import FastLanguageModel, is_bf16_supported  # import trước trl để Unsloth vá trainer
from unsloth.chat_templates import train_on_responses_only
from datasets import load_dataset
from trl import SFTConfig, SFTTrainer

ap = argparse.ArgumentParser()
ap.add_argument("--base", required=True, help="vd model Qwen đã chọn; kiểm tra tên chính xác trên Hugging Face")
ap.add_argument("--data", default="train.jsonl")
ap.add_argument("--out", default="dmklab-tutor")
ap.add_argument("--max-len", type=int, default=4096)
ap.add_argument("--rank", type=int, default=16)
ap.add_argument("--epochs", type=float, default=2)
ap.add_argument("--lr", type=float, default=2e-4)
ap.add_argument("--merge", action="store_true", help="ghép LoRA vào model gốc (16-bit) để phục vụ bằng vLLM")
a = ap.parse_args()

model, tok = FastLanguageModel.from_pretrained(a.base, max_seq_length=a.max_len, load_in_4bit=True)
model = FastLanguageModel.get_peft_model(
    model, r=a.rank, lora_alpha=a.rank, lora_dropout=0, random_state=3407, use_gradient_checkpointing="unsloth",
    target_modules=["q_proj", "k_proj", "v_proj", "o_proj", "gate_proj", "up_proj", "down_proj"])

ds = load_dataset("json", data_files=a.data, split="train")
ds = ds.map(lambda r: {"text": tok.apply_chat_template(r["messages"], tokenize=False)}, remove_columns=ds.column_names)
split = ds.train_test_split(test_size=0.05, seed=3407)

trainer = SFTTrainer(
    model=model, tokenizer=tok, train_dataset=split["train"], eval_dataset=split["test"],
    args=SFTConfig(
        dataset_text_field="text", max_seq_length=a.max_len, output_dir=f"{a.out}/checkpoints",
        per_device_train_batch_size=1, gradient_accumulation_steps=8, num_train_epochs=a.epochs,
        learning_rate=a.lr, warmup_ratio=0.03, lr_scheduler_type="cosine", optim="adamw_8bit",
        bf16=is_bf16_supported(), fp16=not is_bf16_supported(),  # T4 (Kaggle) không có bf16
        logging_steps=10, eval_strategy="epoch", save_strategy="epoch", report_to="none", seed=3407))
# Mốc theo khuôn chat của Qwen (ChatML); model họ khác thì đổi 2 mốc này.
trainer = train_on_responses_only(trainer, instruction_part="<|im_start|>user\n", response_part="<|im_start|>assistant\n")
trainer.train()

model.save_pretrained(f"{a.out}/lora")
tok.save_pretrained(f"{a.out}/lora")
if a.merge:
    model.save_pretrained_merged(f"{a.out}/merged", tok, save_method="merged_16bit")
print("Xong:", a.out)

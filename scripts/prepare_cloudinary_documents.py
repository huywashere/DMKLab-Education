"""Split local reference PDFs into Cloudinary Free-compatible reading parts.

Requires PyMuPDF. The originals in reference-docs are never changed.
"""

from __future__ import annotations

import hashlib
import json
import math
import unicodedata
from concurrent.futures import ProcessPoolExecutor, as_completed
from pathlib import Path

import pymupdf


ROOT = Path(__file__).resolve().parents[1]
SOURCE = ROOT / "reference-docs"
OUTPUT = ROOT / "cloudinary-document-parts"
MANIFEST = ROOT / "education-frontend/src/data/document-library.json"
LIMIT = 9 * 1024 * 1024


def slug(value: str) -> str:
    text = unicodedata.normalize("NFKD", value).encode("ascii", "ignore").decode()
    result = "".join(ch.lower() if ch.isalnum() else "-" for ch in text)
    return "-".join(piece for piece in result.split("-") if piece)


def pdf_bytes(source: pymupdf.Document, start: int, end: int) -> bytes:
    part = pymupdf.open()
    part.insert_pdf(source, from_page=start, to_page=end - 1)
    return part.tobytes(garbage=3, deflate=True)


def process_pdf(pdf: Path) -> dict:
        relative = pdf.relative_to(SOURCE)
        document_id = slug(relative.with_suffix("").as_posix())
        source = pymupdf.open(pdf)
        parts = []
        start = 0
        existing = sorted((OUTPUT / document_id).glob("part-*.pdf"))
        for existing_part in existing:
            if existing_part.name != f"part-{len(parts) + 1:03d}.pdf" or existing_part.stat().st_size > LIMIT:
                raise ValueError(f"Invalid prepared part: {existing_part}")
            with pymupdf.open(existing_part) as saved:
                end = start + len(saved)
            if end > len(source):
                raise ValueError(f"Prepared parts exceed source page count: {relative}")
            data = existing_part.read_bytes()
            parts.append({
                "file": f"{document_id}/{existing_part.name}",
                "startPage": start + 1,
                "endPage": end,
                "size": len(data),
                "sha256": hashlib.sha256(data).hexdigest(),
                "url": None,
            })
            start = end
        while start < len(source):
            estimate = max(1, math.floor(len(source) * LIMIT / pdf.stat().st_size))
            candidate = min(len(source), start + estimate)
            low, high = start + 1, len(source) + 1
            best: tuple[int, bytes] | None = None
            while True:
                end = candidate
                data = pdf_bytes(source, start, end)
                if len(data) <= LIMIT:
                    best = (end, data)
                    low = end + 1
                    if end == len(source):
                        break
                    if high == len(source) + 1:
                        candidate = min(len(source), end + max(1, (end - start) // 2))
                        continue
                else:
                    high = end
                if low >= high:
                    break
                candidate = (low + high) // 2
            if best is None:
                data = pdf_bytes(source, start, start + 1)
                if len(data) > LIMIT:
                    raise ValueError(f"Single page exceeds limit: {relative}, page {start + 1}")
                best = (start + 1, data)
            end, data = best
            part_name = f"part-{len(parts) + 1:03d}.pdf"
            part_path = OUTPUT / document_id / part_name
            part_path.parent.mkdir(parents=True, exist_ok=True)
            part_path.write_bytes(data)
            parts.append({
                "file": f"{document_id}/{part_name}",
                "startPage": start + 1,
                "endPage": end,
                "size": len(data),
                "sha256": hashlib.sha256(data).hexdigest(),
                "url": None,
            })
            start = end
        source.close()
        entry = {
            "id": document_id,
            "title": pdf.stem,
            "category": relative.parts[0],
            "pageCount": sum(part["endPage"] - part["startPage"] + 1 for part in parts),
            "originalSize": pdf.stat().st_size,
            "parts": parts,
        }
        print(f"{relative}: {len(parts)} parts", flush=True)
        return entry


def main() -> None:
    OUTPUT.mkdir(exist_ok=True)
    pdfs = sorted(SOURCE.rglob("*.pdf"))
    entries = []
    with ProcessPoolExecutor(max_workers=4) as pool:
        futures = [pool.submit(process_pdf, pdf) for pdf in pdfs]
        for future in as_completed(futures):
            entries.append(future.result())
    entries.sort(key=lambda entry: entry["id"])
    if MANIFEST.exists():
        previous = json.loads(MANIFEST.read_text(encoding="utf-8"))
        uploaded = {
            part["file"]: part
            for document in previous
            for part in document["parts"]
            if part.get("url")
        }
        for document in entries:
            for part in document["parts"]:
                old = uploaded.get(part["file"])
                if old and old.get("sha256") == part["sha256"]:
                    part["url"] = old["url"]
    MANIFEST.parent.mkdir(parents=True, exist_ok=True)
    MANIFEST.write_text(json.dumps(entries, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    print(f"Prepared {len(entries)} documents in {OUTPUT}")


if __name__ == "__main__":
    main()

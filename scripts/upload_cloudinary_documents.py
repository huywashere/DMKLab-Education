"""Upload prepared PDF parts and record verified Cloudinary delivery URLs.

Set CLOUDINARY_URL in the environment; never commit it. Install `cloudinary`
from PyPI before running this script. It resumes from the saved manifest.
"""

from __future__ import annotations

import json
import os
import time
from pathlib import Path

import cloudinary
import cloudinary.uploader


ROOT = Path(__file__).resolve().parents[1]
PARTS = ROOT / "cloudinary-document-parts"
MANIFEST = ROOT / "education-frontend/src/data/document-library.json"
MAX_SIZE = 10 * 1024 * 1024


def save(entries: list[dict]) -> None:
    temporary = MANIFEST.with_suffix(".json.tmp")
    temporary.write_text(json.dumps(entries, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    temporary.replace(MANIFEST)


def main() -> None:
    if not os.environ.get("CLOUDINARY_URL"):
        raise SystemExit("Set CLOUDINARY_URL locally before uploading.")
    cloudinary.config(secure=True)
    entries = json.loads(MANIFEST.read_text(encoding="utf-8"))
    done = 0
    for document in entries:
        for part in document["parts"]:
            if part["url"]:
                done += 1
                continue
            path = PARTS / part["file"]
            if not path.is_file() or path.stat().st_size != part["size"] or part["size"] > MAX_SIZE:
                raise RuntimeError(f"Missing or oversized prepared file: {path}")
            public_id = "dmklab/documents/" + part["file"].replace("\\", "/")
            for attempt in range(3):
                try:
                    result = cloudinary.uploader.upload(
                        str(path), resource_type="raw", public_id=public_id,
                        overwrite=False, unique_filename=False, use_filename=False,
                    )
                    if result.get("bytes") != part["size"] or result.get("public_id") != public_id:
                        raise RuntimeError(f"Unexpected upload result for {public_id}")
                    url = result.get("secure_url")
                    if not isinstance(url, str) or not url.startswith("https://res.cloudinary.com/"):
                        raise RuntimeError(f"No secure delivery URL for {public_id}")
                    part["url"] = url
                    save(entries)
                    done += 1
                    print(f"Uploaded {done}: {part['file']}", flush=True)
                    break
                except Exception:
                    if attempt == 2:
                        raise
                    time.sleep(2 ** attempt)
    print(f"Uploaded and recorded {done} PDF parts")


if __name__ == "__main__":
    main()

import { readFile } from "node:fs/promises";
import path from "node:path";
import library from "@/data/document-library.json";

export async function GET(
  request: Request,
  { params }: { params: Promise<{ id: string; part: string }> },
) {
  if (process.env.NODE_ENV !== "development") {
    return new Response(null, { status: 404 });
  }

  const hostname = new URL(request.url).hostname;
  if (hostname !== "localhost" && hostname !== "127.0.0.1") {
    return new Response(null, { status: 404 });
  }

  const { id, part } = await params;
  const document = library.find((item) => item.id === id);
  const index = Number(part) - 1;
  if (!document || !Number.isInteger(index) || index < 0 || index >= document.parts.length) {
    return new Response(null, { status: 404 });
  }

  const file = document.parts[index].file;
  const directory = path.resolve(process.cwd(), "..", "cloudinary-document-parts");
  const filename = path.resolve(directory, file);
  if (!filename.startsWith(directory + path.sep)) {
    return new Response(null, { status: 404 });
  }

  try {
    const contents = await readFile(filename);
    return new Response(contents, {
      headers: {
        "Content-Type": "application/pdf",
        "Content-Disposition": "inline",
        "Cache-Control": "private, no-store",
        "X-Content-Type-Options": "nosniff",
      },
    });
  } catch {
    return new Response("PDF chưa có trên máy này.", { status: 404 });
  }
}

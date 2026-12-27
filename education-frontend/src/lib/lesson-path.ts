/** Đường dẫn riêng của một bài học: /bai-hoc/<tên-không-dấu>-<id>. Id nằm cuối nên đổi tên bài thì link cũ vẫn mở đúng. */
const UUID_AT_END = /([0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})$/i;

export function slugify(text: string): string {
  return text
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[đĐ]/g, "d")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 80)
    .replace(/-+$/, "");
}

export function lessonPath(id: string, title?: string | null): string {
  const slug = title ? slugify(title) : "";
  return `/bai-hoc/${slug ? `${slug}-` : ""}${encodeURIComponent(id)}`;
}

/** Id bài học trong một đường dẫn: /bai-hoc/...-<id> hoặc dạng cũ /?lessonId=<id>. Không có thì null. */
export function lessonIdFromUrl(pathname: string, search = ""): string | null {
  const m = pathname.match(/^\/bai-hoc\/([^/?#]+)\/?$/);
  if (m) return decodeURIComponent(m[1]).match(UUID_AT_END)?.[1] ?? null;
  return new URLSearchParams(search).get("lessonId");
}

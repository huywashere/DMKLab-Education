import Image from "next/image";

/** Khung minh hoạ bên trái form đăng nhập / đăng ký (ảnh unDraw, chỉ hiện từ màn hình lớn). */
export function AuthArt({
  src,
  width,
  height,
  tone,
  title,
  note,
}: {
  src: string;
  width: number;
  height: number;
  tone: string;
  title: string;
  note: string;
}) {
  return (
    <div className={`hidden lg:flex flex-col justify-between self-stretch rounded-[32px] p-10 ${tone}`}>
      <div>
        <h2 className="text-3xl font-extrabold tracking-[-0.015em] text-[#1D2540] text-balance">{title}</h2>
        <p className="mt-3 max-w-sm text-[15px] text-[#3B3F55] leading-relaxed">{note}</p>
      </div>
      <Image src={src} alt="" width={width} height={height} className="mt-10 w-full max-w-md h-auto mx-auto" />
    </div>
  );
}

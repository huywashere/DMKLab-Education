import { PageLoader } from "@/components/ui/Loader";

// Next.js tự hiện khung này khi chuyển giữa các trang (ví dụ /admin, /dashboard) trong lúc trang mới đang tải.
export default function Loading() {
  return <PageLoader />;
}

import type { Metadata } from "next";
import { EmptyState } from "@/shared/ui";

export const metadata: Metadata = { title: "접수 종료" };

// 요구사항 접수를 없앴다. 바깥 제출자가 옛 양식 주소(`/intake/*`)로 와도 로그인 없이 이 안내만 본다.
export default function Page() {
  return (
    <main className="mx-auto grid w-full max-w-[var(--content-reading)] flex-1 content-center p-4">
      <EmptyState title="접수가 종료됐어요" />
    </main>
  );
}

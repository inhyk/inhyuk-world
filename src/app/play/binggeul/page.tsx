import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "빙글이: 비 오는 날의 결투",
  description: "둥근 물웅덩이에서 우산 꼬마 빙글이의 빗방울 공격을 피하고, 물총으로 이기거나 같이 놀아서 친구가 되는 보스전.",
};

export default function BinggeulPage() {
  return (
    <iframe
      title="빙글이: 비 오는 날의 결투"
      src="/play/binggeul/index.html"
      allow="autoplay; fullscreen"
      className="fixed inset-0 z-[100] h-dvh w-screen border-0 bg-[#b4cbe0]"
    />
  );
}

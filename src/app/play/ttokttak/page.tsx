import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "똑딱 경: 한밤의 시계탑",
  description: "한밤의 시계탑 꼭대기, 커다란 시계판 위에서 잠꾸러기 태엽 기사 똑딱 경의 공격을 피하고, 종을 쳐서 이기거나 자장가로 재우는 보스전.",
};

export default function TtokttakPage() {
  return (
    <iframe
      title="똑딱 경: 한밤의 시계탑"
      src="/play/ttokttak/index.html"
      allow="autoplay; fullscreen"
      className="fixed inset-0 z-[100] h-dvh w-screen border-0 bg-[#0b1230]"
    />
  );
}

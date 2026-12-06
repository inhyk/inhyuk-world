import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Geometry Dash",
  description: "22개 기본 레벨, 아이콘 선택, 연습 모드와 설정을 제공하는 Geometry Dash 비공식 웹 버전.",
};

export default function GeometryDashPage() {
  return <iframe title="Geometry Dash" src="/play/geometry-dash/index.html" allow="autoplay; fullscreen" className="fixed inset-0 z-[100] h-dvh w-screen border-0 bg-black" />;
}

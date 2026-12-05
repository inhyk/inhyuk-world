import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Geometry Dash - Dash 원본 맵",
  description: "공식 22번 Dash의 원본 맵 데이터를 그대로 사용하는 비공식 웹 재현.",
};

export default function DashLevelPage() {
  return <iframe title="Geometry Dash - Dash 원본 맵" src="/play/geometry-dash/dash/index.html" allow="autoplay; fullscreen" className="fixed inset-0 z-[100] h-dvh w-screen border-0 bg-[#160e1c]" />;
}

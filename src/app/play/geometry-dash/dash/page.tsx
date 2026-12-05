import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "DASH - 변신의 공장",
  description: "큐브, 비행선, 스윙, 스파이더로 변신하는 90초 코스. Geometry Dash의 Dash를 참고한 비공식 재해석입니다.",
};

export default function DashLevelPage() {
  return <iframe title="DASH - 변신의 공장" src="/play/geometry-dash/dash/index.html" allow="autoplay; fullscreen" className="fixed inset-0 z-[100] h-dvh w-screen border-0 bg-[#160e1c]" />;
}

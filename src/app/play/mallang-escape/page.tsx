import type { Metadata } from 'next';

export const metadata: Metadata = {
  title: 'Kardi의 말랑이 창고 탈출',
  description: '도둑의 창고에 갇힌 Kardi! 말랑이, X키캡, 왁스, 왁뿌볼을 10000번 만져야 나갈 수 있어요.',
};

export default function MallangEscapePage() {
  return <iframe title="Kardi의 말랑이 창고 탈출" src="/play/mallang-escape/index.html" allow="autoplay; fullscreen" className="fixed inset-0 z-[100] h-dvh w-screen border-0 bg-[#2a2540]" />;
}

// 똑딱 경: 한밤의 시계탑, 대사와 이름표. 전부 이 게임을 위해 새로 썼다.
// 대사 한 줄은 { who: 'boss' | 'hero' | null, text, face } 이다. who 가 null 이면 이야기꾼(설명) 글이다.
export const BOSS = '똑딱 경', HERO = '째깍이';

export const SNACKS = [
  { id: 'cheese', name: '치즈 조각', note: '체력 +10', heal: 10, count: 2 },
  { id: 'milk', name: '따뜻한 우유', note: '체력 +20', heal: 20, count: 1 },
  { id: 'seed', name: '해바라기씨', note: '체력 +6, 태엽 가득', heal: 6, wind: true, count: 2 },
];

// 공격 이름, 시작할 때 외치는 말, 화면 밖 안내
export const ATTACKS = {
  sweep: { name: '빙글빙글 바늘 쓸기', shout: '바늘아, 쓸어라... 하아암.', tip: '긴 바늘보다 앞서 달려요. 바늘이 깜빡이면 방향이 바뀌어요.' },
  chime: { name: '종소리 고리', shout: '뎅뎅! 몇 시인지 맞혀 보시오!', tip: '빛나는 숫자에서 종소리 고리가 퍼져요. 민트색 틈으로 빠져나가요.' },
  gears: { name: '데굴데굴 톱니', shout: '톱니들아, 굴러라 굴러!', tip: '점선 화살표 쪽으로 톱니가 굴러와요. 벽에 두 번 튕겨요.' },
  pendulum: { name: '시계추 그네', shout: '흔들... 흔들... 아, 졸리오...', tip: '그림자 띠가 생긴 곳으로 큰 시계추가 지나가요. 띠 밖으로!' },
  cuckoo: { name: '뻐꾸기 돌격', shout: '뻐꾸기 기사단, 돌격이오!', tip: '문이 열리면 빨간 길로 뻐꾸기가 날아와요. 옆으로 비켜요!' },
  screws: { name: '태엽 나사비', shout: '나사가 쏟아지오! 머리 조심하시오!', tip: '그림자가 커지는 곳에 나사가 떨어지고, 잠깐 박혀 있어요.' },
  triple: { name: '출렁출렁 세 바늘', shout: '시간아, 출렁여라!', tip: '시간이 빨라졌다 느려졌다 해요. 가장 긴 초바늘보다 앞서 달려요.' },
  rewind: { name: '되감기', shout: '방금 그거, 한 번 더! 되감기이오!', tip: '탄막이 멈추면 흐린 길을 따라 거꾸로 돌아와요.' },
  twelve: { name: '열두 번의 종', shout: '열두 시를 세어 보시오! 하나, 둘...', tip: '숫자 자리가 차례로 터져요. 민트색으로 빛나는 숫자 쪽은 안전해요.' },
  gearmaze: { name: '톱니 미로', shout: '톱니 사이로 빠져나가 보시오!', tip: '민트색 화살표가 가리키는 틈으로 지나가요.' },
  finale: { name: '자정 대소동', shout: '자정 대소동이오오오!', tip: '마지막 공격! 끝에 민트 별 조각 선물이 있어요.' },
};

export const ACTION_TIPS = {
  bell: '바늘이 빛나는 숫자를 가리킬 때 Z! 정확할수록 태엽이 많이 풀려요.',
  lull: '화살표가 달 고리에 닿을 때 같은 화살표를 눌러요. 졸음이 올라가요.',
  snack: '간식을 먹고 체력을 채워요. 개수가 정해져 있어요.',
};
export const SPEED_WORDS = { fast: '째깍째깍 빨라진다!', slow: '느릿느릿 느려진다...', normal: '보통 빠르기', rewind: '되감기!' };
export const BELL_NAME = { perfect: '딱!', great: '좋아!', good: '아깝다', miss: '헛방' };
export const NOTE_NAME = { perfect: '쏙!', good: '좋아', miss: '삐끗' };

const b = (text, face = 'sleepy') => ({ who: 'boss', text, face });
const h = text => ({ who: 'hero', text });
const n = text => ({ who: null, text });

// ---------- 처음 인사: 누가 몇 번 졌는지에 따라 다르다 ----------
export function intro(meta) {
  const lost = meta.playerLosses, beaten = meta.bossLosses, slept = meta.bossSleeps;
  let lines;
  if (beaten && slept) lines = [
    b('그대는... 이 몸을 이기기도 하고 재우기도 한 그 쥐 아니오?', 'startled'),
    b('이 몸의 체면이 시계추처럼 흔들흔들하오.', 'sleepy'),
    b('오늘은 정말정말 진지하게 하겠소. ...하아암.', 'smug'),
  ];
  else if (slept) lines = [
    b('지난번엔 그대 자장가에 깜빡 잠들었소. 기사의 수치이오!', 'startled'),
    b('오늘은 커피를 세 잔이나 마셨소. 눈이 말똥말똥하오.', 'smug'),
    b('말똥... 말똥... 쿨...', 'asleep'),
    b('흡! 시, 시작하오!', 'startled'),
  ];
  else if (beaten) lines = [
    b('그대는! 지난번에 이 몸의 태엽을 쭉쭉 풀어 버린 그 쥐 아니오?', 'startled'),
    b('이번엔 태엽을 두 바퀴나 더 감고 왔소. 쉽지 않을 것이오.', 'smug'),
    b('...감다가 팔이 아파서 조금 쉬긴 했소.', 'sleepy'),
  ];
  else if (lost >= 3) lines = [
    b(`벌써 ${lost + 1}번째 도전이구려. 포기를 모르는 쥐로군.`, 'smug'),
    b('이 몸은 그런 쥐가 좋소. 그래도 봐주지는 않소. 하아암.', 'sleepy'),
  ];
  else if (lost) lines = [
    b('또 왔구려, 째깍이. 지난번엔 태엽이 풀려서 데굴데굴 굴러갔잖소.', 'smug'),
    b('이 몸은 그대를 기다리다가 한숨... 잤... 아니, 안 잤소.', 'sleepy'),
    b('자, 다시 결투이오!', 'startled'),
  ];
  else lines = [
    b('쿠우울... 쿠우울...', 'asleep'),
    n('시계탑 꼭대기, 커다란 시계판 위. 태엽 기사가 선 채로 졸고 있다.'),
    b('흡! 누, 누구요! 이 몸은 안 잤소!', 'startled'),
    b('이 몸은 한밤의 시계탑을 지키는 기사, 똑딱 경이오.', 'smug'),
    b('자정이 되기 전에는 아무도 이 시계판을 지나... 갈... 쿨...', 'sleepy'),
    b('흡! 지나갈 수 없소! 덤비시오, 작은 태엽 쥐여!', 'startled'),
  ];
  lines.push(h('째깍이는 등에 달린 태엽을 꼭꼭 감았다. 결투 시작!'));
  if (meta.plays <= 1) lines.push(n('Shift 를 누르고 있으면 태엽을 감아 시간을 느리게 해요. 아슬아슬하게 피하면 태엽 게이지가 차요.'));
  return lines;
}
// 다시 하기 인사
export function retry(meta) {
  const pool = [
    [b('돌아왔구려! 태엽은 꼭꼭 감고 왔소?', 'smug')],
    [b('기사는 다시 일어난 상대를 반기는 법이오. 덤비시오!', 'startled')],
    [b('하아암... 기다리다 잠들 뻔했소. 자, 다시!', 'sleepy')],
  ];
  return pool[meta.playerLosses % pool.length];
}
// 쓰러졌을 때 똑딱 경이 하는 말
export const DOWN = [
  '쿨... 흡! 이 몸이 이겼소? 자다가 이겼구려. 으쓱.',
  '태엽이 풀렸구려. 다시 꼭꼭 감고 오시오!',
  '기사는 쓰러진 상대를 기다리는 법이오. 하아암... 빨리 오시오.',
  '그대 덕분에 이 몸은 오늘 밤 하나도 안 심심하오.',
];

// ---------- 내 차례에 똑딱 경이 하는 말 ----------
export const TURN = {
  1: ['...쿨. 흡! 그대 차례이오.', '하아암... 무엇을 하겠소?', '이 몸은 눈을 감고도 막을 수 있소. 쿨...', '자, 덤비시오. 아니면 노래라도 하든가.', '음냐... 어디서 치즈 냄새가 나는구려...'],
  2: ['자정의 이 몸은 다르오! 덤비시오!', '눈이 번쩍! 귀가 쫑긋! 어서 하시오!', '똑딱똑딱! 시간이 없소!', '자장가는 이제 안 통하오. ...아마도.', '이 몸의 태엽은 아직 팽팽하오!'],
};
export const EMPTY_BAG = '간식이 다 떨어졌어요!';

// ---------- 종 치기 뒤 ----------
export function bell(total, act, energy) {
  if (energy <= 0) return [b('뎅... 뎅... 머릿속이 종탑이 됐소... 태엽이... 다... 풀...', 'dizzy')];
  if (total >= 20) return act === 1
    ? [b('끄아악! 종소리가 투구 속에서 뎅뎅 울리오!', 'ouch'), b('태엽이... 술술 풀리고 있소...', 'sleepy')]
    : [b('으아악! 자정의 이 몸도 그 종소리는 못 참소!', 'ouch')];
  if (total >= 11) return act === 1
    ? [b('으음, 제법 맑은 종소리구려. 잠이 확 깨오.', 'startled')]
    : [b('큭, 아프오! 그래도 아직 멀었소!', 'ouch')];
  return [b('그게 종소리요? 모기 소리인 줄 알았소. 하아암.', 'smug')];
}
// ---------- 자장가 뒤 ----------
export function lull(gain, act, sleep) {
  if (sleep >= 100) return [];
  if (gain >= 18) return act === 1
    ? [b('자장... 자장... 음냐... 아, 안 잤소!', 'asleep'), b('그 노래는 반칙이오... 눈꺼풀이 천 근이오...', 'sleepy')]
    : [b('흐음... 자정인데도 눈이... 스르르...', 'asleep'), b('흡! 정신 차리시오, 똑딱 경!', 'startled')];
  if (gain >= 9) return [b('눈꺼풀이... 무겁구려... 흡!', 'sleepy')];
  return [b('박자가 엉망이오. 그런 노래로는 이 몸을 못 재우오.', 'smug')];
}
// ---------- 간식 ----------
export function snack(id, heal) {
  const hp = heal > 0 ? `체력이 ${heal} 찼다!` : '체력은 원래 가득이었지만 맛있었다!';
  const say = {
    cheese: [h(`째깍이는 치즈 조각을 냠냠 먹었다. ${hp}`), b('...그 치즈, 한 입만 주면 안 되겠소?', 'sleepy')],
    milk: [h(`따뜻한 우유를 꿀꺽꿀꺽. ${hp}`), b('따뜻한 우유는 잠이 솔솔 오는데... 이 몸은 안 마시겠소.', 'sleepy')],
    seed: [h(`해바라기씨를 오독오독. 태엽 게이지가 가득 찼다! ${heal > 0 ? `체력도 ${heal} 찼다.` : ''}`.trim()), b('오독오독 소리가 꼭 톱니 소리 같구려.', 'smug')],
  };
  return say[id];
}

// ---------- 자정 (2막) ----------
export const MIDNIGHT = [
  b('뎅! 뎅! 뎅! 자, 자정이오?!', 'startled'),
  b('자정이 되면 이 몸의 태엽은 두 배로 팽팽해지오. 이제 졸지 않소!', 'smug'),
  b('...아마도.', 'sleepy'),
  n('시계탑의 시간이 크게 출렁이기 시작했다!'),
];
export const FINALE = [
  b('헉, 이 몸의 태엽이 얼마 안 남았소... 아니면 졸음이 가득인가...', 'startled'),
  b('남은 시간을 전부 쏟아붓겠소! 자정 대소동이오!', 'smug'),
];
export const AFTER_FINALE = [b('헉, 헉... 시간이 너무 출렁여서 멀미가 나오...', 'dizzy')];

// ---------- 결말 ----------
export const ENDINGS = {
  win: {
    title: '결투에서 이겼다!', sub: '똑딱 경의 태엽을 다 풀었어요',
    lines: [
      b('졌소... 태엽이 다 풀려서 손가락 하나 꼼짝 못 하겠소.', 'dizzy'),
      b('그대는 이 시계탑에서 가장 용감한 쥐이오. 이 몸이 인정하오.', 'smug'),
      b('...그런데 미안하지만, 누가 이 몸 태엽 좀 감아 주겠소?', 'sleepy'),
      h('째깍이는 똑딱 경의 태엽을 딱 세 바퀴 감아 주었다. 새벽이 밝아 온다.'),
    ],
  },
  sleep: {
    title: '똑딱 경이 쿨쿨 잠들었다', sub: '자장가로 졸음을 가득 채웠어요',
    lines: [
      b('자장... 자장... 음냐... 이 몸은... 안 자오... 쿨...', 'asleep'),
      b('쿠우울... 치즈... 한 입만... 쿠우울...', 'asleep'),
      n('똑딱 경이 쿨쿨 잠들었다. 째깍이는 손수건을 살며시 덮어 주었다.'),
      n('오늘 밤 시계탑은 아주 조용할 것이다.'),
    ],
  },
};

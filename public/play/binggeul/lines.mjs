// 빙글이: 비 오는 날의 결투, 대사와 이름표 모음
// 줄 하나는 { who: 'boss' | 'nar', text, face } 이다. face 는 빙글이 표정 (happy, grumpy, dizzy, laugh, idle).
const B = (text, face = 'happy') => ({ who: 'boss', text, face });
const N = text => ({ who: 'nar', text });

export const TITLE = '빙글이', SUBTITLE = '비 오는 날의 결투';

// 다시 만났을 때: 빙글이가 진 횟수(이겼다 결말을 본 횟수)에 따라 첫인사가 달라진다
export function intro(meta) {
  const lost = meta.bossLosses || 0, friend = (meta.friends || 0) > 0;
  let lines;
  if (lost === 0) lines = [
    N('비가 주룩주룩. 놀이터 웅덩이에 종이배 배동이가 동동 떠 있다.'),
    B('히히! 이 웅덩이는 내 거야. 빙글이 님의 비밀 기지라고!', 'happy'),
    B('여기서 놀고 싶으면 나랑 결투해! 우산 빙글빙글 공격, 받아랏!', 'happy'),
  ];
  else if (lost === 1) lines = [
    N('또 비가 온다. 웅덩이 건너편에 낯익은 노란 우비가 보인다.'),
    B('어! 너 저번에 나 이긴 종이배지? 흥, 오늘은 연습 많이 했거든!', 'grumpy'),
    B('우산 돌리기 백 번 했어. 팔이 좀 아프지만... 간다!', 'happy'),
  ];
  else if (lost === 2) lines = [
    B('또 너야?! 벌써 두 번이나 졌단 말이야!', 'grumpy'),
    B('이번엔 장화도 새로 샀어. 첨벙 소리가 두 배라구!', 'happy'),
  ];
  else lines = [
    B(`왔구나, 내 라이벌! 벌써 ${lost}번이나 졌지만 하나도 안 분해.`, 'laugh'),
    B('...조금 분해. 그러니까 오늘도 진지하게 놀아 줄게!', 'grumpy'),
  ];
  if (friend) lines.push(B('그리고 친구는 친구고, 결투는 결투야! 봐주기 없기!', 'happy'));
  return lines;
}

// 쓰러졌다가 다시 할 때: 플레이어가 진 횟수에 따라
export function retry(meta) {
  const n = meta.playerLosses || 0;
  if (n <= 1) return [B('앗, 너무 셌나? 괜찮아, 종이배는 말리면 다시 뜨잖아!', 'happy')];
  if (n === 2) return [B('또 꼬르륵! 히히, 그래도 포기 안 하지?', 'laugh')];
  if (n < 6) return [B(`벌써 ${n}번째 도전이야. 너 진짜 끈질기다. 그런 거 좋아!`, 'happy')];
  return [B('이제 네 종이배 접는 소리만 들어도 알겠어. 자, 또 해 보자!', 'laugh')];
}
export const SINK = ['배동이가 꼬르륵 가라앉았다...', '배동이가 흠뻑 젖어 버렸다...', '배동이가 빙글빙글 돌다 가라앉았다...'];

// 공격 이름과 시작할 때 외치는 말
export const ATTACKS = {
  spin: { name: '빙글빙글 우산비', shout: '빙글빙글~ 우산비 간다!' },
  fan: { name: '우산 부채 튕기기', shout: '우산 활짝! 빗방울 튕기기!' },
  bigdrop: { name: '왕방울 쿵', shout: '하늘아, 왕방울 하나만 줘!' },
  ringgap: { name: '물결 고리', shout: '웅덩이 물결 고리다. 틈을 찾아봐!' },
  stomp: { name: '장화 첨벙 점프', shout: '새 장화 첨벙 점프! 틈으로 피해!' },
  boomerang: { name: '우산 부메랑', shout: '우산 부메랑, 갔다가 돌아온다~' },
  dash: { name: '팽이 돌진', shout: '팽이 돌진! 비켜비켜!' },
  whirl: { name: '소용돌이 길', shout: '팽이 지나간 자리는 소용돌이야!' },
  spokes: { name: '빗줄기 바퀴', shout: '빗줄기 바퀴, 빨라진다아!' },
  thunder: { name: '번쩍번쩍 번개', shout: '우르르 쾅! 번쩍이는 데 피해!' },
  monsoon: { name: '장마 대소동', shout: '이게 마지막이야! 장마 대소동!!' },
};

// 내 차례에 빙글이가 하는 말
export const TURN = {
  1: ['어디 한번 해 봐!', '내 우산 예쁘지? 예쁘다고 해!', '배동이, 아직 안 젖었어?', '히히, 다음 공격 벌써 생각해 놨지롱.', '장화 속에 물 들어갔어. 그래도 괜찮아!'],
  2: ['팽이 위는 어지러워도 신나!', '으앗, 팽이가 멈추면 안 되는데...', '이 팽이 이름은 왕빙글이야.', '빙글빙글 도는 거 보니까 너도 어지럽지?'],
};
export const EMPTY_BAG = '간식 가방이 텅 비었어!';

// 물총
export const WATER = {
  big: [N('물총이 빙글이 우비에 쏙쏙 들어갔다!'), B('으악, 차가워! 우비 안까지 들어왔잖아!', 'dizzy')],
  mid: [N('물총이 빙글이에게 몇 번 맞았다.'), B('에취! 조금 맞았다... 이 정도는 괜찮거든!', 'grumpy')],
  low: [N('물총이 우산에 맞고 튕겨 나갔다.'), B('히히, 우산으로 다 막았지롱~', 'happy')],
  last: [B('으아아, 기운이 다 빠졌어...!', 'dizzy')],
};

// 같이 놀기: base 는 1막, act2 는 2막에서 오르는 웃음
export const PLAYS = [
  { id: 'praise', name: '우산 칭찬하기', note: '빨간 우산 진짜 멋져!', base: 13, act2: 11 },
  { id: 'splash', name: '웅덩이 첨벙', note: '같이 첨벙첨벙 튀기기', base: 15, act2: 13 },
  { id: 'top', name: '팽이 구경하기', note: '그 팽이 나도 보여 줘!', base: 6, act2: 20 },
  { id: 'riddle', name: '수수께끼 내기', note: '웃긴 문제 하나 내기', base: 12, act2: 12 },
  { id: 'mimic', name: '빙글이 흉내 내기', note: '빙글빙글 따라 돌기', base: 14, act2: 15 },
];
export const RIDDLES = [
  ['왕이 넘어지면 뭐게?', '킹콩!', '킹콩이래! 크크크, 배 아파!'],
  ['바나나가 웃으면 뭐게?', '바나나킥!', '바나나킥! 하하, 과자 먹고 싶어졌잖아.'],
  ['세상에서 제일 쉬운 숫자는?', '190000! 십구만, 쉽구만!', '쉽구만! 으하하, 나도 이거 써먹어야지.'],
  ['비가 오면 제일 신나는 신발은?', '장화! 첨벙해도 괜찮으니까!', '맞아맞아! 내 장화도 지금 엄청 신났어!'],
  ['우산이 제일 좋아하는 날씨는?', '비 오는 날! 일하는 날이니까!', '푸핫, 우산도 일하는 게 좋구나!'],
];
export function play(id, act, extra) {
  switch (id) {
    case 'praise': return act === 1
      ? [N('빙글이의 빨간 우산이 진짜 멋지다고 말했다.'), B('정말? 이거 할머니가 사 주신 거야! 헤헤헤.', 'laugh')]
      : [N('팽이 위에서도 우산을 꼭 쥔 빙글이를 칭찬했다.'), B('그렇지? 팽이 타면서 우산 드는 거 엄청 어려워!', 'laugh')];
    case 'splash': return [N('배동이가 웅덩이를 첨벙첨벙 튀겼다.'), B('푸하하! 나도 첨벙! ...아니 잠깐, 결투 중이었지!', 'laugh')];
    case 'top': return act === 1
      ? [N('배동이가 팽이 이야기를 꺼냈다.'), B('팽이? 그, 그건 아직 비밀이야! 어떻게 알았어?', 'grumpy')]
      : [N('빙글이 팽이를 눈을 반짝이며 바라봤다.'), B('봤지? 세상에서 제일 오래 도는 팽이야! 헤헤헤!', 'laugh')];
    case 'riddle': { const [q, a, r] = RIDDLES[extra % RIDDLES.length]; return [N(`배동이가 물었다. "${q}"`), N(`"${a}"`), B(r, 'laugh')]; }
    case 'mimic': return [N('배동이가 빙글빙글 돌며 빙글이 흉내를 냈다.'), B('야아, 나 그렇게 안 돌거든! ...아니 돌긴 돌지. 크크.', 'laugh')];
    default: return [];
  }
}
export const REPEAT = [
  null,
  B('또? 아까 그거잖아. 이제 조금밖에 안 웃겨.', 'grumpy'),
  B('세 번째는 하나도 안 웃기거든! 다른 거 해 봐!', 'grumpy'),
];

// 간식
export const SNACKS = [
  { id: 'bread', name: '붕어빵', note: '튼튼함 12 회복', heal: 12, count: 2 },
  { id: 'cocoa', name: '따뜻한 코코아', note: '튼튼함 20 회복', heal: 20, count: 1 },
  { id: 'candy', name: '별사탕', note: '튼튼함 6 회복, 한 번 막아 주는 보호막', heal: 6, count: 2, shield: true },
];
export function snack(id, heal) {
  switch (id) {
    case 'bread': return [N(`따끈한 붕어빵을 꿀꺽 먹었다. 튼튼함이 ${heal} 올랐다.`), B('어? 팥이야, 슈크림이야? 나도 하나 주면 안 돼?', 'grumpy')];
    case 'cocoa': return [N(`따뜻한 코코아를 후후 불어 마셨다. 튼튼함이 ${heal} 올랐다.`), B('코코아 냄새... 결투 중에 그건 반칙이야!', 'grumpy')];
    default: return [N(`별사탕을 오도독 먹었다. 튼튼함이 ${heal} 오르고 반짝 보호막이 생겼다!`), B('반짝반짝? 으앗, 눈부셔!', 'dizzy')];
  }
}

// 2막으로 넘어갈 때
export const ACT2 = [
  B('흥, 제법인데? 그럼 비장의 무기다!', 'grumpy'),
  B('짜잔! 세상에서 제일 큰 팽이, 왕빙글이! 올라탄다~!', 'happy'),
  N('빙글이가 팽이에 올라탔다. 웅덩이가 빙글빙글 돌기 시작한다.'),
];
export const FINALE = [B('헉헉... 아직이야! 마지막으로 제일 신나는 거 간다!', 'dizzy')];
export const AFTER_FINALE = [B('헥헥... 다 피했어? 너 진짜 대단하다...', 'dizzy')];

// 결말
export const ENDINGS = {
  win: {
    title: '이겼다!', sub: '빙글이를 물총으로 흠뻑 적셨다',
    lines: [
      B('어질어질... 웅덩이가 세 개로 보여...', 'dizzy'),
      B('졌다! 진짜 졌다! 그래도... 엄청 재밌었어.', 'grumpy'),
      B('다음 비 오는 날 또 와. 그땐 내가 이길 거야!', 'happy'),
      N('비가 그치고, 구름 사이로 해가 살짝 얼굴을 내밀었다.'),
    ],
  },
  friend: {
    title: '친구가 됐다!', sub: '빙글이와 빨간 우산을 같이 쓴다',
    lines: [
      B('푸하하하! 더는 못 하겠어, 배가 아파!', 'laugh'),
      B('있잖아... 결투 말고 그냥 같이 놀래?', 'happy'),
      B('내 우산 같이 쓰자. 그럼 우리 이제 친구다!', 'laugh'),
      N('빗소리 사이로 커다란 무지개가 떴다.'),
    ],
  },
};

// 물총이 얼마나 정확했는지 보여 주는 말
export const JUDGE_NAME = { perfect: '완벽!', great: '좋아!', good: '괜찮아', miss: '빗나감' };

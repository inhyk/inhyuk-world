-- 온라인 맵: 게임의 맵 만들기에서 만든 맵을 올리고, 다른 사람이 골라 해 보고, 좋아요를 누른다 (Dash CLASSIC, 2026-11-29)
-- 적용: npx wrangler d1 migrations apply net --remote  (서버를 배포하기 전에)

-- 맵. 제목이나 설명 같은 사람이 쓴 글은 없다. 목록에는 만든 사람 닉네임, 그 사람의 맵 번호, 노래 번호, 블록 수,
-- 플레이 수, 좋아요 수, 올린 때만 나온다.
CREATE TABLE maps (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  game TEXT NOT NULL,
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  number INTEGER NOT NULL,          -- 그 사람이 그 게임에 올린 맵 번호 (#1, #2 ...)
  data TEXT NOT NULL,               -- JSON {cells:[[c,r,id],...], song, colors}. cells 는 c, r 순으로 정렬해 둔다
  hash TEXT NOT NULL,               -- data 의 SHA-256 (같은 사람이 똑같은 맵을 또 올리지 못하게)
  song INTEGER NOT NULL,
  colors INTEGER NOT NULL,
  blocks INTEGER NOT NULL,          -- cells 수
  plays INTEGER NOT NULL DEFAULT 0, -- 해 본 사람 수 (사람마다 한 번, 만든 사람은 세지 않음)
  likes INTEGER NOT NULL DEFAULT 0, -- 좋아요 수 (map_likes 줄 수)
  hidden_at INTEGER,                -- 관리자가 숨긴 때. NULL 이면 보인다
  created INTEGER NOT NULL,
  UNIQUE (user_id, game, number),
  UNIQUE (user_id, game, hash)
);
CREATE INDEX maps_new ON maps(game, id);
CREATE INDEX maps_likes ON maps(game, likes, plays, id);
CREATE INDEX maps_plays ON maps(game, plays, likes, id);

-- 좋아요: 사람마다 맵마다 하나
CREATE TABLE map_likes (
  map_id INTEGER NOT NULL REFERENCES maps(id) ON DELETE CASCADE,
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  created INTEGER NOT NULL,
  PRIMARY KEY (map_id, user_id)
);
CREATE INDEX map_likes_user ON map_likes(user_id);

-- 해 본 기록: 사람마다 맵마다 한 번만 센다
CREATE TABLE map_plays (
  map_id INTEGER NOT NULL REFERENCES maps(id) ON DELETE CASCADE,
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  created INTEGER NOT NULL,
  PRIMARY KEY (map_id, user_id)
);
CREATE INDEX map_plays_user ON map_plays(user_id);

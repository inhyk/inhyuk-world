#pragma once

namespace Config {

constexpr int LEVEL_COUNT = 111; // 100 levels, the tower's 10 floors, BLACK ECLIPSE
// Levels 16-20 are secret: they open with coins. Level 21 (DASH AND RUN) and
// levels 22-100 (the designer's plan 3) are open.
// DASH TOWER: ten floors after level 100. A floor opens when the floor below is
// cleared; key doors before 4F, 7F and 10F also need keys (a floor's three
// collectibles are keys).
constexpr int TOWER_FIRST = 100;
constexpr int TOWER_FLOORS = 10;
constexpr int TOWER_DOOR_FLOORS[3] = { 3, 6, 9 };
// The three doors open with ordinary coins, blue coins and time (the designer's plan 4: "열쇠
// 모으는 건 그냥 코인, 파란코인, 시간으로 열 수 있게 해줘", drawn as 20 coins, blue coins 1/3, a clock).
constexpr int TOWER_DOOR_COINS = 20;          // coins from the levels, before 4F
constexpr int TOWER_DOOR_BLUE = 3;            // blue coins from the tower's floors, before 7F
constexpr int TOWER_DOOR_SECONDS = 15 * 60;   // after clearing 9F, before 10F
constexpr int SECRET_FIRST = 15;
constexpr int SECRET_COUNT = 5;
constexpr int SECRET_COINS[5] = { 10, 20, 30, 40, 50 };
// The map maker writes its level into this extra slot after the built-in ones.
constexpr int CUSTOM_LEVEL = LEVEL_COUNT;
constexpr int SLOT_COUNT = LEVEL_COUNT + 1;
// The first skins are free; finishing level N (1-21) unlocks skin FREE_SKINS + N - 1.
constexpr int FREE_SKINS = 4;
constexpr int LEVEL_SKINS = 21;
// The last skins are bought with diamonds on the page (plan 3, item 6).
constexpr int SHOP_FIRST = FREE_SKINS + LEVEL_SKINS;
constexpr int SHOP_SKINS = 6;
constexpr int SHOP_PRICE = 10;
// Clearing the tower's top floor gives the last skin.
constexpr int TOWER_SKIN = SHOP_FIRST + SHOP_SKINS;
// Christmas present (the designer: "크리스마스선물을 주게해줘 (이 게임에 들어온사람에게모두다 스킨을)"):
// the page gives this skin to everyone who opens the game in the gift days.
constexpr int GIFT_SKIN = TOWER_SKIN + 1;
constexpr int SKIN_COUNT = GIFT_SKIN + 1;
// Without logging in the game is the "lite" one (the designer's plan 4: "로그인을 안하면 20~100레벨
// 까지는 없고 완전 다 만든 건 활성화 되지 않게"): levels 1-19 only, no tower.
constexpr int LITE_LEVELS = 19;
constexpr bool isTowerFloor(int level) { return level >= TOWER_FIRST && level < TOWER_FIRST + TOWER_FLOORS; }
constexpr int TILE_SIZE = 120;
constexpr int HEIGHT = 1296; // Height is constant, width changes depending on aspect ratio
constexpr int FLOOR_Y = HEIGHT - 3 * TILE_SIZE;

}

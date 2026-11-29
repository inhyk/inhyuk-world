#include <algorithm>
#include <cmath>
#include <SDL_image.h>
#include "Boss.h"
#include "Config.h"
#include "Game.h"
#include "Text.h"

namespace {
constexpr float FLOOR = static_cast<float>(Config::FLOOR_Y);
constexpr float FIRST_WAVE = 70;      // frames into a round
constexpr float MARK_SHOW = 55;       // red marks before the spikes fall
constexpr float MARK_FALL = 10;       // the spikes falling
constexpr float MARK_STAND = 30;      // the spikes standing on the floor
constexpr float MARK_WIDTH = 1.5f;    // tiles
constexpr float BUTTON_TIME = 300;    // the button waits this long
constexpr float FALL_TIME = 120;      // the boss sinking away after the last zap

bool overlaps(const SDL_FRect &a, const SDL_FRect &b) {
    return a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h;
}
}

void Boss::init(Game *game) {
    m_Game = game;
    m_Renderer = game->getRenderer();
    m_BossTexture = IMG_LoadTexture(m_Renderer, "res/gfx/boss.png");
    m_ButtonTexture = IMG_LoadTexture(m_Renderer, "res/gfx/bossButton.png");
    m_GateTexture = IMG_LoadTexture(m_Renderer, "res/gfx/bossGate.png");
    m_HeartTexture = IMG_LoadTexture(m_Renderer, "res/gfx/heart.png");
    m_HeartEmptyTexture = IMG_LoadTexture(m_Renderer, "res/gfx/heartEmpty.png");
    m_SpikeTexture = IMG_LoadTexture(m_Renderer, "res/gfx/objects/8.png");
    m_NameTexture = Text::createTexture(m_Renderer, "BOSS");
    m_ZapSound = Mix_LoadWAV("res/sfx/coin.ogg");
}

void Boss::destroy() {
    for (SDL_Texture *texture : { m_BossTexture, m_ButtonTexture, m_GateTexture, m_HeartTexture, m_HeartEmptyTexture, m_SpikeTexture, m_NameTexture }) {
        SDL_DestroyTexture(texture);
    }
    Mix_FreeChunk(m_ZapSound);
}

void Boss::clear() {
    m_RoomX = -1;
    restart();
}

void Boss::setRoom(float x) {
    m_RoomX = x;
    restart();
}

void Boss::restart() {
    m_State = State::WAITING;
    m_Lives = LIVES;
    m_Round = 0;
    m_Time = 0;
    m_Flash = 0;
    m_Fall = 0;
    m_Waves.clear();
    m_Marks.clear();
    m_ButtonX = -1;
    m_ButtonTime = 0;
    m_WavesSent = 0;
    m_MarksSent = false;
}

float Boss::waveSpeed() const { return 9.0f + 2.5f * hits(); }
int Boss::waveCount() const { return 2 + hits(); }
float Boss::waveGap() const { return 75.0f - 8.0f * hits(); }
// the marks come when the last wave has crossed the room
float Boss::rainAt() const {
    return FIRST_WAVE + (waveCount() - 1) * waveGap() + (ROOM_TILES - 3) * TILE / waveSpeed() + 15;
}

void Boss::startRound() {
    m_Time = 0;
    m_Waves.clear();
    m_Marks.clear();
    m_ButtonX = -1;
    m_ButtonTime = 0;
    m_WavesSent = 0;
    m_MarksSent = false;
}

void Boss::zap() {
    m_Lives--;
    m_Flash = 36;
    m_Waves.clear();
    m_Marks.clear();
    m_ButtonX = -1;
    if (m_Lives <= 0) {
        m_State = State::FALLING;
        m_Fall = 0;
        return;
    }
    m_Round++;
    startRound();
    m_Time = -60; // a breath before the next round
}

bool Boss::update(float deltaTime, const SDL_FRect &player, bool sim) {
    m_Clock += deltaTime;
    if (m_Flash > 0) m_Flash -= deltaTime;
    if (!hasRoom() || m_State == State::OPEN) return false;
    if (m_State == State::WAITING) {
        if (player.x >= m_RoomX + 2 * TILE) {
            m_State = State::FIGHT;
            startRound();
        }
        return false;
    }
    if (m_State == State::FALLING) {
        m_Fall += deltaTime;
        if (m_Fall >= FALL_TIME) m_State = State::OPEN;
        return false;
    }

    m_Time += deltaTime;
    // 1. shock waves from under the boss, sliding left along the floor
    while (m_WavesSent < waveCount() && m_Time >= FIRST_WAVE + m_WavesSent * waveGap()) {
        m_Waves.push_back({ m_RoomX + (ROOM_TILES - 4) * TILE });
        m_WavesSent++;
    }
    for (Wave &wave : m_Waves) wave.x -= waveSpeed() * deltaTime;
    m_Waves.erase(std::remove_if(m_Waves.begin(), m_Waves.end(), [this](const Wave &wave) { return wave.x < m_RoomX - TILE; }), m_Waves.end());

    // 2. falling spikes: one mark where the cube stands, more around it
    if (!m_MarksSent && m_Time >= rainAt()) {
        m_MarksSent = true;
        const float center = player.x + player.w / 2;
        const int column = std::clamp(static_cast<int>((center - m_RoomX) / TILE), 1, ROOM_TILES - 3);
        const int count = 2 + hits();
        for (int k = 0; k < count; k++) {
            // 0, +4, -4, +8 … tiles from the cube, kept inside the room
            const int step = (k + 1) / 2 * 4 * (k % 2 == 1 ? 1 : -1);
            int at = column + step;
            if (at < 0 || at > ROOM_TILES - 3) at = column - step;
            at = std::clamp(at, 0, ROOM_TILES - 3);
            m_Marks.push_back({ m_RoomX + at * TILE - TILE * (MARK_WIDTH - 1) / 2, 0 });
        }
    }
    for (Mark &mark : m_Marks) mark.t += deltaTime;
    m_Marks.erase(std::remove_if(m_Marks.begin(), m_Marks.end(), [](const Mark &mark) { return mark.t > MARK_SHOW + MARK_FALL + MARK_STAND; }), m_Marks.end());

    // 3. the lightning button, on the floor away from the boss
    if (m_ButtonX < 0 && m_MarksSent && m_Marks.empty() && m_ButtonTime == 0) {
        m_ButtonX = m_RoomX + (m_Round % 2 == 0 ? 3 : 9) * TILE;
    }
    if (m_ButtonX >= 0) {
        m_ButtonTime += deltaTime;
        const SDL_FRect button = { m_ButtonX + 15, FLOOR - TILE * 0.6f, TILE - 30, TILE * 0.6f };
        if (overlaps(player, button)) {
            if (!sim) Mix_PlayChannel(-1, m_ZapSound, 0);
            zap();
            return false;
        }
        if (m_ButtonTime > BUTTON_TIME) {
            // missed: the same round again
            startRound();
            m_Round++;
            return false;
        }
    }

    for (const Wave &wave : m_Waves) {
        const SDL_FRect box = { wave.x + 22, FLOOR - TILE * 0.68f, TILE - 44, TILE * 0.68f };
        if (overlaps(player, box)) return true;
    }
    for (const Mark &mark : m_Marks) {
        if (mark.t < MARK_SHOW) continue;
        const float k = std::min(1.0f, (mark.t - MARK_SHOW) / MARK_FALL);
        const float top = FLOOR - 7 * TILE + k * 6 * TILE;
        const SDL_FRect box = { mark.x + 20, top + 20, TILE * MARK_WIDTH - 40, TILE - 20 };
        if (overlaps(player, box)) return true;
    }
    return false;
}

void Boss::render() const {
    if (!hasRoom()) return;
    const SDL_FPoint camera = m_Game->getCameraPosition();
    // gates: the far one until the boss falls, the near one while fighting
    if (m_State != State::OPEN) {
        const SDL_FRect gate = { gateX() - camera.x, FLOOR - 6 * TILE - camera.y, TILE, 6 * TILE };
        SDL_RenderCopyF(m_Renderer, m_GateTexture, NULL, &gate);
    }
    if (fighting()) {
        const SDL_FRect gate = { m_RoomX - TILE - camera.x, FLOOR - 6 * TILE - camera.y, TILE, 6 * TILE };
        SDL_RenderCopyF(m_Renderer, m_GateTexture, NULL, &gate);
    }
    // red marks, then the stone spikes coming down
    SDL_SetRenderDrawBlendMode(m_Renderer, SDL_BLENDMODE_BLEND);
    for (const Mark &mark : m_Marks) {
        const float x = mark.x - camera.x;
        if (mark.t < MARK_SHOW) {
            const Uint8 alpha = static_cast<Uint8>(70 + 60 * (0.5f + 0.5f * std::sin(mark.t * 0.5f)));
            SDL_SetRenderDrawColor(m_Renderer, 255, 40, 90, alpha);
            const SDL_FRect column = { x, FLOOR - 7 * TILE - camera.y, TILE * MARK_WIDTH, 7 * TILE };
            SDL_RenderFillRectF(m_Renderer, &column);
            SDL_SetRenderDrawColor(m_Renderer, 255, 60, 110, 230);
            const SDL_FRect floorMark = { x, FLOOR - 14 - camera.y, TILE * MARK_WIDTH, 14 };
            SDL_RenderFillRectF(m_Renderer, &floorMark);
        }
        const float k = mark.t < MARK_SHOW ? 0.0f : std::min(1.0f, (mark.t - MARK_SHOW) / MARK_FALL);
        const float top = FLOOR - 7 * TILE + k * 6 * TILE;
        const SDL_FRect spike = { x, top - camera.y, TILE * MARK_WIDTH, TILE };
        SDL_SetTextureColorMod(m_SpikeTexture, 200, 190, 240);
        SDL_RenderCopyExF(m_Renderer, m_SpikeTexture, NULL, &spike, 0, NULL, SDL_FLIP_VERTICAL);
        SDL_SetTextureColorMod(m_SpikeTexture, 255, 255, 255);
    }
    // shock waves: purple spikes on the floor
    SDL_SetTextureColorMod(m_SpikeTexture, 190, 120, 255);
    for (const Wave &wave : m_Waves) {
        const SDL_FRect spike = { wave.x - camera.x, FLOOR - TILE - camera.y, TILE, TILE };
        SDL_RenderCopyF(m_Renderer, m_SpikeTexture, NULL, &spike);
    }
    SDL_SetTextureColorMod(m_SpikeTexture, 255, 255, 255);
    // the button, breathing
    if (m_ButtonX >= 0) {
        const float grow = 1.0f + 0.08f * std::sin(m_Clock * 0.25f);
        const SDL_FRect button = { m_ButtonX + TILE * (1 - grow) / 2 - camera.x, FLOOR - TILE * grow - camera.y, TILE * grow, TILE * grow };
        SDL_RenderCopyF(m_Renderer, m_ButtonTexture, NULL, &button);
    }
    // the boss, floating at the right of the room; it blinks when zapped and sinks when it falls
    if (m_State != State::OPEN && !(m_Flash > 0 && static_cast<int>(m_Flash / 4) % 2 == 0)) {
        const float bob = std::sin(m_Clock * 0.05f) * 18;
        const float sink = m_State == State::FALLING ? m_Fall * 5 : 0;
        const SDL_FRect body = { m_RoomX + (ROOM_TILES - 3.5f) * TILE - camera.x, FLOOR - 5.8f * TILE + bob + sink - camera.y, 3 * TILE, 3 * TILE };
        const Uint8 alpha = m_State == State::FALLING ? static_cast<Uint8>(255 * std::max(0.0f, 1 - m_Fall / FALL_TIME)) : 255;
        SDL_SetTextureAlphaMod(m_BossTexture, alpha);
        SDL_RenderCopyExF(m_Renderer, m_BossTexture, NULL, &body, m_State == State::FALLING ? m_Fall * 1.5f : 0, NULL, SDL_FLIP_NONE);
        SDL_SetTextureAlphaMod(m_BossTexture, 255);
    }
}

// BOSS and its hearts at the top of the screen while the fight is on
void Boss::renderLife() const {
    if (!hasRoom() || !fighting()) return;
    const int width = m_Game->getWidth();
    Text::renderTexture(m_Renderer, m_NameTexture, width / 2 - 150, 92, true, true, 0.5f);
    for (int i = 0; i < LIVES; i++) {
        const SDL_Rect heart = { width / 2 - 70 + i * 80, 62, 64, 64 };
        SDL_RenderCopy(m_Renderer, i < m_Lives ? m_HeartTexture : m_HeartEmptyTexture, NULL, &heart);
    }
}

float Boss::query(int what, int index) const {
    switch (what) {
    case 0: return hasRoom() ? static_cast<float>(m_Lives) : -1.0f;
    case 1: return static_cast<float>(m_State);
    case 2: return static_cast<float>(m_Waves.size());
    case 3: return index >= 0 && index < static_cast<int>(m_Waves.size()) ? m_Waves[index].x : -1.0f;
    case 4: return static_cast<float>(m_Marks.size());
    case 5: return index >= 0 && index < static_cast<int>(m_Marks.size()) ? m_Marks[index].x : -1.0f;
    case 6: return index >= 0 && index < static_cast<int>(m_Marks.size()) && m_Marks[index].t >= MARK_SHOW ? 1.0f : 0.0f;
    case 7: return m_ButtonX;
    case 8: return m_RoomX;
    default: return -1.0f;
    }
}

#pragma once
#include <SDL.h>
#include <SDL_mixer.h>
#include <vector>

class Game;

// 돌탑 수호자, the boss at the top of DASH TOWER (the designer's plan 4:
// "마지막(더 타워)에서 보스도 나오게 해줘").
//
// The level marks the boss room with object 230 at its left edge. The room is
// ROOM_TILES wide and its right side is an iron gate that opens when the boss
// falls. When the cube walks in the fight starts, in rounds:
//   1. shock waves (spikes) slide along the floor toward the cube: jump them,
//   2. red marks show where stone spikes will fall: get out of the marks,
//   3. a lightning button appears on the floor: step on it to zap the boss.
// Three zaps and the boss falls. Each zap makes the next round a little harder.
// Everything is counted in 60 fps frames from the start of the round, so the
// fight is the same at every screen speed (the level checker relies on that).
class Boss {
public:
    static constexpr int MARKER_ID = 230;
    static constexpr int ROOM_TILES = 16;
    static constexpr int LIVES = 3;

    void init(Game *game);
    void destroy();
    // no boss (a level without a boss room)
    void clear();
    // the level has a boss room whose left edge is at x
    void setRoom(float x);
    inline bool hasRoom() const { return m_RoomX >= 0; }
    // back to the start of the fight (a new attempt)
    void restart();
    // moves the fight on; returns true when something hits the cube's box
    bool update(float deltaTime, const SDL_FRect &player, bool sim);
    void render() const;
    void renderLife() const;

    // walls of the room for the cube: the gate until the boss falls, and the
    // entrance while fighting
    inline bool gateClosed() const { return hasRoom() && m_State != State::OPEN; }
    inline bool fighting() const { return m_State == State::FIGHT || m_State == State::FALLING; }
    inline float roomX() const { return m_RoomX; }
    inline float gateX() const { return m_RoomX + ROOM_TILES * TILE; }

    // for the level checker: 0 hp, 1 state, 2 wave count, 3 wave x, 4 mark count,
    // 5 mark x, 6 mark danger (1 while spikes fall or stand), 7 button x (-1 none)
    float query(int what, int index) const;

private:
    static constexpr float TILE = 120.0f;
    enum class State { WAITING, FIGHT, FALLING, OPEN };
    struct Wave { float x; };
    struct Mark { float x; float t; };   // t: frames since it was shown

    Game *m_Game = nullptr;
    SDL_Renderer *m_Renderer = nullptr;
    SDL_Texture *m_BossTexture = nullptr;
    SDL_Texture *m_ButtonTexture = nullptr;
    SDL_Texture *m_GateTexture = nullptr;
    SDL_Texture *m_HeartTexture = nullptr;
    SDL_Texture *m_HeartEmptyTexture = nullptr;
    SDL_Texture *m_SpikeTexture = nullptr;
    SDL_Texture *m_NameTexture = nullptr;
    Mix_Chunk *m_ZapSound = nullptr;

    float m_RoomX = -1;
    State m_State = State::WAITING;
    int m_Lives = LIVES;
    int m_Round = 0;
    float m_Time = 0;        // frames since the round started
    float m_Flash = 0;       // white flash after a zap
    float m_Fall = 0;        // frames since the boss fell
    float m_Clock = 0;       // for the bobbing, never reset
    std::vector<Wave> m_Waves;
    std::vector<Mark> m_Marks;
    float m_ButtonX = -1;
    float m_ButtonTime = 0;
    int m_WavesSent = 0;
    bool m_MarksSent = false;

    int hits() const { return LIVES - m_Lives; }
    float waveSpeed() const;
    int waveCount() const;
    float waveGap() const;
    float rainAt() const;
    void startRound();
    void zap();
};

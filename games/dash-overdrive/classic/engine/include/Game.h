#pragma once
#include <stack>
#include <SDL.h>
#include <SDL_ttf.h>
#include <SDL_mixer.h>
#include "GameState.h"
#include "Background.h"
#include "Ground.h"
#include "Config.h"
#include <array>
#include <memory>
#include <vector>

class Game {
public:
    Game() {}
    ~Game() = default;
    Game(const Game &) = delete;
    Game &operator=(const Game &) = delete;
    int init();
    void quit();

    void update(float deltaTime);
    void render();
    void handleEvents();
    void incrementFrames();
    void updateFPS();

    void pushState(GameState &state);
    void popState();
    void popToRoot();
    void changeState(GameState &state);
    inline GameState *getState() const { return m_GameStates.top(); }

    inline SDL_Texture *getSkinTexture(int skin) const { return m_Skins[skin]; }
    // average colour of a skin, used for its death powder
    inline SDL_Color getSkinColor(int skin) const { return m_SkinColors[skin]; }
    inline int getSelectedSkin() const { return m_SelectedSkin; }
    bool isSkinUnlocked(int skin) const;
    // re-reads the shop skins the page has bought (Storage::BOUGHT_SKINS)
    void refreshBoughtSkins();
    void setSelectedSkin(int skin);

    inline SDL_Renderer *getRenderer() const { return m_Renderer; }
    inline bool isGameRunning() const { return m_IsGameRunning; }
    inline bool isMouseHeld() const { return m_IsMouseHeld; }
    inline bool isEscapeHeld() const { return m_IsEscapeHeld; }
    inline bool isSpaceHeld() const { return m_IsSpaceHeld; }
    inline bool isUpHeld() const { return m_IsUpHeld; }
    // tower floors: walk left and right
    inline bool isLeftHeld() const { return m_IsLeftHeld; }
    inline bool isRightHeld() const { return m_IsRightHeld; }
    inline bool isZHeld() const { return m_IsZHeld; }
    inline bool isXHeld() const { return m_IsXHeld; }
    inline int getWidth() const { return m_Width; }
    inline int getHeight() const { return m_Height; }
    inline int getScreenWidth() const { return m_ScreenWidth; }
    inline int getScreenHeight() const { return m_ScreenHeight; }
    inline SDL_FPoint getCameraPosition() const { return m_CameraPosition; }
    inline void setCameraPosition(SDL_FPoint newPosition) { m_CameraPosition = newPosition; m_TargetY = newPosition.y; } 
    inline void setCameraX(float x) { m_CameraPosition.x = x; }
    inline void setCameraY(float y) { m_CameraPosition.y = y; m_TargetY = y; }
    inline void smoothCameraYScroll(float targetY) { m_TargetY = targetY; }  
    inline SDL_Point getMousePosition() const { return m_MousePosition; }
    inline Ground &getGround() { return m_Ground; }
    inline Background &getBackground() { return m_Background; }
    inline void restartMenuLoop() { Mix_PlayMusic(m_MenuLoop, -1); }
    // Creator mode (the page turns it on when 1 3 5 7 0 is typed): every level
    // open, no deaths, hitboxes shown, nothing saved.
    inline bool isCreatorMode() const { return m_CreatorMode; }
    // logged in on the page: all levels and the tower (the page says so with classic_set_full)
    inline bool isFullVersion() const { return m_FullVersion; }
    inline void setFullVersion(bool on) { m_FullVersion = on; }
    void setCreatorMode(bool on);
    inline bool showHitboxes() const { return m_CreatorMode && m_ShowHitboxes; }
    inline void setShowHitboxes(bool on) { m_ShowHitboxes = on; }

private:
    SDL_Window *m_Window;
    SDL_Renderer *m_Renderer;
    std::array<SDL_Texture *, Config::SKIN_COUNT> m_Skins;
    std::array<SDL_Color, Config::SKIN_COUNT> m_SkinColors;
    int m_SelectedSkin = 0;
    int m_BoughtSkins = 0;
    int m_Gifts = 0;
    bool m_CreatorMode = false;
    bool m_FullVersion = true;
    bool m_ShowHitboxes = true;
    SDL_Texture *m_CreatorTexture = nullptr;
    SDL_Point m_MousePosition;
    SDL_FPoint m_CameraPosition = { 0, 0 };
    float m_TargetY = 0;
    Mix_Music *m_MenuLoop;
    Background m_Background;
    Ground m_Ground;
    std::stack<GameState *> m_GameStates;
    bool m_IsGameRunning = true;
    bool m_IsMouseHeld = false;
    bool m_IsEscapeHeld = false;
    bool m_IsSpaceHeld = false;
    bool m_IsUpHeld = false;
    bool m_IsLeftHeld = false;
    bool m_IsRightHeld = false;
    bool m_IsZHeld = false;
    bool m_IsXHeld = false;
    int m_Width;
    int m_Height = Config::HEIGHT;
    int m_ScreenWidth;
    int m_ScreenHeight;
    int m_Frames = 0;
    int m_CurrentFPS = 0;
};

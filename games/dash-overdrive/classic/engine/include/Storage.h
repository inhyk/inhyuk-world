#pragma once

// Small integers saved in the browser's localStorage under "dash-classic:<key>".
// Keys are numbers so no strings cross the JavaScript boundary.
namespace Storage {

constexpr int SKIN = 1;
constexpr int BOUGHT_SKINS = 2;    // one bit per shop skin, written by the page
constexpr int GIFTS = 3;
constexpr int TOWER_CLOCK = 4;     // when the clock door's wait began (seconds since 1970)
constexpr int MODE_SKIN = 10;      // + Gamemode number (ship 1 ... spider 5): the chosen colour           // one bit per present (bit 0: Christmas skin), written by the page
constexpr int BEST = 100;          // + level
constexpr int BEST_PRACTICE = 200; // + level
constexpr int COINS = 300;         // + level, one bit per coin

int getInt(int key, int fallback);
void setInt(int key, int value);

}

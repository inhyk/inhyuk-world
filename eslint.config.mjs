import { defineConfig, globalIgnores } from "eslint/config";
import globals from "globals";
import nextVitals from "eslint-config-next/core-web-vitals";
import nextTs from "eslint-config-next/typescript";

const eslintConfig = defineConfig([
  ...nextVitals,
  ...nextTs,
  // Override default ignores of eslint-config-next.
  globalIgnores([
    // Default ignores of eslint-config-next:
    ".next/**",
    "out/**",
    "build/**",
    "next-env.d.ts",
    "public/play/snowflow/**",
    "games/snowflow/tests/**",
    "public/play/valorant/**",
    "public/play/blocktopia/**",
    "public/play/free-drive/**",
    "public/play/mineral-valley/**",
    "public/play/puyo-puyo/**",
    "public/play/soccer/**",
    "public/play/pad-shop/**",
    "games/pad-shop/browser-check.mjs",
    "games/free-drive/public/models/draco/**",
    "public/play/deep-dig/**",
    "public/play/sky-obby/**",
    "public/play/keycap-tower/**",
    "public/play/social-game/**",
    "public/play/brickverse/**",
    "public/play/fat-tycoon/**",
    "public/play/mallang-escape/**",
    "games/social-game/tools/**",
    "games/keycap-tower/browser-check.mjs",
    "games/sky-obby/browser-check.mjs",
    "apps/jelly-tower/www/**",
    "apps/jelly-tower/ios/**",
  ]),
  // The game is plain browser JavaScript with no React. It gets one rule that
  // matters more there than anywhere else: a name that is used but never
  // defined. `node --check` cannot see that, the bundler will not stop for
  // it, and it surfaces at runtime as a broken button.
  {
    files: ["games/mallang-escape/main.js", "games/mallang-escape/core.mjs", "games/mallang-escape/src/**/*.js", "games/fat-tycoon/main.js", "games/fat-tycoon/core.mjs", "games/fat-tycoon/src/**/*.js", "games/brickverse/main.js", "games/brickverse/core.mjs", "games/brickverse/worlds.mjs", "games/brickverse/src/**/*.js", "games/social-game/main.js", "games/social-game/core.mjs", "games/social-game/src/**/*.js", "games/keycap-tower/main.js", "games/keycap-tower/core.mjs", "games/keycap-tower/world.mjs", "games/pad-shop/main.js", "games/pad-shop/core.mjs", "games/pad-shop/world.mjs", "games/mineral-valley/main.js", "games/mineral-valley/core.mjs", "games/mineral-valley/events.mjs", "games/mineral-valley/world.mjs", "games/snowflow/src/**/*.js", "games/valorant/src/**/*.{js,mjs}", "games/blocktopia/main.js", "games/free-drive/main.js", "games/free-drive/core.mjs", "games/free-drive/places.mjs", "games/free-drive/school.mjs", "games/free-drive/world.mjs", "games/free-drive/journey.mjs", "games/free-drive/law.mjs", "games/free-drive/police.mjs", "games/free-drive/online.mjs", "games/free-drive/room.mjs", "games/free-drive/ferrari.js", "games/deep-dig/main.js", "games/deep-dig/world.mjs", "games/deep-dig/core.mjs", "games/deep-dig/movement.mjs", "games/puyo-puyo/main.js", "games/puyo-puyo/calendar.mjs", "games/puyo-puyo/rewards.mjs", "games/puyo-puyo/creator.mjs", "games/puyo-puyo/ai-worker.js", "games/puyo-puyo/ai.mjs", "games/puyo-puyo/audio.mjs", "games/puyo-puyo/characters.mjs", "games/puyo-puyo/core.mjs", "games/puyo-puyo/effects.mjs", "games/puyo-puyo/ending.mjs", "games/puyo-puyo/input.mjs", "games/puyo-puyo/match.mjs", "games/puyo-puyo/missions.mjs", "games/puyo-puyo/online.mjs", "games/puyo-puyo/profile.mjs", "games/puyo-puyo/render.mjs", "games/puyo-puyo/room.mjs", "games/puyo-puyo/shop.mjs", "games/puyo-puyo/skins.mjs", "games/puyo-puyo/tower.mjs", "games/sky-obby/main.js", "games/sky-obby/core.mjs", "games/sky-obby/stages.mjs", "games/sky-obby/world.mjs"],
    languageOptions: {
      sourceType: "module",
      globals: { ...globals.browser, ...globals.es2022 },
    },
    rules: {
      "no-undef": "error",
      "no-unused-vars": ["warn", { args: "none", caughtErrors: "none" }],
      // The TypeScript preset reaches these files too; one report per name is enough.
      "@typescript-eslint/no-unused-vars": "off",
    },
  },
  {
    files: ["public/play/mettaton/*.mjs", "public/play/orbit-breaker/*.mjs", "public/play/undertale/*.mjs"],
    languageOptions: {
      sourceType: "module",
      globals: { ...globals.browser, ...globals.es2022 },
    },
    rules: { "no-undef": "error" },
  },
]);

export default eslintConfig;

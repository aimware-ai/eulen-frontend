/**
 * Stylelint enforces what the components' plain CSS must hold to (FRONTEND_TECH_STACK.md §3.14,
 * docs/design/12-design-system.md §6). Built-in rules, plus one local plugin for the physical sides a
 * shorthand hides (build-tools/stylelint-logical.ts); formatting is Prettier's, and correctness of
 * everything else is the browsers' and the end-to-end tests'.
 *
 * - **Logical direction only** (CLAUDE.md §5): no property, shorthand or value that names or sets a
 *   physical side. Block sides (`top`, `bottom`) are not banned: Eulen writes horizontally in both
 *   languages, so only the inline sides flip with the direction.
 * - **Tokens only** for color and motion: colors, durations and easing curves are written once, in
 *   `src/styles/`, and components use them by role. CSS's easing keywords (`linear`, `ease-out`) are
 *   not curves of Eulen's and may be named where a spec names them. Sizes are not checked here: a component's own
 *   measured geometry is its component tier and lives in its stylesheet, as its spec states
 *   (docs/design/05-layout.md §2).
 *
 * A deliberate exception is disabled for its one line, with its reason after `--`; a disable without
 * a reason fails.
 *
 * @type {import("stylelint").Config}
 */
export default {
  plugins: ["./build-tools/stylelint-logical.ts"],
  reportDescriptionlessDisables: true,
  reportInvalidScopeDisables: true,
  reportNeedlessDisables: true,
  rules: {
    "eulen/logical-shorthand": true,
    "property-disallowed-list": [
      [
        "left",
        "right",
        "/^(margin|padding|scroll-margin|scroll-padding)-(left|right)$/",
        "/^border-(left|right)(-|$)/",
        "/^border-(top|bottom)-(left|right)-radius$/",
      ],
      {
        message: (property) =>
          `"${property}" names a physical side: use its logical form (CLAUDE.md §5).`,
      },
    ],
    "declaration-property-value-disallowed-list": [
      {
        "/^(text-align|float|clear)$/": ["left", "right"],
        "/^(transition|transition-property)$/": [
          "/(^|[\\s,])(left|right|margin-left|margin-right|padding-left|padding-right)([\\s,]|$)/",
        ],
        // Safe-area insets are physical while Eulen's sides are logical, so a side never takes one
        // inset alone: it takes the larger of both, `env(safe-area-inset-left), env(safe-area-inset-right)`
        // in that order, which is right in either direction (docs/design/05-layout.md §6).
        "/^/": [
          "/safe-area-inset-left(,[^)]*)?\\)(?!,\\s*env\\(safe-area-inset-right)/",
          "/(?<!safe-area-inset-left(,[^)]*)?\\),\\s*env\\()safe-area-inset-right/",
        ],
        // A duration other than zero (`0s` is "at once", not a chosen length), in a transition, an
        // animation or a custom property.
        "/^(transition|animation)(-duration|-delay)?$|^--/": [
          "/(^|[\\s,(])(?!0+(\\.0+)?m?s\\b)\\d*\\.?\\d+m?s\\b/",
        ],
      },
      {
        message: (property, value) =>
          /safe-area-inset-(left|right)/.test(value)
            ? `"${property}: ${value}" gives a logical side one physical inset: take the larger of both (docs/design/05-layout.md §6).`
            : /\d(m?s)\b/.test(value)
              ? `"${property}: ${value}" writes a raw duration: durations are tokens (src/styles/tokens.css).`
              : `"${property}: ${value}" names a physical side: use its logical form (CLAUDE.md §5).`,
      },
    ],
    "color-no-hex": [
      true,
      { message: "Colors are tokens (src/styles/tokens-color.css): use a role, not a value." },
    ],
    // `white` and `black` inside `color-mix()` tint or shade a token by a stated amount (Button.md
    // §Color); a named color anywhere else is a raw color.
    "color-named": [
      "never",
      {
        ignore: ["inside-function"],
        message: "Colors are tokens (src/styles/tokens-color.css): use a role, not a name.",
      },
    ],
    "function-disallowed-list": [
      [
        "rgb",
        "rgba",
        "hsl",
        "hsla",
        "hwb",
        "lab",
        "lch",
        "oklab",
        "oklch",
        "color",
        "cubic-bezier",
        "steps",
        "linear",
      ],
      {
        message: (name) =>
          `"${name}()" writes a raw color or easing: use its token from src/styles/.`,
      },
    ],
  },
  overrides: [
    {
      // Where the values are written: the token files themselves, the app's and the marketing site's own.
      files: [
        "src/styles/tokens.css",
        "src/styles/tokens-color.css",
        "site/src/styles/site-tokens.css",
      ],
      rules: {
        "color-no-hex": null,
        "color-named": null,
        "function-disallowed-list": null,
        "declaration-property-value-disallowed-list": null,
      },
    },
  ],
};

# Engineering portfolio: Night yellow

## Direction

The palette is sodium yellow, ink and night blue. The homepage opens on yellow
with one large statement and a 3D machine that stands for the gateway: a shape
sorter takes three request shapes and sends out identical blocks. It stands on
the page's own yellow. The owner's photo is not used anywhere. Every page
closes on the same yellow. Inner pages are white, or night blue in the dark
theme, and use yellow only for buttons, the current page and selected filters.

Familjen Grotesk sets headings and body text. Spline Sans Mono is for code.
There are no uppercase labels, decorative marks or text entrance animations.
Motion explains the work: the gateway scene, the 45 pods retiring and the
corrected picture opening. The last two follow the scroll position.

## Homepage sections

| Section | Question it answers | Source |
|---|---|---|
| Opening | Who is this and what does he build? | `components/home-hero.tsx`, `components/gateway-scene.tsx`, `site.headline` |
| Platform | How do the parts fit together? | `components/platform-map.tsx` |
| Telemetry rewrite | What else does he run there? | `page.tsx`, from `experience` in `lib/content.ts` |
| Work history | Where else, and with what result? | `experience[].result` in `lib/content.ts` |
| vLLM patch | Can I check the work? | `projects` in `lib/content.ts` |
| Deckle | What has he shipped himself? | `components/deckle-grain.tsx` |
| Writing | What does he think about? | `getAllPosts()` |
| Books | What shaped that? | `books` in `lib/content.ts` |
| Reading room | What does he follow? | `getAllTechBlogs()`, newest article from five sources |

Rules for the evidence:

- The platform diagram states only what the public resume states. The resume
  does not say that tool calls pass through the gateway, so they have their own
  path.
- The vLLM figure is drawn to scale. `--px` is the CSS length of one image
  pixel; both shapes use it.
- The Deckle grain is a browser version and is labeled as one. The slider
  changes opacity only, as in the app, and the overlay ignores the pointer.

## Implementation map

| Concern | Source |
|---|---|
| Light, dark and print tokens, spacing, homepage type | `tokens.css` |
| Tailwind aliases, article, print and shared utilities | `globals.css` |
| Base access, focus, overflow and typography rules | `base.css` |
| Header, footer, surfaces, buttons and inner pages | `portfolio.css` |
| Homepage sections | `homepage.css` |
| Social cards | `../lib/og.tsx`, `_og-fonts/` |
| Icons | `../../scripts/fox-favicon.svg`, `npm run generate:favicon` |

## Layout and behavior

- Content is at most 1320px wide with fluid gutters. Homepage sections are
  full-width bands with a `.site-wrap` inside. Text tracks use
  `minmax(0, 1fr)`.
- The opening stacks at 860px, the other sections at 760px. Navigation becomes a
  native `<details>` menu at 960px and works without JavaScript. Escape returns
  focus to it.
- `.on-signal` and `.on-night` re-point the semantic tokens, so text, links,
  borders and focus rings keep their contrast on colored surfaces in both themes.
- Main controls are at least 44px tall. The gateway machine can be paused and
  stops while off screen. Reduced motion, no JavaScript and no WebGL show its
  still image and never load three.js; the scroll figures show their end state.
- Archive search and topic filters restore from the URL. The reading room is
  server-rendered, 50 entries per page, with search through a GET form.
- Print uses its own token set and hides navigation, footer, buttons and grain.

## Assets

The Deckle images are native view renders of the app. `paper-grain.png` is a
generated seamless tile. `gateway-*.webp` are frames of our own 3D scene, drawn
with three.js (MIT). Familjen Grotesk is under the SIL Open Font License
(`_og-fonts/FamiljenGrotesk-OFL.txt`).

## Verification

Run `npm run build` and `npm run lint`. Against a production server, run
`npm run design-check`, `npm run ui-check` and `npm run seo-check`. Browser suites
use an existing Playwright through `PLAYWRIGHT_PATH`. These checks are regression
evidence, not a screen-reader certification.

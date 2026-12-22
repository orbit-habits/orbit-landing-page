# Orbit Landing Page

Landing page for Orbit, an AI that tracks habits. Orbit is the app, its AI and its mascot, and the page is built around the mascot. The home page shows one 3D scene in each section. Static Astro and Tailwind site, deployed on Render at useorbit.org through the manual release workflow. Sibling repos: `../orbit-ui-mobile` (app monorepo) and `../orbit-api` (.NET API).

## Design system (mirrored, not owned)

- The canon is `orbit-ui-mobile/DESIGN.md`. Its part `### The landing page` holds the design rules of this site, and that part wins here. The drawing is `orbit-ui-mobile/design/canvas/Orbit Landing.dc.html`.
- This repository mirrors the colour tokens of `DESIGN.md`. When `DESIGN.md` changes a token value, update the mirror in the same task.
- Never invent a colour, a font or a radius. The colours of the 3D objects live in `src/scene/`. The fonts are Space Grotesk, Geist and Geist Mono. Write no em dash in copy.
- The font files live in `src/assets/fonts/`. `src/styles/fonts.css` names them. Never use an inline font style, because the security header of the site refuses it.
- The home page is two flat papers, dark and light. Each section fills one paper from edge to edge, and the papers alternate. The page shows both papers in each mode of the device. Use no glow and no gradient wash.
- The 404 page and the page of the waitlist link have the look of the home page. Each one has one scene.
- The hero is centred on the dark paper: the scene, the headline, the sentence field, the supporting line, the buttons, the downloads and three phones. Never put the text on one side and a picture on the other.
- The three phones are HTML with dark screens: Hoje on the left, the Orbit conversation in the centre and Calendário on the right. The centre phone stands upright in front. The side phones tilt away and stand behind it.
- A phone has a generic frame. Draw no island, notch, sensor cutout or side button. A phone has no focus stop and does not scroll or float.
- The orange fills the main buttons and the whole Pro plan. The second part of each title takes the accent of its paper.
- A short line above a title is the voice of Orbit, in the first person.
- Orbit is large and alive in each scene. It keeps one planet, two eyes, one ring and one orange moon. It is never sad.
- Six objects stand for the habits: the shoe, the clock, the medicine bottle, the plant, the glass and the book. No object has a face.
- Use no `transition-all` and no `h-screen` (use `min-h-dvh`).
- On the home page, each interactive element has one role, and the role sets its hover, press and focus ring:
  - Button: the fill changes and the button lifts on hover. The button shrinks on press.
  - Quiet button and menu link: a neutral fill and the main text colour on hover.
  - Footer link: the main text colour and an underline on hover.
  - Question row: the accent on hover.
  - Text field: keeps its ring on hover and takes a 2px orange focus ring.
  - Bar and day: feedback paints only its own mark.
- Each control shows a visible focus ring. A disabled control shows no hover and no press.
- `public/brand/` holds byte copies of the mascot files of `orbit-ui-mobile/design/brand/`.

## The 3D scenes

- `src/scene/` holds all the 3D code. It uses `three` from npm, never from a CDN.
- One WebGL renderer draws every scene and copies each picture to the 2D canvas of its scene. Never create a second renderer.
- The 3D starts after the words. No text, button or form waits for it. Load `src/scene/` only with a dynamic import.
- Each section has one scene, and the scene shows what the title says. The section of the three facts has one small scene for each fact.
- A scene is a function of time. It repeats without an action of the visitor.
- A scene stops when it is out of view.
- Each scene has a still picture in the built HTML, in `src/assets/scenes/`, for a phone width and a computer width. It shows the first live frame, so the room is never empty. The live scene fades in over it, and then the picture goes away. A scene that does not load keeps its picture. Reduced motion shows only the picture of the still second.
- After a change of a scene, of the size of a canvas or of a card that a scene follows, run `node tools/render-stills.mjs` and commit the pictures. The hero picture loads first, and the others load when they come near.
- One button on each page pauses all the motion and starts it again. New motion obeys this button.
- The page stays complete without WebGL and without JavaScript. Put each word, link and price in the built HTML. The still pictures stay in the page then, and the room of each scene stays open.
- A canvas with no information of its own has `aria-hidden="true"`. The canvas of the hero has a label in both languages.
- The files in `src/scene/things/` hold the shapes of the six objects and the fall of the hero. A program wrote them. Never edit them by hand.

## i18n

Every user-facing string needs a key in both tables of `src/i18n/translations.ts`. "Orbit" stays untranslated.

## Commands

The CI gates are `format:check`, `check`, `lint`, `test` and `build`. CI is `.github/workflows/build.yml`; read it. `lighthouserc.json` holds the Lighthouse limits. The script limit is the measured size of the page. Never raise the other limits.

## Git workflow

- Branches: `feature/`, `fix/` and `chore/`. Squash merge only. Never reuse a merged branch.
- End a pull request body with `Tracks orbit-habits/orbit-tickets#<n>`.

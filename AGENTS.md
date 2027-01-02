# Orbit site

Static Astro and Tailwind site of https://useorbit.org. Siblings: `orbit-ui-mobile` (apps) and `orbit-api`.

- The design rules of this site are the part `### The landing page` of `DESIGN.md` in `orbit-ui-mobile`. This repository mirrors its tokens, so a change of a token value there changes the mirror here.
- Each text has a key in both tables of `src/i18n/translations.ts`.
- `README.md`, part `The 3D scenes`, holds the traps of `src/scene/`. Read it before you change a scene.
- The gates of CI are `format:check`, `check`, `lint`, `test` and `build`. `lighthouserc.json` holds the speed limits.
- The fonts load only from `src/styles/fonts.css`, because the security header refuses an inline style.
- A merge does not deploy. The workflow `release.yml` does.
- A branch starts with `feature/`, `fix/` or `chore/`. A pull request ends with `Tracks orbit-habits/orbit-tickets#<n>`.

# CLAUDE.md

## Project overview

Custom CSS + JavaScript for the **AI Assist** Webflow page (site `64f08da4e7effe6dcb06d456`, currently built on the "Test" page `/test-2`, page id `67ab1e749e6e481c1f0b55f2`). Published to npm as the scoped package `@aw-webflow/ai-assist` and consumed via the jsDelivr CDN.

- `style.css` — only what Webflow classes can't express: JS-toggled states, keyframes, and the HtmlEmbed widgets. It is shipped via the "AI Assist page CSS (from repo style.css)" HTML Embed at the top of `page_wrapper`, not the CDN. After editing it, run `npm run embed` and replace that embed's code with `dist/embed-style.html`.
- `script.js` — all interactions.

## Conventions

- All code in `script.js` must use `var` and ES5 syntax (no `let`/`const`, arrow functions, or template literals) for browser compatibility. It is served unbundled.
- Native Webflow elements use `aiast-*` classes (layout from the site's `u-*` utilities). HtmlEmbed markup uses `aiast-x-*` classes. JS hooks use `data-aiast="…"` attributes (Webflow's HTML import drops classes that have no CSS, so never rely on an unstyled class as a hook).
- Product-surface rows (`.aiast-pt`) can be reordered freely: each row's `data-aiast-screen` attribute names the screen it shows (0 queue, 1 incident, 2 workflows, 3 dashboard, which is their order in the three stage embeds). Without the attribute a row uses its position.
- Classes added by JS: `aiast-js` (html), `aiast-go`, `aiast-on`, `aiast-lit`, `aiast-open`, `aiast-closed`, `aiast-wait`, and `aiast-x-*` state classes inside embeds.
- Images and the film are Webflow assets (`aiast-*` file names) on `cdn.prod.website-files.com`, which sends CORS headers (needed for the WebGL texture).

## Deployment

1. Push to GitHub
2. Bump the version in `package.json`, then run `npm publish --access public`
3. jsDelivr serves `https://cdn.jsdelivr.net/npm/@aw-webflow/ai-assist@<version>/script.min.js`
4. Update the script tag in the page head custom code in Webflow (replace the `localhost:53429` dev tag)
5. CSS changes ship separately: `npm run embed`, paste into the page's CSS HTML Embed, publish

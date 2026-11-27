# @aw-webflow/ai-assist

Custom CSS + JS for the **AI Assist** page on the Atomicwork Webflow site (built on the `test` page, slug `/test-2`, for now).

- `style.css` — states, keyframes and the HtmlEmbed widgets (hero dither canvas, film, "You stay in control" tiles, CTA background). All selectors are prefixed `aiast-` / `aiast-x-`. **It is delivered through an HTML Embed on the page, not the CDN** (see below).
- `script.js` — interactions (ES5): hero intro + film, WebGL dither, words lighting up, sticky animated screenshot that follows the copy (each page reflows, then Service Assist slides in and answers; markup lives in three HTML Embeds inside `.aiast-shot-in`), suggestion pills, tile loops, "See what each one covers" toggle, FAQ.

Layout and typography of native elements live in Webflow classes (`aiast-*` + the site's `u-*` utilities).

## Usage via jsDelivr CDN

Add the script to the page's **head** custom code in Webflow:

```html
<script src="https://cdn.jsdelivr.net/npm/@aw-webflow/ai-assist@<version>/script.min.js"></script>
```

e.g. `https://cdn.jsdelivr.net/npm/@aw-webflow/ai-assist@1.0.0/script.min.js`

## CSS (HTML Embed)

All page CSS lives in the **"AI Assist page CSS (from repo style.css)"** HTML Embed at the top of `page_wrapper`.
After editing `style.css`:

```bash
npm run embed   # writes dist/embed-style.html (minified <style> block, checked against the 50k embed limit)
```

Paste the contents of `dist/embed-style.html` into that embed, then publish.

## Deployment Workflow

1. Push changes to GitHub
2. Bump the version in `package.json`
3. Run `npm publish --access public`
4. Update the `<link>` and `<script>` tags in Webflow to the new version

## Local Development

```bash
npm install
npm start   # serves http://localhost:53429/script.js
```

The test page's head code points at `http://localhost:53429/script.js` while developing. Chrome may ask to allow
local network access for `atomicwork.webflow.io` the first time.

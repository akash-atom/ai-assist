// Builds the HTML Embed contents for the Webflow page from style.css.
// usage: npm run embed  -> writes dist/embed-style.html (paste into the
// "AI Assist page CSS" HTML Embed at the top of page_wrapper in Webflow)
var fs = require('fs');
var path = require('path');

var css = fs.readFileSync(path.join(__dirname, 'style.css'), 'utf8')
  .replace(/\/\*[\s\S]*?\*\//g, '')
  .replace(/\s+/g, ' ')
  .replace(/\s*([{};])\s*/g, '$1')
  .replace(/;}/g, '}')
  .trim();

if (css.indexOf('</style') !== -1) { throw new Error('style.css must not contain </style'); }

var html = '<style data-aiast="styles">' + css + '</style>';
if (html.length > 50000) { throw new Error('Embed is ' + html.length + ' chars; Webflow embeds max out at 50,000'); }

fs.mkdirSync(path.join(__dirname, 'dist'), { recursive: true });
fs.writeFileSync(path.join(__dirname, 'dist', 'embed-style.html'), html);
console.log('dist/embed-style.html written (' + html.length + ' chars)');

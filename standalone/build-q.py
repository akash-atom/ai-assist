import re, sys, os
D = os.path.dirname(os.path.abspath(__file__))
st = open(os.path.join(D, 'stage.html')).read().replace('6b094c32e10aa48ef85dcdf2_aiast-sa-chat-queue.jpg', '6b10ffb30c5c94c508550927_aiast-sa-chat-queue-v2.jpg')
css = open(os.path.expanduser('~/Documents/GitHub/ai-assist/style.css')).read()

def grab(s, start):
    """outerHTML of the div starting at index start (balanced divs)."""
    depth = 0
    for m in re.finditer(r'<(/?)div\b', s[start:]):
        depth += -1 if m.group(1) else 1
        if depth == 0:
            e = start + m.end()
            return s[start:s.index('>', e) + 1]

ctx = re.search(r'<img class="aiast-x-ctx[^>]*>', st).group(0)
pgs = [m.start() for m in re.finditer(r'<div class="aiast-x-xpg', st)]
pg = grab(st, pgs[0])                      # queue page layer
chats = [m.start() for m in re.finditer(r'<div class="aiast-x-chat', st)]
chat = grab(st, chats[0])                  # queue chat
chat = re.sub(r'class="aiast-x-chat[^"]*"', 'class="aiast-x-chat"', chat, 1)
pg = re.sub(r'class="aiast-x-xpg[^"]*"', 'class="aiast-x-xpg aiast-x-on"', pg, 1)

markup = ('<div class="aiast-stage aiast-closed" data-aiast="q-stage"><div class="aiast-shot"><div class="aiast-shot-in">'
          + ctx + pg + '<div class="aiast-x-slot">' + chat + '</div></div></div></div>')

used = set()
for c in re.findall(r'class="([^"]*)"', markup):
    used.update(c.split())
used |= {'aiast-x-on', 'aiast-x-talk', 'aiast-x-done', 'aiast-x-narrow', 'aiast-x-sin', 'aiast-x-nt',
         'aiast-closed', 'aiast-wait', 'aiast-x-live', 'aiast-x-nope'}

def blocks(s):
    """split css text into (prelude, body) top-level blocks."""
    out, i = [], 0
    s = re.sub(r'/\*.*?\*/', '', s, flags=re.S)
    while True:
        j = s.find('{', i)
        if j < 0: break
        depth, k = 0, j
        while True:
            if s[k] == '{': depth += 1
            elif s[k] == '}':
                depth -= 1
                if depth == 0: break
            k += 1
        out.append((s[i:j].strip(), s[j + 1:k]))
        i = k + 1
    return out

def keep_sel(sel):
    cls = re.findall(r'\.(aiast-[\w-]+)', sel)
    if not cls: return False
    if 'aiast-js' in cls: return False
    return all(c in used for c in cls)

def filt(s):
    out = []
    for pre, body in blocks(s):
        if pre.startswith('@keyframes'):
            out.append(('kf', pre, body))
        elif pre.startswith('@media') or pre.startswith('@supports'):
            inner = filt(body)
            if inner: out.append(('at', pre, inner))
        else:
            sels = [x.strip() for x in pre.split(',') if keep_sel(x.strip())]
            if sels: out.append(('r', ','.join(sels), body))
    return out

tree = filt(css)
def flat(t):
    s = ''
    for k, p, b in t:
        if k == 'at': s += p + '{' + flat(b) + '}'
        elif k == 'r': s += p + '{' + b.strip() + '}'
    return s
rules = flat(tree)
names = set(re.findall(r'(aiast-[\w-]+)', rules))
kfs = ''.join(p + '{' + b + '}' for k, p, b in tree if k == 'kf' and p.split()[1] in names)
# frame: what the Webflow classes give the stage on the AI Assist page
# own width: the parent may be a flex item with no width of its own (it sized to the image this replaces)
frame = ('.aiast-stage{position:relative;width:min(676px,calc(100vw - 60px));max-width:100%;margin:0 auto}'
         '@media (min-width:992px){.aiast-stage{width:min(676px,48vw)}}'
         '.aiast-shot{position:relative;width:100%;aspect-ratio:676/633;overflow:hidden;border-radius:12px;background:#F3EEF6}'
         '.aiast-shot-in{position:absolute;left:0;top:0;width:676px;height:633px;transform-origin:0 0}')
style = re.sub(r'\s*\n\s*', '', frame + rules + kfs)

js = open(os.path.join(D, 'player-q.js')).read()
js = re.sub(r'^\s*//.*$', '', js, flags=re.M)
js = re.sub(r'\n\s*', '\n', js).strip()

out = ('<!-- Service Assist: "Know what to pick up first" queue animation. Standalone; safe to use on any page. -->'
       '<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600&display=swap">'
       '<style>' + style + '</style>' + markup + '<script>' + js + '</script>')
urls = re.findall(r'https://cdn\.prod\.website-files\.com/[^"\')\s]+', out)
out = out.replace('aiast', 'aiq')
for u in urls:  # asset file names keep their real names
    out = out.replace(u.replace('aiast', 'aiq'), u)
open(os.path.join(D, 'embed-q.html'), 'w').write(out)
print('chars', len(out), 'css', len(style), 'markup', len(markup), 'js', len(js))

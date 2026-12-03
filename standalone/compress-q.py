import re
s=open('embed-q.html').read()
T=('<i{P} style="--wl:13px;--wt:{a}px;--ww:546px;--wh:1px;--nw:198.6px;background:#E6EDF3;"></i>'
 '<i{P} style="--wl:13.5px;--wt:{b}px;--ww:10px;--wh:10px;background:#E3EAF0;border-radius:3px;"></i>'
 '<i{P} style="--wl:29.5px;--wt:{c}px;--ww:{w1}px;--wh:4.5px;--nw:{n1}px;background:#DDE4EC;border-radius:2.2px;"></i>'
 '<i{P} style="--wl:29.5px;--wt:{d}px;--ww:{w2}px;--wh:4.5px;--nw:{n2}px;background:#E4EBF1;border-radius:2.2px;"></i>'
 '<i{P} style="--wl:279px;--wt:{b}px;--ww:54px;--wh:10px;--nl:188px;--nw:24px;background:#E5ECF2;border-radius:4px;"></i>'
 '<i{P} style="--wl:345px;--wt:{b}px;--ww:46px;--wh:10px;--no:0;--nl:323px;background:#EBE3DE;border-radius:4px;"></i>'
 '<i{P} style="--wl:409px;--wt:{e}px;--ww:12px;--wh:12px;--no:0;--nl:387px;background:#E8DCCB;border-radius:6px;"></i>'
 '<i{P} style="--wl:435px;--wt:{f}px;--ww:44px;--wh:4.5px;--no:0;--nl:413px;background:#E4EBF1;border-radius:2.2px;"></i>'
 '<i{P} style="--wl:499px;--wt:{f}px;--ww:40px;--wh:4.5px;--no:0;--nl:477px;background:#E4EBF1;border-radius:2.2px;"></i>')
parts=re.split(r'\{(\w+)\}',T); pat=''; seen=set()
for idx,p in enumerate(parts):
    if idx%2==0: pat+=re.escape(p); continue
    if p in seen: pat+='(?P=%s)'%p
    else:
        seen.add(p); pat+=('(?P<P>(?: class="aiq-x-ph")?)' if p=='P' else '(?P<%s>[\\d.]+)'%p)
ms=list(re.finditer(pat,s)); print('rows',len(ms))
start,end=ms[0].start(),ms[-1].end()
assert s[start:end]==''.join(m.group(0) for m in ms), 'gap'
rows=[[m.group(k) for k in ['a','b','c','d','e','f','w1','n1','w2','n2']]+['1' if m.group('P') else '0'] for m in ms]
js_rows='['+','.join('['+','.join(r)+']' for r in rows)+']'
gen=("var ROWS = %s;\nvar h = '';\nROWS.forEach(function (r) {\nvar P = r[10] ? ' class=\"' + X + 'ph\"' : '';\n"
 "function i(st) { return '<i' + P + ' style=\"' + st + '\"></i>'; }\n"
 "h += i('--wl:13px;--wt:' + r[0] + 'px;--ww:546px;--wh:1px;--nw:198.6px;background:#E6EDF3;') +\n"
 "i('--wl:13.5px;--wt:' + r[1] + 'px;--ww:10px;--wh:10px;background:#E3EAF0;border-radius:3px;') +\n"
 "i('--wl:29.5px;--wt:' + r[2] + 'px;--ww:' + r[6] + 'px;--wh:4.5px;--nw:' + r[7] + 'px;background:#DDE4EC;border-radius:2.2px;') +\n"
 "i('--wl:29.5px;--wt:' + r[3] + 'px;--ww:' + r[8] + 'px;--wh:4.5px;--nw:' + r[9] + 'px;background:#E4EBF1;border-radius:2.2px;') +\n"
 "i('--wl:279px;--wt:' + r[1] + 'px;--ww:54px;--wh:10px;--nl:188px;--nw:24px;background:#E5ECF2;border-radius:4px;') +\n"
 "i('--wl:345px;--wt:' + r[1] + 'px;--ww:46px;--wh:10px;--no:0;--nl:323px;background:#EBE3DE;border-radius:4px;') +\n"
 "i('--wl:409px;--wt:' + r[4] + 'px;--ww:12px;--wh:12px;--no:0;--nl:387px;background:#E8DCCB;border-radius:6px;') +\n"
 "i('--wl:435px;--wt:' + r[5] + 'px;--ww:44px;--wh:4.5px;--no:0;--nl:413px;background:#E4EBF1;border-radius:2.2px;') +\n"
 "i('--wl:499px;--wt:' + r[5] + 'px;--ww:40px;--wh:4.5px;--no:0;--nl:477px;background:#E4EBF1;border-radius:2.2px;');\n});\n"
 "pg.querySelector('.' + X + 'xser').insertAdjacentHTML('beforebegin', h);\n") % js_rows
out=s[:start]+s[end:]
out=out.replace("function fit() {", gen+"function fit() {",1)
open('embed-q2.html','w').write(out); print(len(s),len(out))

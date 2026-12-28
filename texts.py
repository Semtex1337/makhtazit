# numbered list of every text a player sees, read from the game itself
import re
H=re.compile('[\u0590-\u05ff]'); n=0; out=['# כל הטקסטים במשחק מכתזית','','כדי לשנות משהו, כתבו לי את המספר ואת הנוסח החדש. N הוא מספר שהמשחק ממלא.','']
def nice(t):
    t=re.sub(r'\$\{K\.third\}','12',t); t=re.sub(r'\$\{K\.(gain)\}','30',t); t=re.sub(r'\$\{K\.heal\}','15',t); t=re.sub(r'\$\{K\.ok\}','6',t); t=re.sub(r'\$\{K\.miss\}','10',t); t=re.sub(r'\$\{K\.fw\.leak\}','10',t); t=re.sub(r'\$\{K\.rounds\.length\}','5',t)
    return re.sub(r'\$\{(?:[^{}]|\{[^{}]*\})*\}','N',re.sub(r'</?b>','',t)).replace('|','/').strip()
def strs(l): return [t for m in re.finditer(r"'((?:[^'\\\n]|\\.)*)'|`((?:[^`\\]|\\.)*)`",l) for t in m.groups() if t and H.search(t)]
def sec(t): out.extend(['','## '+t,''])
def add(*ts):
    global n; n+=1; out.append(f"{n}. "+' · '.join(('**'+nice(t)+'**' if i==0 and len(ts)>1 else nice(t)) for i,t in enumerate(ts)))
h=open('game/index.html').read(); f=open('game/ftue.js').read().split('\n'); g=open('game/game.js').read().split('\n'); a=open('game/art.js').read()
def between(s,x,y): return s[s.index(x)+len(x):s.index(y,s.index(x))]
sec('מסך הפתיחה'); st=between(h,'<h1>','</section>')
for t in re.split(r'</h1>|</p>|</button>|</small>',st):
    if '<li>' in t:
        for li in re.findall(r'<b>(.*?)</b>(.*?)</span>',t): add(*li)
        t=t.split('</ul>')[1]
    t=re.sub('<[^>]*>','',t).strip()
    if H.search(t): add(t)
sec('הדרכה: כותרת · הסבר · שורה בזמן הביצוע')
for l in f:
    s=strs(l)
    if re.match(r'\s+(\w+): (\{|tool\()',l) and len(s)>1: add(*s)
add('סבבה, הבנתי'); add('דלגו, נסתדר לבד')
for l in f:
    if not re.match(r'\s+(\w+): (\{|tool\()',l):
        for t in strs(l): add(t)
i0=lambda k:next(i for i,l in enumerate(g) if k in l)
ups,pick,cards=i0('זרם ישר'),i0("'שקט פה. חשוד'"),i0('const CARDS'); ev=i0('const EVENTS')
sec('כתוביות והודעות בזמן המשחק'); seen=set()
def flat(ls):
    for l in ls:
        if 'aria-label' in l and '<button' in l: continue
        for t in strs(l):
            if nice(t) not in seen and '<' not in re.sub('</?b>','',t): seen.add(nice(t)); add(t)
flat(g[:ev])
sec('אירועים: פס צהוב'); flat(g[ev:ups])
sec('שיפורים (צ׳ופרים)')
for l in g[ups:ups+4]:
    for k in re.findall(r"\w+: \[('.*?'|`.*?`), ('.*?'|`.*?`)\]",l): add(k[0][1:-1],k[1][1:-1])
sec('סוף סיבוב וסוף לילה'); flat(g[pick:cards]); add('הולך מצוין עם N (תווית על צ׳ופר)'); add('נו, עוד לילה אחד (כפתור)')
sec('כלים והודעות שליטה'); flat(g[cards:])
sec('מסך ההגדרות')
for t in re.findall(r'>([^<>]+)<',between(h,'<dialog','</dialog>')):
    if H.search(t): add(t)
sec('מדים ושלטים'); add('בלאגן'); add('אמון'); add('נעצרו'); add('סיבוב'); add('מים'); add('חדש (תווית על כלי)')
for t in strs(a): add(t+(' (על המכתזית)' if t=='משטרה' else ' (שלט)')) if t not in seen else None; seen.add(t)
t='\n'.join(out)+'\n'
for x,y in (('נשאר אחד עקשן · עוד N מגינים עליו · . תמשיכו להתיז','עוד N מגינים עליו. תמשיכו להתיז (כשנשאר אחד: "נשאר אחד עקשן")'),('· ל"ג בעומר זה לא היום. הזיזו','· (במחשב) ל"ג בעומר זה לא היום. הזיזו')):
    assert t.count(x)==1,x; t=t.replace(x,y)
open('TEXTS.md','w').write(t); print(n)

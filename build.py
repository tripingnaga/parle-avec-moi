"""Turns notes.src.txt into notes.html (web), notes-data.js (practice cards) and print.html (for the PDF)."""
import html, json, re, pathlib
here = pathlib.Path(__file__).parent
def fmt(s): return re.sub(r'\*\*(.+?)\*\*', r'<b>\1</b>', html.escape(s.strip(), quote=False))
out, decks, toc = [], [], []
mode, day = None, ''
def close():
    global mode
    if mode == 'vocab': out.append('</tbody></table>')
    if mode == 'grid': out.append('</tbody></table></div>')
    mode = None
for line in (here/'notes.src.txt').read_text('utf8').splitlines():
    line = line.rstrip()
    if not line: close(); continue
    if line.startswith('## '):
        close(); t = line[3:]; out.append(f'<h3>{fmt(t)}</h3>')
        decks.append({'day': day, 'title': t.split(' / ')[0], 'cards': []})
    elif line.startswith('# '):
        close()
        if day: out.append('</section>')
        day = line[2:]; i = len(toc); toc.append(day)
        out.append(f'<section id="d{i}"><h2>{fmt(day)}</h2>')
    elif line.startswith('! '): close(); out.append(f'<p class="fix"><b>Correction</b> {fmt(line[2:])}</p>')
    elif line.startswith('> '): close(); out.append(f'<p class="tip">{fmt(line[2:])}</p>')
    elif line.startswith('@ '):
        close(); p = [x.strip() for x in line[2:].split('|')]
        out.append(f'<div class="verb"><p><b lang="fr">{p[0]}</b> · {p[1]} · <span lang="hi">{p[2]}</span></p><ul lang="fr">'
                   + ''.join(f'<li>{fmt(x)}</li>' for x in p[3:]) + '</ul></div>')
    elif line.startswith('||'):
        close(); mode = 'grid'
        out.append('<div class="scroll"><table class="grid"><thead><tr>' + ''.join(f'<th>{fmt(x)}</th>' for x in line[2:].split('|')) + '</tr></thead><tbody>')
    elif line.startswith('|'): out.append('<tr>' + ''.join(f'<td>{fmt(x)}</td>' for x in line[1:].split('|')) + '</tr>')
    elif '|' in line:
        if mode != 'vocab':
            close(); mode = 'vocab'
            out.append('<table class="vocab"><thead><tr><th>Français</th><th>Sounds like</th><th>English</th><th>हिन्दी</th></tr></thead><tbody>')
        f, s, e, h = [x.strip() for x in line.split('|')]
        out.append(f'<tr><td lang="fr">{fmt(f)}</td><td lang="hi">{fmt(s)}</td><td>{fmt(e)}</td><td lang="hi">{fmt(h)}</td></tr>')
        decks[-1]['cards'].append([f, s, e, h])
    else: close(); out.append(f'<p>{fmt(line)}</p>')
close(); out.append('</section>')
nav = '<nav class="toc">' + ''.join(f'<a href="#d{i}">{fmt(t)}</a>' for i, t in enumerate(toc)) + '</nav>'
body = nav + '\n'.join(out)
(here/'notes.html').write_text(body, 'utf8')
decks = [d for d in decks if d['cards']]
(here/'notes-data.js').write_text('window.DECKS=' + json.dumps(decks, ensure_ascii=False) + ';\n', 'utf8')
(here/'print.html').write_text('<!doctype html><html lang="en"><meta charset="utf-8"><title>French class notes, 14 to 23 December 2026</title><link rel="stylesheet" href="style.css"><link rel="stylesheet" href="print.css"><body class="print"><h1>French class notes</h1><p class="lede">14 to 23 December 2026 · Français, English, हिन्दी</p><p>“Sounds like” is an approximate guide in Hindi script. Red notes correct mistakes found in the class sheets.</p>' + body + '</body></html>', 'utf8')
print(len(decks), 'decks', sum(len(d['cards']) for d in decks), 'cards')

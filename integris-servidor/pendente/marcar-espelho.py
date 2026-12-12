"""Marca apps como espelho no inicio/js/apps.js (só uma janela do site no Launcher).
Uso: python3 marcar-espelho.py <apps.js baixado do site> <saída> publish [outro ...]
Pedido do Marlon (12/12/2026): Assistidos (id publish) é espelho."""
import re, sys
ent, sai, ids = sys.argv[1], sys.argv[2], sys.argv[3:]
s = open(ent, encoding='utf-8').read()
for i in ids:
    pad = re.compile(r"(\{\s*id:\s*'" + re.escape(i) + r"'[^\n]*?url:\s*'[^']*',)(?![^\n]*launcher:)")
    s, n = pad.subn(r"\1 launcher: 'espelho',", s, count=1)
    if not n and not re.search(r"id:\s*'" + re.escape(i) + r"'[^\n]*launcher:\s*'espelho'", s): sys.exit('não achei ' + i)
open(sai, 'w', encoding='utf-8').write(s)
print('ok', ids)

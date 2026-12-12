"""Painéis (12/12/2026): o Painel TV vira "Painéis" no inicio/js/apps.js e entra no Integris Launcher instalado (launcher: true).
Uso: python3 paineis-catalogo.py <apps.js baixado do site> <saída>
O id 'painel', o endereço /app_painel/ e o ícone ficam como estão. Muda só o que aparece escrito:
- nome 'Painel TV' -> 'Painéis' e a descrição;
- launcher: true depois do url (o Launcher guarda o app inteiro e ele abre sem internet; não é espelho);
- "datas do Painel TV" na descrição do Calendário -> "datas dos Painéis";
- a nota do DEV (atualizado e o texto).
Pode rodar de novo no arquivo já mudado: não duplica nada."""
import re, sys

ent, sai = sys.argv[1], sys.argv[2]
s = open(ent, encoding='utf-8').read()

linha = re.compile(r"(\{\s*id:\s*'painel',\s*)nome:\s*'[^']*',(\s*)")
s, n = linha.subn(lambda m: m.group(1) + "nome: 'Painéis'," + (m.group(2) if m.group(2).strip() == '' else ' '), s, count=1)
if not n: sys.exit("não achei a linha do id 'painel'")

# launcher: true logo depois do url (só se a linha ainda não tiver launcher)
url = re.compile(r"(\{\s*id:\s*'painel',[^\n]*?url:\s*'/app_painel/',)(?![^\n]*launcher:)")
s, _ = url.subn(r"\1 launcher: true,", s, count=1)
if not re.search(r"id:\s*'painel',[^\n]*launcher:\s*true", s): sys.exit('não consegui pôr launcher: true')

# descrição (a linha de baixo da do painel)
desc = re.compile(r"(\{\s*id:\s*'painel',[^\n]*\n\s*desc:\s*)'[^']*'")
s, n = desc.subn(r"\1'Painéis da casa: TV, PC e celular, cada um com os seus canais e telas. Admin, Publicar e os apps (TV Android e celular).'", s, count=1)
if not n: print('aviso: não achei a descrição do painel (nada mudou nela)')

s = s.replace('datas do Painel TV', 'datas dos Painéis')

nota = re.compile(r"(\n\s*painel:\s*\{\s*atualizado:\s*)'[^']*'(,\s*dev:\s*)'[^']*'")
s, n = nota.subn(r"\1'2026-12-12'\2'Painéis (TV, PC e celular) + Admin + Publicar. Painéis novos em D.multi (rascunho); aparelhos pareados por token só de leitura (api/aparelho.php). Apps Android em paineis-android/ (GitHub Releases paineis-ultima). Compras e contas vivem aqui por enquanto.'", s, count=1)
if not n: print('aviso: não achei a nota do DEV do painel')

open(sai, 'w', encoding='utf-8').write(s)
print('ok: Painéis, launcher: true')

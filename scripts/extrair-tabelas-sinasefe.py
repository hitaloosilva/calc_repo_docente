#!/usr/bin/env python3
"""
Extrai as tabelas salariais docentes (EBTT) dos PDFs do SINASEFE usando as
coordenadas das palavras (pdftotext -bbox), reconstruindo as colunas.

    python3 scripts/extrair-tabelas-sinasefe.py .preview/docs/doc_29409.bin

Saída: JSON com blocos {regime, vigencia, linhas: [{classe, nivel, vb, cols}]}
"""
import json
import re
import subprocess
import sys
import xml.etree.ElementTree as ET

NS = {'x': 'http://www.w3.org/1999/xhtml'}
NUM = re.compile(r'^\d{1,3}(?:\.\d{3})*,\d{2}$')


def palavras(pdf):
    xml = subprocess.run(['pdftotext', '-bbox', pdf, '-'],
                         capture_output=True, text=True, check=True).stdout
    raiz = ET.fromstring(xml)
    paginas = []
    for pagina in raiz.findall('.//x:page', NS):
        ws = []
        for w in pagina.findall('x:word', NS):
            ws.append({
                'x': float(w.get('xMin')), 'y': float(w.get('yMin')),
                'x2': float(w.get('xMax')), 'y2': float(w.get('yMax')),
                't': (w.text or '').strip(),
            })
        paginas.append(ws)
    return paginas


def agrupar_linhas(ws, tol=5.0):
    linhas, atual, ultimo = [], [], None
    for w in sorted(ws, key=lambda w: (w['y'], w['x'])):
        if ultimo is not None and abs(w['y'] - ultimo) > tol:
            linhas.append(atual)
            atual, ultimo = [], w['y']
        atual.append(w)
        ultimo = w['y'] if ultimo is None else (ultimo + w['y']) / 2
    if atual:
        linhas.append(atual)
    return [sorted(l, key=lambda w: w['x']) for l in linhas]


def texto(linha):
    return ' '.join(w['t'] for w in linha)


def valor(t):
    return float(t.replace('.', '').replace(',', '.'))


def extrair(pdf):
    blocos = []
    regime = None
    vigencia = None

    for ws in palavras(pdf):
        for linha in agrupar_linhas(ws):
            txt = texto(linha)

            m = re.search(r'Regime de Trabalho\s*[–-]?\s*(20|40|DEDICA[ÇC][ÃA]O EXCLUSIVA)', txt, re.I)
            if m:
                r = m.group(1).lower()
                regime = {'20': '20h', '40': '40h'}.get(r, 'de')
                continue

            m = re.search(r'Tabela [Ss]alarial (Atual|a partir de\s+(.+))', txt)
            if m:
                if m.group(1).lower() == 'atual':
                    vigencia = '2015-05'   # PL 4251/2015: tabela em vigor
                else:
                    vigencia = normaliza_data(m.group(2))
                bloco = {'regime': regime, 'vigencia': vigencia, 'linhas': [], 'cols': None}
                blocos.append(bloco)
                continue

            if not blocos:
                continue

            # linha de classe (o rótulo é centralizado verticalmente e pode vir só)
            achou_classe = None
            for w in linha:
                if re.match(r'^(DI{1,2}V?|TITULAR)$', w['t'], re.I):
                    achou_classe = normaliza_classe(w['t'])
            if achou_classe:
                blocos[-1]['classe_atual'] = achou_classe

            nums = [w for w in linha if NUM.match(w['t'])]
            if len(nums) < 4:
                continue
            classe = blocos[-1].get('classe_atual')
            if not classe:
                continue
            nivel = [w for w in linha if re.match(r'^\d$', w['t']) and w['x'] < nums[0]['x']]
            if not nivel:
                continue

            blocos[-1]['linhas'].append({
                'classe': classe,
                'nivel': int(nivel[0]['t']),
                'nums': [{'x': w['x'], 'v': valor(w['t'])} for w in nums],
            })

    for b in blocos:
        if not b['linhas']:
            continue
        xs = sorted(n['x'] for l in b['linhas'] for n in l['nums'])
        grupos = []
        for x in xs:
            if grupos and x - grupos[-1][-1] <= 25:
                grupos[-1].append(x)
            else:
                grupos.append([x])
        centros = [sum(g) / len(g) for g in grupos]
        nomes = []
        for i in range(len(centros)):
            if i == 0:
                nomes.append('vb')
            else:
                nomes.append('rt' if i % 2 == 1 else 'tot')
        for l in b['linhas']:
            celulas = {}
            for n in l['nums']:
                i = min(range(len(centros)), key=lambda k: abs(n['x'] - centros[k]))
                celulas[nomes[i]] = celulas.get(nomes[i], []) + [n['v']]
            l['celulas'] = {k: v[0] for k, v in celulas.items()}
            l.pop('nums', None)
        b['n_colunas'] = len(centros)

    return [b for b in blocos if b['linhas']]


def normaliza_classe(t):
    t = t.upper().replace(' ', '')
    if t in ('DI', 'D1'):
        return 'DI'
    if t in ('DII', 'D2'):
        return 'DII'
    if t in ('DIII', 'D3'):
        return 'DIII'
    if t in ('DIV', 'D4'):
        return 'DIV'
    return 'TITULAR'


def normaliza_data(t):
    meses = {'janeiro': '01', 'fevereiro': '02', 'março': '03', 'marco': '03',
             'abril': '04', 'maio': '05', 'junho': '06', 'julho': '07',
             'agosto': '08', 'setembro': '09', 'outubro': '10',
             'novembro': '11', 'dezembro': '12'}
    m = re.search(r'(\d{1,2})\s+de\s+([a-zç]+)(?:\s+de)?\s+(\d{4})', t, re.I)
    if m:
        return f"{m.group(3)}-{meses.get(m.group(2).lower(), '01')}"
    m = re.search(r'(\d{4})', t)
    return f"{m.group(1)}-01" if m else t


if __name__ == '__main__':
    pdf = sys.argv[1]
    destino = sys.argv[2] if len(sys.argv) > 2 else None
    dados = extrair(pdf)
    saida = json.dumps(dados, ensure_ascii=False, indent=1)
    if destino:
        open(destino, 'w').write(saida + '\n')
        print(f'{len(dados)} blocos -> {destino}')
    else:
        print(saida[:4000])

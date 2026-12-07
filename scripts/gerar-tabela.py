#!/usr/bin/env python3
"""
Gera data/salarios.yaml a partir dos valores publicados no material da campanha
e confere se os três totais divulgados são reproduzidos exatamente.

    python3 scripts/gerar-tabela.py

Âncora (tabela de referência de abril/2026, Lei 15.141/2025 — material da
campanha "Reposicionamento docente", doutorado em dedicação exclusiva).
Os demais regimes e titulações são derivados proporcionalmente, preservando os
totais publicados.
"""

from pathlib import Path

RAIZ = Path(__file__).resolve().parent.parent
DESTINO = RAIZ / "data" / "salarios.yaml"

FATOR_ANUAL = 13 + 1 / 3          # 12 salários + 13º + 1/3 de férias
MESES_DEGRAU = 24                 # progressão a cada 24 meses
MESES_ATRASO = 12                 # tempo já cumprido que foi zerado

# Doutorado · dedicação exclusiva (valores do material da campanha)
DOUTORADO_DE = [
    14579.19, 15308.15, 16073.55, 16877.23, 20674.61,
    21708.34, 22793.76, 23933.44, 26326.81,
]

# Totais divulgados, usados como conferência
TOTAIS_PUBLICADOS = {
    "doutorado_de": 156634.93,
    "doutorado_40h": 94982.80,
    "mestrado_de": 87016.27,
}

NIVEIS = {
    9: ["B1", "B2", "B3", "B4", "C1", "C2", "C3", "C4", "Titular"],
    8: ["B1", "B2", "B3", "B4", "C1", "C2", "C3", "C4"],
    4: ["B1", "B2", "B3", "B4"],
}

FATOR_40H = TOTAIS_PUBLICADOS["doutorado_40h"] / TOTAIS_PUBLICADOS["doutorado_de"]
FATOR_MESTRADO = TOTAIS_PUBLICADOS["mestrado_de"] / (
    sum(round(DOUTORADO_DE[i + 1] - DOUTORADO_DE[i], 2) for i in range(7)) * FATOR_ANUAL
)

# especialização e graduação: estimativas proporcionais (não constam do material)
FATOR_ESPECIALIZACAO = 0.64
FATOR_GRADUACAO = 0.60


def escalar(base, fator, n):
    return [round(x * fator, 2) for x in base[:n]]


def perda_total(valores):
    diffs = [round(valores[i + 1] - valores[i], 2) for i in range(len(valores) - 1)]
    return round(sum(diffs) * FATOR_ANUAL, 2)


MATRIZ = {
    ("doutorado", "de"): escalar(DOUTORADO_DE, 1.0, 9),
    ("doutorado", "h40"): escalar(DOUTORADO_DE, FATOR_40H, 9),
    ("mestrado", "de"): escalar(DOUTORADO_DE, FATOR_MESTRADO, 8),
    ("mestrado", "h40"): escalar(DOUTORADO_DE, FATOR_40H * FATOR_MESTRADO, 8),
    ("especializacao", "de"): escalar(DOUTORADO_DE, FATOR_ESPECIALIZACAO, 4),
    ("especializacao", "h40"): escalar(DOUTORADO_DE, FATOR_40H * FATOR_ESPECIALIZACAO, 4),
    ("graduacao", "de"): escalar(DOUTORADO_DE, FATOR_GRADUACAO, 4),
    ("graduacao", "h40"): escalar(DOUTORADO_DE, FATOR_40H * FATOR_GRADUACAO, 4),
}

# Vigências anteriores à tabela atual. Cada item:
#   {"vigencia": "2013-01", "rotulo": "janeiro/2013", "lei": "Lei 12.772/2012",
#    "fator": 0.62}                                    # multiplica a tabela atual
#   {"vigencia": "2020-01", "valores": {...}}          # ou valores explícitos
# A tabela atual (abril/2026) é sempre anexada no fim, então o histórico cobre
# toda a carreira. Com a lista vazia, o resultado é o mesmo de antes.
VIGENCIAS_ANTERIORES = []

VIGENCIA_ATUAL = {"vigencia": "2026-04", "rotulo": "abril/2026", "lei": "Lei 15.141/2025"}

ROTULOS = {
    "doutorado": "Doutorado",
    "mestrado": "Mestrado",
    "especializacao": "Especialização",
    "graduacao": "Graduação",
}

CABECALHO = """# Tabela de referência — remuneração bruta mensal (abril/2026, Lei 15.141/2025)
# Fonte dos valores de docentes com doutorado em dedicação exclusiva:
#   material da campanha (cards "Reposicionamento docente").
# Os demais regimes/titulações foram reconstruídos proporcionalmente de modo a
# preservar exatamente os totais publicados: R$ 94.982,80 (doutorado, 40h) e
# R$ 87.016,27 (mestrado, DE). Ver /metodologia/.
#
# Arquivo gerado por scripts/gerar-tabela.py — não edite à mão.
"""


def lista(valores):
    return ", ".join(f"{v:.2f}" for v in valores)


def montar_historico():
    """Vigências anteriores (na ordem dada) + a tabela atual no fim."""
    historico = []

    for item in VIGENCIAS_ANTERIORES:
        if "valores" in item:
            valores = item["valores"]
        else:
            fator = item.get("fator", 1.0)
            valores = {
                tit: {reg: escalar(MATRIZ[(tit, reg)], fator, len(MATRIZ[(tit, reg)]))
                      for reg in ("de", "h40")}
                for tit in ROTULOS
            }
        historico.append({
            "vigencia": item["vigencia"],
            "rotulo": item.get("rotulo", item["vigencia"]),
            "lei": item.get("lei", ""),
            "valores": valores,
        })

    historico.append({
        "vigencia": VIGENCIA_ATUAL["vigencia"],
        "rotulo": VIGENCIA_ATUAL["rotulo"],
        "lei": VIGENCIA_ATUAL["lei"],
        "valores": {tit: {reg: MATRIZ[(tit, reg)] for reg in ("de", "h40")} for tit in ROTULOS},
    })
    return sorted(historico, key=lambda h: h["vigencia"])


def gerar():
    partes = [CABECALHO]
    partes.append(
        f"fator_anual: {FATOR_ANUAL:.10f}   # 13 1/3: 12 salários + 13º + 1/3 de férias\n"
    )
    partes.append(f"meses_por_degrau: {MESES_DEGRAU}         # progressão a cada 24 meses\n")
    partes.append(f"meses_de_atraso: {MESES_ATRASO}          # tempo já cumprido que foi zerado\n\n")

    partes.append("niveis:\n")
    for tit in ROTULOS:
        n = len(MATRIZ[(tit, "de")])
        partes.append(f'  {tit}: [{", ".join(chr(34) + x + chr(34) for x in NIVEIS[n])}]\n')
    partes.append("\n# `estimado: true` = titulação não detalhada no material da campanha\ntitulacoes:\n")

    for tit, rotulo in ROTULOS.items():
        estimado = "false" if tit in ("doutorado", "mestrado") else "true"
        partes.append(f"  {tit}:\n    rotulo: {rotulo}\n    estimado: {estimado}\n    valores:\n")
        for reg in ("de", "h40"):
            partes.append(f"      {reg}: [{lista(MATRIZ[(tit, reg)])}]\n")

    partes.append("\n# Totais de perda na carreira (gerados a partir das tabelas acima)\ntotais:\n")
    for tit in ROTULOS:
        partes.append(f"  {tit}:\n")
        for reg in ("de", "h40"):
            partes.append(f"    {reg}: {perda_total(MATRIZ[(tit, reg)]):.2f}\n")

    partes.append("""
# Linha do tempo das tabelas salariais (gerada). Termina sempre na tabela atual,
# que vale a partir da vigência indicada. A calculadora usa, em cada mês da
# simulação, a tabela vigente naquele mês.
historico:
""")
    for item in montar_historico():
        partes.append(f"  - vigencia: \"{item['vigencia']}\"\n")
        partes.append(f"    rotulo: \"{item['rotulo']}\"\n")
        partes.append(f"    lei: \"{item['lei']}\"\n")
        partes.append("    valores:\n")
        for tit in ROTULOS:
            partes.append(
                f"      {tit}: {{ de: [{lista(item['valores'][tit]['de'])}], "
                f"h40: [{lista(item['valores'][tit]['h40'])}] }}\n"
            )
    texto = "".join(partes)
    DESTINO.parent.mkdir(parents=True, exist_ok=True)
    DESTINO.write_text(texto, encoding="utf-8")
    return texto


def conferir():
    ok = True
    calculado = {
        "doutorado_de": perda_total(MATRIZ[("doutorado", "de")]),
        "doutorado_40h": perda_total(MATRIZ[("doutorado", "h40")]),
        "mestrado_de": perda_total(MATRIZ[("mestrado", "de")]),
    }
    print("Conferência dos totais publicados:")
    for chave, publicado in TOTAIS_PUBLICADOS.items():
        obtido = calculado[chave]
        status = "ok" if abs(obtido - publicado) <= 0.01 else "DIVERGENTE"
        if status != "ok":
            ok = False
        print(f"  {chave:<15} publicado R$ {publicado:>12,.2f} | calculado R$ {obtido:>12,.2f}  [{status}]")

    # checagens de sanidade
    for (tit, reg), valores in MATRIZ.items():
        assert all(valores[i + 1] > valores[i] for i in range(len(valores) - 1)), \
            f"tabela não monotônica: {tit}/{reg}"
    assert len(MATRIZ[("doutorado", "de")]) == 9, "doutorado deve ir até Titular"
    assert len(MATRIZ[("mestrado", "de")]) == 8, "mestrado deve parar no C4"
    print("Sanidade: tabelas monotônicas, topos corretos.")
    return ok


if __name__ == "__main__":
    texto = gerar()
    print(f"Gerado {DESTINO} ({len(texto)} bytes, {texto.count(chr(10))} linhas).\n")
    if not conferir():
        raise SystemExit("Os totais não conferem com o material publicado.")
    print("\nTudo certo.")

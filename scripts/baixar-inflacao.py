#!/usr/bin/env python3
"""
Baixa a inflação mensal (IPCA e INPC) do Banco Central (SGS 433 e 188) e grava
data/inflacao.yaml, usado para corrigir as perdas nominais.

    python3 scripts/baixar-inflacao.py

Fonte: https://api.bcb.gov.br/dados/serie/bcdata.sgs.433/dados (IPCA)
       https://api.bcb.gov.br/dados/serie/bcdata.sgs.188/dados (INPC)
"""
import json
import sys
import urllib.request
from datetime import date
from pathlib import Path

DESTINO = Path(__file__).resolve().parent.parent / "data" / "inflacao.yaml"
SERIES = {"ipca": 433, "inpc": 188}
INICIO = "01/01/2014"


def baixar(serie, hoje):
    url = (f"https://api.bcb.gov.br/dados/serie/bcdata.sgs.{serie}/dados"
           f"?formato=json&dataInicial={INICIO}&dataFinal=31/12/{hoje.year + 1}")
    with urllib.request.urlopen(url, timeout=30) as r:
        return json.loads(r.read().decode())


def meses(dados, hoje):
    """{'AAAA-MM': variação %} até o mês corrente (o mês atual ainda não fechou)."""
    atual = f"{hoje.year}-{hoje.month:02d}"
    saida = {}
    for d in dados:
        dia, mes, ano = d["data"].split("/")
        chave = f"{ano}-{mes}"
        if chave < atual:
            saida[chave] = float(d["valor"].replace(",", "."))
    return saida


def main():
    hoje = date.today()
    series = {}
    for nome, codigo in SERIES.items():
        try:
            series[nome] = meses(baixar(codigo, hoje), hoje)
        except Exception as e:                      # rede indisponível
            print(f"!! falha ao baixar {nome}: {e}", file=sys.stderr)
            return 1

    meses_unicos = sorted(set(series["ipca"]) & set(series["inpc"]))
    if not meses_unicos:
        print("!! nenhuma série retornada", file=sys.stderr)
        return 1

    linhas = [
        "# Inflação mensal (%) — Banco Central (SGS 433 = IPCA, SGS 188 = INPC).",
        "# Gerado por scripts/baixar-inflacao.py — não edite à mão.",
        f"fonte: https://api.bcb.gov.br/dados/serie/bcdata.sgs.433/dados",
        f"atualizadoEm: \"{hoje.isoformat()}\"",
        f"ultimoMes: \"{meses_unicos[-1]}\"",
        "meses:",
    ]
    for m in meses_unicos:
        linhas.append(f'  "{m}": {{ ipca: {series["ipca"][m]:.4f}, inpc: {series["inpc"][m]:.4f} }}')

    DESTINO.write_text("\n".join(linhas) + "\n", encoding="utf-8")
    print(f"{len(meses_unicos)} meses ({meses_unicos[0]} a {meses_unicos[-1]}) -> {DESTINO}")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())

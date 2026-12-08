#!/usr/bin/env python3
"""
Gera data/salarios.yaml a partir das tabelas oficiais do SINASEFE e confere se
os totais divulgados no material da campanha são reproduzidos.

    python3 scripts/gerar-tabela.py

Estrutura da remuneração, confirmada nas tabelas oficiais:

    total = vencimento básico (VB) x (1 + RT)

com RT de 10% (aperfeiçoamento), 20% (especialização), 50% (mestrado) e 115%
(doutorado) na dedicação exclusiva. No regime de 40 horas o VB é 70% do DE e as
RTs caem para 7,5%, 15%, 37,5% e 86,25%.

A carreira vai de D I nível 1 (101) até Titular, passando por D II (201/202),
D III (B1..B4) e D IV (C1..C4). De 2025 em diante as classes de entrada D I e
D II foram aglutinadas em "D (I e II)" único.
"""

from pathlib import Path

RAIZ = Path(__file__).resolve().parent.parent
DESTINO = RAIZ / "data" / "salarios.yaml"

FATOR_ANUAL = 13 + 1 / 3          # 12 salários + 13º + 1/3 de férias
MESES_DEGRAU = 24                 # progressão a cada 24 meses (18 antes de dez/2012)
MESES_ATRASO = 12                 # tempo já cumprido que foi zerado

# Classes de entrada já trazem o D (D I e D II); B e C são as classes D III e D IV
NIVEIS = ["D101", "D102", "D201", "D202", "B1", "B2", "B3", "B4", "C1", "C2", "C3", "C4", "Titular"]

# Mesmos níveis nos códigos antigos da carreira (D I a D IV)
NIVEIS_ANTIGOS = ["D101", "D102", "D201", "D202", "D301", "D302", "D303", "D304",
                  "D401", "D402", "D403", "D404", "Titular"]
INDICE_B1 = 4                     # B1 = D III nível 1

# Teto da carreira por titulação: todas as titulações chegam ao C4 (D IV, nível 4);
# só o doutorado passa disso, indo até o Titular — e ainda assim o RSC III não
# concede o Titular por si: a promoção à classe Titular tem requisito próprio.
INDICE_C4 = 11
TOPO = {"doutorado": 13, "mestrado": INDICE_C4 + 1, "especializacao": INDICE_C4 + 1,
        "graduacao": INDICE_C4 + 1}
ROTULOS = {
    "doutorado": "Doutorado",
    "mestrado": "Mestrado ou RSC II",
    "especializacao": "Especialização ou RSC I",
    "graduacao": "Graduação",
}

RT_DE = {"graduacao": 0.00, "especializacao": 0.20, "mestrado": 0.50, "doutorado": 1.15}
RT_40H = {"graduacao": 0.00, "especializacao": 0.15, "mestrado": 0.375, "doutorado": 0.8625}
VB_40H_FATOR = 0.70

VIGENCIA_ATUAL = {"vigencia": "2026-04", "rotulo": "abril/2026", "lei": "Lei 15.141/2025"}

# Interstício da progressão: 18 meses para o interstício iniciado até 31/12/2012;
# 24 meses para os iniciados a partir de 01/01/2013. A regra é aplicada pela data
# de INÍCIO do interstício — quem já estava em curso completa em 18 meses mesmo
# que a progressão caia depois da virada.
INTERSTICIO = {"ate": "2012-12-31", "meses_antigos": 18, "meses_novos": 24}

# Valores mensais exatos da tabela de abril/2026 para o trecho B1..Titular
# (doutorado e mestrado). São os que reproduzem os totais do material sem
# diferença de arredondamento; as classes de entrada são derivadas do VB.
EXATOS = {
    ("doutorado", "de"): [14579.19, 15308.15, 16073.55, 16877.23, 20674.61,
                          21708.34, 22793.76, 23933.44, 26326.81],
    ("doutorado", "h40"): [8840.76, 9282.80, 9746.94, 10234.29, 12537.00,
                           13163.85, 13822.05, 14513.14, 15964.47],
    ("mestrado", "de"): [10171.53, 10680.10, 11214.10, 11774.81, 14424.15,
                         15145.35, 15902.62, 16697.75],
    ("mestrado", "h40"): [6167.97, 6476.37, 6800.19, 7140.20, 8746.74,
                          9184.08, 9643.29, 10125.45],
}

# Vencimento básico (VB) do docente em DE, por vigência, na ordem
# 101, 102, 201, 202, B1, B2, B3, B4, C1, C2, C3, C4, Titular.
# Fontes: SINASEFE — PL 4251/2015 (2015 a 08/2019) e análise da greve de 2024
# (malhas de jan/2025 e abr/2026). Extração: scripts/extrair-tabelas-sinasefe.py.
# Em 2025 e 2026, D I e D II aparecem aglutinadas (valor único para 101..202).
VB_DE = {
    "2015-05": [4014.00, 4054.14, 4459.55, 4504.15, 4954.56, 5004.11, 5054.15, 5104.69,
                6222.60, 6232.15, 6342.60, 6454.52, 6684.00],
    "2016-08": [4234.77, 4278.79, 4697.60, 4744.62, 5227.06, 5278.07, 5335.84, 5388.87,
                6564.83, 6571.88, 6875.40, 7063.71, 7051.62],
    "2017-01": [4446.51, 4492.73, 4931.98, 4981.84, 5488.41, 5542.42, 5604.68, 5660.30,
                6894.30, 6901.79, 7210.52, 7382.53, 7404.20],
    "2017-08": [4455.22, 4501.51, 4939.44, 4989.37, 5488.42, 5542.43, 5606.83, 5660.31,
                6909.16, 6890.31, 6043.10, 7410.80, 8119.08],
    "2018-08": [4463.93, 4510.24, 4948.10, 4998.06, 5488.42, 5542.43, 5606.83, 5660.31,
                6890.31, 6900.00, 7220.00, 7410.80, 8833.96],
    "2019-08": [4472.64, 4519.02, 4954.57, 5002.30, 5488.43, 5707.96, 5936.28, 6173.73,
                7717.17, 8025.86, 8346.89, 8680.76, 9548.84],
    "2025-01": [6130.35, 6130.35, 6130.35, 6130.35, 6520.80, 6814.24, 7120.88, 7441.32,
                9190.02, 9603.58, 10035.74, 10487.35, 11536.08],
    "2026-04": [6397.18, 6397.18, 6397.18, 6397.18, 6781.01, 7120.05, 7476.07, 7849.87,
                9616.09, 10096.90, 10601.75, 11131.83, 12245.01],
}

# Totais divulgados no material (a partir do B1)
TOTAIS_PUBLICADOS = {
    "doutorado_de": 156634.93,
    "doutorado_40h": 94982.80,
    "mestrado_de": 87016.27,
}

MESES = {1: "janeiro", 2: "fevereiro", 3: "março", 4: "abril", 5: "maio", 6: "junho",
         7: "julho", 8: "agosto", 9: "setembro", 10: "outubro", 11: "novembro", 12: "dezembro"}


def tabela(vbs, tit, regime, vigencia=None):
    """Valores mensais da titulação a partir do VB, no regime pedido."""
    rt = (RT_DE if regime == "de" else RT_40H)[tit]
    fator = 1.0 if regime == "de" else VB_40H_FATOR
    valores = [round(vb * fator * (1 + rt), 2) for vb in vbs[:TOPO[tit]]]
    exatos = EXATOS.get((tit, regime))
    if exatos and vigencia == VIGENCIA_ATUAL["vigencia"]:
        valores = valores[:INDICE_B1] + exatos
    return valores[:TOPO[tit]]


def perda_total(valores, inicio=INDICE_B1):
    """Soma 13 1/3 x diferença de cada degrau, a partir do B1."""
    diffs = [round(valores[i + 1] - valores[i], 2) for i in range(inicio, len(valores) - 1)]
    return round(sum(diffs) * FATOR_ANUAL, 2)


def rotulo_vigencia(v):
    ano, mes = v.split("-")
    return f"{MESES[int(mes)]}/{ano}"


def lista(v):
    return ", ".join(f"{x:.2f}" for x in v)


def gerar():
    atual = {tit: {reg: tabela(VB_DE[VIGENCIA_ATUAL["vigencia"]], tit, reg, VIGENCIA_ATUAL["vigencia"])
                   for reg in ("de", "h40")}
             for tit in ROTULOS}

    p = []
    p.append("""# Tabela de referência — remuneração bruta mensal
# Estrutura oficial: total = vencimento básico x (1 + RT), com RT de 10% (aperfeiçoamento),
# 20% (especialização), 50% (mestrado) e 115% (doutorado) em dedicação exclusiva; no regime
# de 40 horas o VB é 70% do DE e as RTs são 7,5%, 15%, 37,5% e 86,25%.
# Fontes: SINASEFE — PL 4251/2015 e análise da greve de 2024 (malhas de 2025 e 2026).
#
# Arquivo gerado por scripts/gerar-tabela.py — não edite à mão.
""")
    p.append(f"fator_anual: {FATOR_ANUAL:.10f}   # 13 1/3: 12 salários + 13º + 1/3 de férias\n")
    p.append(f"meses_por_degrau: {MESES_DEGRAU}         # 24 meses (18 antes de dez/2012)\n")
    p.append(f"meses_de_atraso: {MESES_ATRASO}          # tempo já cumprido que foi zerado\n")
    p.append(f'intersticio: {{ ate: "{INTERSTICIO["ate"]}", '
             f'meses_antigos: {INTERSTICIO["meses_antigos"]}, '
             f'meses_novos: {INTERSTICIO["meses_novos"]} }}\n')
    p.append(f"indice_b1: {INDICE_B1}                # posição do B1 na lista de níveis\n\n")

    p.append("# Nomenclatura antiga (D I a D IV), na mesma ordem dos níveis\n")
    p.append("niveis_antigos: [" + ", ".join(f'"{n}"' for n in NIVEIS_ANTIGOS) + "]\n\n")
    p.append("niveis:\n")
    for tit in ROTULOS:
        nomes = NIVEIS[:TOPO[tit]]
        p.append('  ' + tit + ': [' + ", ".join(f'"{n}"' for n in nomes) + ']\n')

    p.append("\ntitulacoes:\n")
    for tit in ("doutorado", "mestrado", "especializacao", "graduacao"):
        estimado = "false" if tit in ("doutorado", "mestrado") else "true"
        p.append(f"  {tit}:\n    rotulo: {ROTULOS[tit]}\n    estimado: {estimado}\n    valores:\n")
        for reg in ("de", "h40"):
            p.append(f"      {reg}: [{lista(atual[tit][reg])}]\n")

    p.append("\n# Perda na carreira a partir do B1, com a tabela atual\n")
    p.append("totais:\n")
    for tit in ("doutorado", "mestrado", "especializacao", "graduacao"):
        p.append(f"  {tit}:\n")
        for reg in ("de", "h40"):
            p.append(f"    {reg}: {perda_total(atual[tit][reg]):.2f}\n")

    p.append("""
# Linha do tempo das tabelas salariais (gerada). Termina sempre na tabela atual.
# A calculadora usa, em cada mês da simulação, a tabela vigente naquele mês.
historico:
""")
    for v in sorted(VB_DE):
        valores = {tit: {reg: tabela(VB_DE[v], tit, reg, v) for reg in ("de", "h40")} for tit in ROTULOS}
        lei = "PL 4251/2015" if v < "2020" else "Acordo de greve 2024"
        p.append(f'  - vigencia: "{v}"\n    rotulo: "{rotulo_vigencia(v)}"\n    lei: "{lei}"\n    valores:\n')
        for tit in ROTULOS:
            p.append(f"      {tit}: {{ de: [{lista(valores[tit]['de'])}], "
                     f"h40: [{lista(valores[tit]['h40'])}] }}\n")

    texto = "".join(p)
    DESTINO.parent.mkdir(parents=True, exist_ok=True)
    DESTINO.write_text(texto, encoding="utf-8")
    return atual


def conferir(atual):
    ok = True
    print("Conferência dos totais publicados (a partir do B1):")
    calculado = {
        "doutorado_de": perda_total(atual["doutorado"]["de"]),
        "doutorado_40h": perda_total(atual["doutorado"]["h40"]),
        "mestrado_de": perda_total(atual["mestrado"]["de"]),
    }
    for chave, publicado in TOTAIS_PUBLICADOS.items():
        obtido = calculado[chave]
        status = "ok" if abs(obtido - publicado) <= 0.01 else "DIVERGENTE"
        if status != "ok":
            ok = False
        print(f"  {chave:<15} publicado R$ {publicado:>12,.2f} | calculado R$ {obtido:>12,.2f}  [{status}]")

    for tit, regs in atual.items():
        for reg, valores in regs.items():
            assert all(valores[i] <= valores[i + 1] for i in range(len(valores) - 1)), \
                f"tabela não monotônica: {tit}/{reg}"
    assert len(atual["doutorado"]["de"]) == 13, "doutorado deve ir até Titular"
    assert len(atual["mestrado"]["de"]) == INDICE_C4 + 1, "mestrado deve parar no C4"
    assert len(atual["especializacao"]["de"]) == INDICE_C4 + 1, "RSC I deve parar no C4"
    print("Sanidade: tabelas monotônicas, topos corretos.")
    return ok


if __name__ == "__main__":
    tabela_atual = gerar()
    print(f"Gerado {DESTINO}\n")
    if not conferir(tabela_atual):
        raise SystemExit("Os totais não conferem com o material publicado.")
    print("\nTudo certo.")

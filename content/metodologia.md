---
title: "Metodologia e fontes"
eyebrow: "Transparência da conta"
lead: "Tudo o que a calculadora faz, de onde vêm os números e onde estão os limites da estimativa."
layout: single
---

## O que esta calculadora faz

Ela projeta a **perda de remuneração** de um docente EBTT que teve a aceleração da promoção antes de 2025 e, no momento da aceleração, já havia cumprido **metade do tempo** para a próxima progressão.

O IFPE **zerou** esse tempo. O IFSP e outros institutos **contaram** esse tempo. O efeito prático: a cada degrau, o docente do IFPE chega **12 meses depois** de quem teve o tempo contado — e passa esses 12 meses recebendo o salário do nível anterior.

A simulação é feita **mês a mês**, do início da aceleração até o topo da carreira, comparando:

- **trajetória corrigida** — progressões a cada 24 meses, contando o tempo já cumprido (próxima progressão em 12 meses);
- **trajetória no IFPE** — progressões a cada 24 meses, com o tempo já cumprido zerado.

Cada mês em que os dois calendários apontam níveis diferentes gera uma diferença de remuneração. A soma dessas diferenças é a perda.

## As premissas da conta

1. **Progressão a cada 24 meses.** É a regra da carreira EBTT usada no material da campanha.
2. **Fator anual de 13⅓.** A perda mensal é convertida em anual como *12 salários + 13º + 1/3 de férias* (12 + 1 + ⅓ = 13⅓).
3. **12 meses de atraso por degrau.** Exatamente o tempo que já havia sido cumprido e foi desconsiderado.
4. **Trajetória regular.** Assume-se que as progressões aconteceram (e acontecerão) nos prazos, sem interrupções, afastamentos ou mudanças de regime.
5. **Valores brutos.** Sem descontos de previdência, imposto de renda ou sindicato.
6. **Sem reajustes futuros.** A tabela é a de referência de abril/2026, aplicada a toda a carreira — logo, valores constantes dessa data (ver *Tabelas ao longo do tempo*). Reajustes futuros aumentariam a perda em reais.
7. **Topo da carreira conforme a titulação.** Doutorado vai até Titular; mestrado vai até C4; especialização e graduação param no B4.

## De onde vêm os valores

Os valores mensais de **doutorado em dedicação exclusiva** são os do material da campanha (*Reposicionamento docente*, tabela salarial de abril/2026, Lei 15.141/2025):

| Degrau | No nível (mensal) | Já no seguinte | Diferença | Perda no ano |
| --- | ---: | ---: | ---: | ---: |
| B1 → B2 | 14.579,19 | 15.308,15 | 728,96 | 9.719,47 |
| B2 → B3 | 15.308,15 | 16.073,55 | 765,40 | 10.205,33 |
| B3 → B4 | 16.073,55 | 16.877,23 | 803,68 | 10.715,73 |
| B4 → C1 | 16.877,23 | 20.674,61 | 3.797,38 | 50.631,73 |
| C1 → C2 | 20.674,61 | 21.708,34 | 1.033,73 | 13.783,07 |
| C2 → C3 | 21.708,34 | 22.793,76 | 1.085,42 | 14.472,27 |
| C3 → C4 | 22.793,76 | 23.933,44 | 1.139,68 | 15.195,73 |
| C4 → Titular | 23.933,44 | 26.326,81 | 2.393,37 | 31.911,60 |
| **Total** | | | | **156.634,93** |

A partir dessa tabela, os demais cruzamentos foram reconstruídos **proporcionalmente**, de modo a reproduzir exatamente os totais publicados no mesmo material:

- **Doutorado, 40 horas:** R$ 94.982,80
- **Mestrado, dedicação exclusiva:** R$ 87.016,27

Os valores de **especialização** e **graduação** não aparecem no material da campanha e são **estimativas** (marcadas como tal no resultado), calculadas pela mesma proporção — por isso a carreira dessas titulações termina no B4.

## Tabelas ao longo do tempo (vigências)

A perda se espalha por mais de uma década de carreira, e as tabelas salariais mudam a cada reajuste. Por isso o cálculo aparece em **duas bases**:

- **valor em destaque — tabela de abril/2026 em toda a carreira.** É o número do material da campanha (R$ 156.634,93 no caso do doutorado em DE): uma conta coerente, toda na mesma moeda, mas em valores de abril/2026.
- **valor nominal — tabela vigente em cada mês.** Usa as malhas de 2015 a 2026, então cada mês da carreira é remunerado pela tabela da época. É o que a pessoa efetivamente deixou de receber, ano a ano.

### De onde vêm as tabelas

As malhas oficiais foram extraídas das tabelas publicadas pelo **SINASEFE** (<https://sinasefe.org.br/site/documentos/tabelas-salariais/>):

| Vigência | Fonte |
| --- | --- |
| 2015, 08/2016, 01/2017, 08/2017, 08/2018 e 08/2019 | *Tabela salarial docente EBTT — acordo de greve 2015* (PL 4251/2015) |
| Janeiro/2025 e abril/2026 | *Análise das alterações na carreira docente com a greve de 2024* (CND/SINASEFE), Tabelas 4 e 7 |

A extração está em `scripts/extrair-tabelas-sinasefe.py` (coordenadas das palavras no PDF) e a série de vencimentos básicos em `scripts/gerar-tabela.py`.

### Estrutura confirmada nas tabelas

As tabelas oficiais confirmaram a estrutura da remuneração: **total = vencimento básico × (1 + RT)**, com RT de 10% (aperfeiçoamento), 20% (especialização), 50% (mestrado) e 115% (doutorado) na dedicação exclusiva. No regime de 40 horas o vencimento básico é 70% do DE e as RTs caem para 7,5%, 15%, 37,5% e 86,25%.

Os valores de abril/2026 conferem com o material da campanha ao centavo (diferenças de arredondamento de até R$ 0,04).

### Correção pela inflação

O valor "já perdido" aparece em duas leituras:

- **valores da época** — o que deixou de entrar no contracheque em cada mês, somado sem correção;
- **corrigido pelo IPCA** — cada mês trazido para o poder de compra atual.

Os índices vêm do **Banco Central** (SGS 433, IPCA mensal, e SGS 188, INPC), baixados por `scripts/baixar-inflacao.py` e guardados em `data/inflacao.yaml`. O workflow de publicação tenta atualizá-los a cada build; se a rede falhar, usa o último arquivo versionado.

A correção usa o IPCA do mês da perda até o último mês disponível na série. Meses futuros não são corrigidos — a projeção não embute inflação futura, apenas a tabela salarial vigente.

### Limites

- A carreira é modelada a partir do **B1** (classe DIII, nível 1); as classes de entrada D(I e II) não entram na conta.
- Não há tabela para **2013–2014** nos documentos usados (o acordo de 2012 está digitalizado como imagem); meses anteriores a maio/2015 usam a malha de 2015.
- Entre agosto/2019 e janeiro/2025 não há malha intermediária nos documentos: esses meses usam a tabela de 08/2019.

## O que esta calculadora não é

- **Não é o seu contracheque.** Não substitui o holerite, a ficha financeira ou o parecer da Progep.
- **Não é um pedido administrativo.** Não gera requerimento nem protocolo.
- **Não é uma previsão.** É uma projeção com premissas explícitas; mudanças de regime, titulação ou progressões alteram o resultado.
- **Não é neutra.** É material de campanha da Chapa Classista ao Consup 2027–2029, e defende que o IFPE conte o tempo já cumprido.

## Confira você mesmo

As tabelas completas usadas no cálculo estão abaixo. O arquivo de dados do site está em `data/salarios.yaml` e o script que gera os valores e confere os totais publicados está em `scripts/gerar-tabela.py`.

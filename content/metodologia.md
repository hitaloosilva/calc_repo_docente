---
title: "Metodologia e fontes"
eyebrow: "Transparência da conta"
lead: "Tudo o que a calculadora faz, de onde vêm os números e onde estão os limites da estimativa."
layout: single
---

## O que esta calculadora faz

Ela projeta a **perda de remuneração** de um docente EBTT que teve a aceleração da promoção antes de 2025 e, no momento da aceleração, já havia cumprido **metade do interstício** para a próxima progressão.

O IFPE **zerou** esse tempo. O IFSP e outros institutos **contaram** esse tempo. O efeito prático: a cada degrau, o docente do IFPE chega **mais tarde** de quem teve o tempo contado — e passa esse intervalo recebendo o salário do nível anterior.

### Dois modos

- **Simples** — titulação, regime e o **ano** da aceleração. Serve para uma conta rápida: as datas caem no meio do ano e as progressões seguem o interstício.
- **Avançada** — datas exatas de entrada em exercício e da aceleração, nível em que o docente ficou após a promoção, a data real de cada progressão e **quando obteve cada título**.

### RSC e título

A **RSC** (Retribuição por Saberes e Competências) dá a mesma retribuição por titulação que o título correspondente, mas **não** abre as mesmas portas:

| Situação | RT equivalente | Teto |
| --- | --- | --- |
| Doutorado | RSC III | Titular (com o requisito próprio da classe) |
| RSC III, sem doutorado | RSC III | C4 |
| Mestrado | RSC II | C4 |
| Especialização | RSC I | C4 |
| Graduação | — | C4 |

A distinção que importa de fato é a do topo: **RSC III e doutorado pagam o mesmo, mas só o doutorado pode chegar ao Titular**. Por isso o formulário separa as duas opções — a de RSC III não mostra a pergunta sobre o Titular.

### A pergunta sobre o Titular

Para quem tem doutorado (ou RSC III sem doutorado, que já para no C4), o formulário pergunta:

- **Já sou Titular** — a promoção entra na conta e, no modo avançado, você informa a data em que foi efetivada;
- **Pretendo me tornar** — a promoção entra no fim da projeção, no interstício previsto;
- **Não pretendo** — a carreira encerra no C4.

As duas primeiras incluem o degrau C4 → Titular no total. Sempre que ele estiver incluído, o resultado mostra também **quanto ficaria sem essa promoção** (R$ 124.723,33 no caso do doutorado em DE), para a escolha não esconder número nenhum.

### Quando o título foi obtido

A retribuição por titulação (RT) só passa a valer a partir do título. Quem concluiu o doutorado em 2023 recebeu a RT de mestrado até lá — e, portanto, perdeu menos nos degraus anteriores. O modo avançado aceita três datas: RSC I (especialização), RSC II (mestrado) e RSC III (doutorado).

Regra adotada: **título sem data é considerado desde o início**; título com data vale daquela data em diante. A titulação nunca ultrapassa a declarada no campo "sua titulação hoje".

### O modelo trabalha com datas

São três entradas de data:

1. **entrada em exercício**;
2. **data da aceleração da promoção** (o dia em que a promoção foi efetivada, não o mês em que o título foi obtido);
3. **a data real de cada progressão seguinte**, quando ela não saiu no prazo.

O cálculo monta duas trajetórias e as compara **mês a mês**:

- **como aconteceu** — usa as datas reais informadas;
- **como teria acontecido** — as mesmas datas, deslocadas para trás pelo tempo que foi zerado (metade do interstício: 12 meses no regime de 24 meses).

Cada mês em que as duas trajetórias apontam níveis diferentes gera uma diferença de remuneração, calculada com a tabela vigente naquele mês.

### Interstício: 18 ou 24 meses

Até dezembro de 2012 o interstício era de **18 meses**. A Lei 12.772/2012 passou para **24 meses**, e quem já estava em curso completou em 18.

A regra é aplicada pela **data de início** de cada interstício, não pela data da progressão:

- interstício iniciado **antes** de dezembro/2012 → 18 meses, mesmo que a progressão caia depois da virada. Quem tinha 11 meses em novembro de 2012 começou o interstício em dezembro de 2011 e progrediu em **junho de 2013**;
- interstício iniciado **a partir** de dezembro/2012 → 24 meses.

Por isso o tempo zerado pode ser **9 ou 12 meses**: é metade do interstício em vigor.

A data da virada e os dois prazos ficam em `data/salarios.yaml`, no bloco `intersticio`, e são aplicados pela calculadora.

> **Por que as datas importam:** o total da carreira é o mesmo em qualquer data (a perda é sempre um interstício por degrau), mas **quanto já foi perdido até hoje** muda muito conforme as datas reais. Progressões que "comem mosca" e são solicitadas com atraso deslocam a perda para frente e alteram o valor já acumulado, a correção pela inflação e os valores nominais.

## As premissas da conta

1. **Progressão no interstício legal:** 24 meses, ou 18 para o interstício que já estava em curso em dezembro de 2012 (ver acima).
2. **Fator anual de 13⅓.** A perda mensal é convertida em anual como *12 salários + 13º + 1/3 de férias* (12 + 1 + ⅓ = 13⅓).
3. **Metade do interstício zerada.** O tempo já cumprido que o IFPE desconsiderou é metade do interstício: 12 meses no regime de 24, 9 meses no de 18.
4. **Trajetória regular.** Assume-se que as progressões aconteceram (e acontecerão) nos prazos, sem interrupções, afastamentos ou mudanças de regime.
5. **Valores brutos.** Sem descontos de previdência, imposto de renda ou sindicato.
6. **Sem reajustes futuros.** A tabela é a de referência de abril/2026, aplicada a toda a carreira — logo, valores constantes dessa data (ver *Tabelas ao longo do tempo*). Reajustes futuros aumentariam a perda em reais.
7. **Topo da carreira conforme a titulação.** Todas as titulações chegam ao **C4** (D IV, nível 4). Só o doutorado passa disso: vai até o **Titular** — mas o RSC III não concede o Titular por si, pois a promoção à classe Titular tem requisito próprio. Quem é doutor e não chegou ao Titular pode desmarcar a opção e ver a conta até o C4.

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

- A carreira vai do **101 ao Titular**, e cabe ao usuário indicar em que nível ficou após a aceleração (o padrão é o B1; quem acelerou com RSC I muitas vezes foi para o 201).
- **Topo por titulação**: todas as titulações chegam ao C4; só o doutorado segue até o Titular (com o requisito próprio da classe, que o RSC III não supre).
- Depois de 2025 as classes **D I e D II foram aglutinadas** num nível único — por isso, nessa malha, 201 e 202 têm o mesmo valor. Como o reposicionamento é um problema anterior a 2025, o efeito prático fica no histórico.
- A promoção entre classes e a progressão entre níveis são tratadas com o mesmo interstício; se as regras de promoção tiverem prazo próprio, é preciso ajustar.
- Não há tabela para **2013–2014** nos documentos usados (o acordo de 2012 está digitalizado como imagem); meses anteriores a maio/2015 usam a malha de 2015.
- Entre agosto/2019 e janeiro/2025 não há malha intermediária nos documentos: esses meses usam a tabela de 08/2019.

## O que esta calculadora não é

- **Não é o seu contracheque.** Não substitui o holerite, a ficha financeira ou o parecer da Progep.
- **Não é um pedido administrativo.** Não gera requerimento nem protocolo.
- **Não é uma previsão.** É uma projeção com premissas explícitas; mudanças de regime, titulação ou progressões alteram o resultado.
- **Não é neutra.** É material de campanha da Chapa Classista ao Consup 2027–2029, e defende que o IFPE conte o tempo já cumprido.

## Confira você mesmo

As tabelas completas usadas no cálculo estão abaixo. O arquivo de dados do site está em `data/salarios.yaml` e o script que gera os valores e confere os totais publicados está em `scripts/gerar-tabela.py`.

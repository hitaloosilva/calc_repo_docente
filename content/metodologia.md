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

A perda do reposicionamento se espalha por mais de uma década de carreira, e as tabelas salariais mudam a cada reajuste. Somar tudo pela tabela de abril/2026 — como esta versão faz — produz o total **em valores de abril/2026**: é uma conta coerente (tudo na mesma moeda), mas não é o valor nominal recebido em cada ano.

A calculadora já está preparada para usar a **tabela vigente em cada mês**. Para ligar isso:

1. em `scripts/gerar-tabela.py`, preencha `VIGENCIAS_ANTERIORES` com as vigências — por percentual de reajuste (`"fator": 0.62`) ou com os valores explícitos de todos os níveis;
2. rode `python3 scripts/gerar-tabela.py`;
3. a tabela atual (abril/2026) é anexada automaticamente no fim da linha do tempo.

Com mais de uma vigência, cada mês da simulação passa a usar a tabela em vigor naquele mês e o resultado avisa isso explicitamente. A perda acumulada, então, reflete os valores nominais de cada período.

Enquanto houver só a tabela de abril/2026, o resultado declara que os valores são **constantes** — sem reajustes, portanto em valores dessa data. Nenhuma tabela histórica é estimada: prefiro declarar a base do que preencher anos com percentual inventado.

## Portal da Transparência

A busca por nome consulta um **índice público de docentes do IFPE** gerado a partir da API do Portal da Transparência (CGU).

Por que não consultar a API direto do navegador: ela exige um **token pessoal** e não libera requisições de outros domínios (CORS). Se o site chamasse a API pelo navegador, seria preciso publicar o token — qualquer pessoa poderia usá-lo. Então a consulta acontece no GitHub Actions, com o token guardado em segredo, e o site lê apenas o JSON resultante.

O índice é atualizado semanalmente e:

- contém **apenas dados já públicos** — nome, cargo, unidade e remuneração bruta;
- **não** guarda CPF, matrícula ou qualquer identificador pessoal;
- roda **inteiramente no seu navegador**: o nome digitado não é enviado a nenhum servidor.

Quando há remuneração no índice, a calculadora compara o valor com a tabela e sugere titulação, regime e nível. A sugestão é uma **hipótese**: gratificações, funções comissionadas e outros adicionais podem deslocar o valor. Confira sempre antes de usar.

## O que esta calculadora não é

- **Não é o seu contracheque.** Não substitui o holerite, a ficha financeira ou o parecer da Progep.
- **Não é um pedido administrativo.** Não gera requerimento nem protocolo.
- **Não é uma previsão.** É uma projeção com premissas explícitas; mudanças de regime, titulação ou progressões alteram o resultado.
- **Não é neutra.** É material de campanha da Chapa Classista ao Consup 2027–2029, e defende que o IFPE conte o tempo já cumprido.

## Confira você mesmo

As tabelas completas usadas no cálculo estão abaixo. O arquivo de dados do site está em `data/salarios.yaml` e o script que gera os valores e confere os totais publicados está em `scripts/gerar-tabela.py`.

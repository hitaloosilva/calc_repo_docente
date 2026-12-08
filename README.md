# Calculadora de perdas do reposicionamento docente

Site de campanha da **Chapa Classista (Consup IFPE 2027–2029)** que estima quanto o
docente EBTT perde por ter o tempo já cumprido **zerado** na aceleração da promoção,
enquanto outros institutos (como o IFSP) **contaram** esse tempo.

Feito em **Hugo** (site estático), sem tema externo e sem dependências de JavaScript,
publicável no **GitHub Pages**.

## O que o site faz

- **Calculadora** que soma a perda mês a mês, degrau por degrau, do início da
  aceleração até o topo da carreira: perda já acumulada, perda futura e total.
  Em dois modos: **simples** (titulação, regime e ano) e **avançada** (datas de
  entrada, aceleração, cada progressão e de obtenção de cada título).
- Seções explicativas (como funciona a carreira, o atalho até 2024, o que cada
  instituto fez, tabela degrau por degrau), os 16 integrantes da chapa e a
  metodologia com fontes.

## Rodando localmente

```bash
hugo server          # http://localhost:1313
hugo --minify        # gera public/
```

Requer Hugo **extended** (testado com 0.154.5).

## Estrutura

```
hugo.toml                     configuração e textos institucionais (params)
data/salarios.yaml            tabelas salariais e totais (GERADO — não editar)
data/chapa.yaml               integrantes da chapa por segmento
static/servidores.json          índice público do Portal da Transparência
content/metodologia.md        página de metodologia e fontes
layouts/                      templates (base, home, single, partials)
assets/css/main.css           sistema visual derivado do material da campanha
assets/js/calculadora.js      motor de cálculo e renderização do resultado
scripts/gerar-tabela.py       gera data/salarios.yaml e confere os totais
scripts/extrair-tabelas-sinasefe.py  extrai as tabelas oficiais dos PDFs do SINASEFE
scripts/baixar-inflacao.py    baixa IPCA/INPC do Banco Central
data/inflacao.yaml            série mensal de inflação
.github/workflows/pages.yml   build e deploy no GitHub Pages
```

## Números e procedência

Os valores de **doutorado em dedicação exclusiva** vêm do material da campanha
(tabela de referência de abril/2026, Lei 15.141/2025). Os demais regimes e
titulações são derivados proporcionalmente e o script **confere** que os três
totais publicados são reproduzidos exatamente:

| Cenário | Total |
| --- | ---: |
| Doutorado · DE, até o Titular | R$ 156.634,93 (igual ao material) |
| Doutorado · 40h, até o Titular | R$ 94.982,80 (igual ao material) |
| Mestrado · DE, até o C1 | R$ 56.701,60 |

O material impresso calcula o mestrado até o C4 (R$ 87.016,27). Como todas as
titulações chegam ao C1 e só o doutorado passa disso, o valor de mestrado cai —
ver `/metodologia/`.

```bash
python3 scripts/gerar-tabela.py   # reescreve data/salarios.yaml e valida
```

Especialização e graduação são **estimativas** (marcadas na interface).

### Inflação

O "já perdido" é mostrado em valores da época e corrigido pelo **IPCA** (BCB SGS
433; INPC disponível em SGS 188). A série fica em `data/inflacao.yaml`, gerada por
`python3 scripts/baixar-inflacao.py` e atualizada no workflow de publicação.

### Tabelas ao longo do tempo

O resultado mostra dois números: o **valor em destaque**, com a tabela de
abril/2026 aplicada à carreira inteira (é o número do material impresso), e o
**valor nominal**, com a tabela vigente em cada mês.

As malhas oficiais vêm das tabelas do SINASEFE
(<https://sinasefe.org.br/site/documentos/tabelas-salariais/>): PL 4251/2015
(2015 a 08/2019) e a análise da greve de 2024 (jan/2025 e abr/2026). O
vencimento básico de cada vigência está em `VB_DE` (`scripts/gerar-tabela.py`) e
a extração dos PDFs em `scripts/extrair-tabelas-sinasefe.py`. Nenhum percentual
de reajuste é presumido: as vigências ausentes (2013–2014 e 2019–2024) usam a
tabela anterior mais próxima.

### Tabelas ao longo do tempo

O resultado mostra dois números: o **valor em destaque**, com a tabela de
abril/2026 aplicada à carreira inteira (é o número do material impresso), e o
**valor nominal**, com a tabela vigente em cada mês.

As malhas oficiais vêm das tabelas do SINASEFE
(<https://sinasefe.org.br/site/documentos/tabelas-salariais/>): PL 4251/2015
(2015 a 08/2019) e a análise da greve de 2024 (jan/2025 e abr/2026). O
vencimento básico de cada vigência está em `VB_DE` (`scripts/gerar-tabela.py`) e
a extração dos PDFs em `scripts/extrair-tabelas-sinasefe.py`. Nenhum percentual
de reajuste é presumido: as vigências ausentes (2013–2014 e 2019–2024) usam a
tabela anterior mais próxima.

## Portal da Transparência

A API (`api.portaldatransparencia.gov.br`) exige um **token pessoal** e não é
CORS-friendly: chamá-la do navegador exigiria publicar o token. Por isso a
consulta roda no **GitHub Actions** e o site consome apenas o JSON resultante.

**Configuração (uma vez):**

1. Gere uma chave em
   <https://portaldatransparencia.gov.br/api-de-dados/cadastrar-email>.
2. No repositório: **Settings → Secrets and variables → Actions → New repository
   secret**, com o nome `PORTAL_API_KEY`.
3. Rode o workflow **“Sincronizar servidores (Portal da Transparência)”**
   (`Actions → Run workflow`) ou espere a execução semanal de segunda-feira.

**Rodando na mão:**

```bash
PORTAL_API_KEY=suachave node scripts/portal-transparencia.mjs --paginas=40 --debug
node scripts/portal-transparencia.mjs --fixture      # dados de exemplo, sem API
```

Se a API mudar o nome de algum campo, ajuste o objeto `MAPA` no início do script.
O modo `--debug` imprime o registro bruto para facilitar o ajuste.

**Privacidade:** o índice guarda apenas dados já públicos (nome, cargo, unidade,
remuneração bruta). **Não** há CPF nem matrícula, e a busca acontece no navegador —
o nome digitado não é enviado a nenhum servidor. Sem o índice publicado, a busca
mostra um aviso e o link direto para o Portal.

## Publicando no GitHub Pages

Repositório: <https://github.com/hitaloosilva/calc_repo_docente>
Site: <https://hitaloosilva.github.io/calc_repo_docente/>

1. Em **Settings → Pages**, escolha **Source: GitHub Actions**.
2. Faça push em `main` — o workflow `pages.yml` builda e publica.

O `baseURL` do workflow é injetado a partir do endereço do Pages; o valor em
`hugo.toml` já aponta para o destino definitivo. Todos os links internos usam
`RelPermalink`/`relURL`, então funcionam sob o subcaminho do projeto.

## Personalização rápida

Em `hugo.toml`, seção `[params]`: nome da chapa, conselho, handles, URL de votação,
e os endereços do Portal. Textos das seções ficam em `layouts/index.html`.

## Observações

- Nenhuma marca ou logo institucional é usada — apenas tipografia e o nome da chapa.
- A calculadora é material de campanha: **não** substitui contracheque nem parecer
  da Progep. As premissas estão em `/metodologia/`.

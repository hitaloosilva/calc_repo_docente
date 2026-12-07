#!/usr/bin/env node
/**
 * Sincroniza o índice de docentes do IFPE a partir da API do Portal da
 * Transparência (CGU) e grava um JSON estático consumido pelo site.
 *
 * Por que um índice estático?
 *   A API exige um token pessoal (header `chave-api-dados`) e não é CORS-friendly:
 *   não dá para chamá-la do navegador em um site no GitHub Pages sem expor o
 *   token. Então a consulta roda no GitHub Actions (com o token em segredo) e o
 *   site lê apenas o JSON público resultante.
 *
 * Uso:
 *   PORTAL_API_KEY=xxxx node scripts/portal-transparencia.mjs
 *   PORTAL_API_KEY=xxxx node scripts/portal-transparencia.mjs --paginas=40 --debug
 *   node scripts/portal-transparencia.mjs --fixture        # dados de exemplo
 *
 * Saída: data/servidores.json
 *   { atualizadoEm, fonte, orgao, total, servidores: [
 *       { nome, nomeNormalizado, cargo, unidade, jornada, regime, remuneracao, mesReferencia }
 *   ] }
 *   Sem CPF e sem matrícula: o índice não expõe identificadores pessoais.
 */

import { writeFile, mkdir } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';

const BASE = process.env.PORTAL_API_BASE || 'https://api.portaldatransparencia.gov.br/api-de-dados';
const KEY = process.env.PORTAL_API_KEY || '';

/* ------------------------------------------------------------------ argumentos */
const argv = process.argv.slice(2);
const arg = (nome, padrao) => {
  const comIgual = argv.find((a) => a.startsWith(`--${nome}=`));
  if (comIgual) return comIgual.split('=').slice(1).join('=');
  const i = argv.indexOf(`--${nome}`);
  if (i > -1 && argv[i + 1] && !argv[i + 1].startsWith('--')) return argv[i + 1];
  if (i > -1) return true;
  return padrao;
};

const OPCOES = {
  orgao: String(arg('orgao', 'INSTITUTO FEDERAL DE PERNAMBUCO')),
  cargo: String(arg('cargo', 'PROFESSOR')),
  paginas: Number(arg('paginas', 40)),
  tamanhoPagina: Number(arg('tamanho-pagina', 100)),
  espera: Number(arg('espera', 350)),          // ms entre requisições
  saida: String(arg("saida", "static/servidores.json")),
  fixture: Boolean(arg('fixture', false)),
  debug: Boolean(arg('debug', false)),
};

/* ------------------------------------------------------------------- utilidades */
const dorme = (ms) => new Promise((r) => setTimeout(r, ms));

const semAcento = (s) =>
  String(s || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/\s+/g, ' ')
    .trim();

/* Alguns campos mudam de nome entre versões da API — ajuste aqui se necessário. */
const MAPA = {
  nome: ['nome', 'nomeServidor', 'nomeServidorFormatado', 'servidor'],
  cargo: ['cargo', 'descricaoCargo', 'nomeCargo'],
  unidade: ['unidadeOrganizacional', 'lotacao', 'descricaoLotacao', 'unidade', 'orgaoLotacao'],
  jornada: ['jornadaTrabalho', 'jornada', 'regimeTrabalho', 'tipoJornada'],
  remuneracao: ['remuneracaoBasicaBruta', 'remuneracaoBasica', 'vencimentoBasico', 'remuneracao'],
  mes: ['mesReferencia', 'mes', 'dataReferencia'],
  situacao: ['situacao', 'situacaoServidor'],
};

function pega(obj, chaves) {
  for (const k of chaves) {
    const caminho = k.split('.');
    let v = obj;
    for (const p of caminho) {
      if (v && typeof v === 'object' && p in v) v = v[p];
      else { v = undefined; break; }
    }
    if (v !== undefined && v !== null && v !== '') return v;
  }
  return undefined;
}

function numero(v) {
  if (typeof v === 'number') return v;
  if (typeof v !== 'string') return undefined;
  const limpo = v.replace(/[^\d,.-]/g, '').replace(/\.(?=\d{3}\b)/g, '').replace(',', '.');
  const n = Number(limpo);
  return Number.isFinite(n) ? n : undefined;
}

function regimeDe(jornada) {
  if (!jornada) return null;
  const j = semAcento(jornada);
  if (j.includes('dedica') || j.includes('exclusiv') || j === 'de') return 'de';
  if (j.includes('40')) return 'h40';
  if (j.includes('20')) return 'h20';
  return null;
}

/* ------------------------------------------------------------------------- HTTP */
async function requisitar(url, tentativa = 1) {
  const resp = await fetch(url, {
    headers: {
      accept: 'application/json',
      'chave-api-dados': KEY,
      'user-agent': 'calculadora-reposicionamento/1.0 (+github pages)',
    },
  });

  if (resp.status === 429) {
    if (tentativa > 4) throw new Error('Limite de requisições da API excedido (429).');
    const espera = 1000 * tentativa * 2;
    console.warn(`   … 429 recebido, aguardando ${espera}ms`);
    await dorme(espera);
    return requisitar(url, tentativa + 1);
  }
  if (resp.status === 401 || resp.status === 403) {
    throw new Error(
      'Token inválido ou ausente (401/403). Gere sua chave em ' +
        'https://portaldatransparencia.gov.br/api-de-dados/cadastrar-email ' +
        'e exporte como PORTAL_API_KEY.'
    );
  }
  if (!resp.ok) {
    const corpo = await resp.text().catch(() => '');
    const erro = new Error(`HTTP ${resp.status} em ${url}${corpo ? ` — ${corpo.slice(0, 300)}` : ''}`);
    erro.status = resp.status;
    throw erro;
  }
  return resp.json();
}

/* -------------------------------------------------------------------- consulta */
async function coletar() {
  const registros = [];
  let vazios = 0;

  for (let pagina = 1; pagina <= OPCOES.paginas; pagina++) {
    const url = new URL(`${BASE}/servidores`);
    url.searchParams.set('pagina', String(pagina));
    if (OPCOES.tamanhoPagina) url.searchParams.set('tamanhoPagina', String(OPCOES.tamanhoPagina));

    let lote;
    try {
      lote = await requisitar(url.toString());
    } catch (e) {
      if (e.status === 400 && pagina === 1) {
        console.error('\nA API recusou a paginação sem filtro (HTTP 400).');
        console.error('O endpoint /servidores costuma exigir um filtro de nome ou CPF.');
        console.error('Alternativas:');
        console.error('  • rode com --nome="Nome Completo" para consultas pontuais;');
        console.error('  • mantenha o índice já publicado no repositório.\n');
      }
      throw e;
    }

    if (!Array.isArray(lote) || lote.length === 0) {
      vazios++;
      if (vazios >= 2) break;
      await dorme(OPCOES.espera);
      continue;
    }

    if (OPCOES.debug && pagina === 1) {
      console.log('Registro bruto da API (primeiro item):');
      console.log(JSON.stringify(lote[0], null, 2).slice(0, 1800));
    }

    registros.push(...lote);
    console.log(`   página ${pagina}: ${lote.length} registros (total ${registros.length})`);

    if (lote.length < OPCOES.tamanhoPagina) break;
    await dorme(OPCOES.espera);
  }

  return registros;
}

/* ------------------------------------------------------------------ normalizar */
function normalizar(registros) {
  const vistos = new Set();
  const saida = [];

  for (const bruto of registros) {
    const nome = pega(bruto, MAPA.nome);
    if (!nome) continue;

    const cargo = pega(bruto, MAPA.cargo);
    const unidade = pega(bruto, MAPA.unidade);
    const situacao = pega(bruto, MAPA.situacao);

    const textoOrgao = `${unidade || ''} ${pega(bruto, ['orgao', 'siglaOrgao', 'nomeOrgao']) || ''}`;
    if (OPCOES.orgao && textoOrgao && !semAcento(textoOrgao).includes(semAcento(OPCOES.orgao))) continue;
    if (OPCOES.cargo && cargo && !semAcento(cargo).includes(semAcento(OPCOES.cargo))) continue;
    if (situacao && /inativ|aposentad|falecid|exonerad|demitid/i.test(String(situacao))) continue;

    const jornada = pega(bruto, MAPA.jornada);
    const chave = `${semAcento(nome)}|${semAcento(unidade || '')}`;
    if (vistos.has(chave)) continue;
    vistos.add(chave);

    saida.push({
      nome: String(nome).replace(/\s+/g, ' ').trim(),
      nomeNormalizado: semAcento(nome),
      cargo: cargo ? String(cargo) : null,
      unidade: unidade ? String(unidade) : null,
      jornada: jornada ? String(jornada) : null,
      regime: regimeDe(jornada),
      remuneracao: numero(pega(bruto, MAPA.remuneracao)) ?? null,
      mesReferencia: pega(bruto, MAPA.mes) ?? null,
    });
  }

  saida.sort((a, b) => a.nomeNormalizado.localeCompare(b.nomeNormalizado, 'pt-BR'));
  return saida;
}

/* ----------------------------------------------------------------------- saída */
async function gravar(payload) {
  const destino = resolve(OPCOES.saida);
  await mkdir(dirname(destino), { recursive: true });
  await writeFile(destino, JSON.stringify(payload, null, 0) + '\n', 'utf8');
  const kb = (Buffer.byteLength(JSON.stringify(payload)) / 1024).toFixed(1);
  console.log(`\n✔ ${destino} — ${payload.total} servidores (${kb} kB)`);
}

const FIXTURE = {
  atualizadoEm: '2026-12-01',
  fonte: 'dados de exemplo (fixture) — não são pessoas reais',
  orgao: 'INSTITUTO FEDERAL DE PERNAMBUCO',
  total: 4,
  servidores: [
    { nome: 'Exemplo Docente Doutorado', nomeNormalizado: 'exemplo docente doutorado', cargo: 'Professor do Ensino Básico, Técnico e Tecnológico', unidade: 'IFPE — Campus Recife', jornada: 'Dedicação Exclusiva', regime: 'de', remuneracao: 20674.61, mesReferencia: '10/2026' },
    { nome: 'Exemplo Docente Mestrado', nomeNormalizado: 'exemplo docente mestrado', cargo: 'Professor do Ensino Básico, Técnico e Tecnológico', unidade: 'IFPE — Campus Caruaru', jornada: 'Dedicação Exclusiva', regime: 'de', remuneracao: 14424.15, mesReferencia: '10/2026' },
    { nome: 'Exemplo Docente Quarenta Horas', nomeNormalizado: 'exemplo docente quarenta horas', cargo: 'Professor do Ensino Básico, Técnico e Tecnológico', unidade: 'IFPE — Campus Olinda', jornada: '40 horas', regime: 'h40', remuneracao: 12537.0, mesReferencia: '10/2026' },
    { nome: 'Exemplo Docente B1', nomeNormalizado: 'exemplo docente b1', cargo: 'Professor do Ensino Básico, Técnico e Tecnológico', unidade: 'IFPE — Campus Garanhuns', jornada: 'Dedicação Exclusiva', regime: 'de', remuneracao: 14579.19, mesReferencia: '10/2026' },
  ],
};

/* ------------------------------------------------------------------------ main */
async function main() {
  if (OPCOES.fixture) {
    console.log('Gerando fixture de exemplo (sem chamar a API)…');
    await gravar(FIXTURE);
    return;
  }

  if (!KEY) {
    console.error('Defina PORTAL_API_KEY (token do Portal da Transparência).');
    console.error('Cadastro: https://portaldatransparencia.gov.br/api-de-dados/cadastrar-email');
    console.error('Para gerar dados de teste: node scripts/portal-transparencia.mjs --fixture');
    process.exit(1);
  }

  console.log(`Consultando ${BASE} …`);
  console.log(`Filtros: órgão~"${OPCOES.orgao}" · cargo~"${OPCOES.cargo}" · até ${OPCOES.paginas} páginas`);

  const brutos = await coletar();
  console.log(`\n${brutos.length} registros recebidos da API.`);

  const servidores = normalizar(brutos);
  if (!servidores.length) {
    console.warn('Nenhum servidor do IFPE encontrado. O índice NÃO foi sobrescrito.');
    process.exitCode = 2;
    return;
  }

  await gravar({
    atualizadoEm: new Date().toISOString().slice(0, 10),
    fonte: 'Portal da Transparência (CGU) · api.portaldatransparencia.gov.br',
    orgao: OPCOES.orgao,
    total: servidores.length,
    servidores,
  });
}

main().catch((e) => {
  console.error(`\n✖ ${e.message}`);
  process.exit(1);
});

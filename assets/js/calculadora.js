/* Calculadora de perdas salariais — reposicionamento docente (EBTT)
   Modelo por datas: entrada em exercício, data da aceleração da promoção e a
   data real de cada progressão. Compara a trajetória que aconteceu com a que
   teria acontecido se o tempo já cumprido não tivesse sido zerado.
   Sem dependências. */
(function () {
  'use strict';

  var D = window.CALC_DADOS;
  var form = document.getElementById('form-calc');
  var saida = document.getElementById('resultado');
  if (!D || !form || !saida) return;

  var F = Number(D.fator_anual);              // 13 1/3
  var ATRASO_MESES_TEXTO = 'metade do interstício';

  var brl = new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' });
  var dec = new Intl.NumberFormat('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  var R = function (v) { return brl.format(v); };
  var N = function (v) { return dec.format(v); };

  var MESES_CURTOS = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez'];

  /* nomenclatura dos níveis: 'atual' (B1, C1…) ou 'antiga' (D301, D401…) */
  var CODIGOS_ANTIGOS = Array.isArray(D.niveis_antigos) ? D.niveis_antigos : null;
  var NOMENCLATURA = 'atual';

  function rotuloNivel(idx, niveis) {
    if (NOMENCLATURA === 'antiga' && CODIGOS_ANTIGOS && CODIGOS_ANTIGOS[idx]) return CODIGOS_ANTIGOS[idx];
    return niveis[idx];
  }

  function esc(s) {
    return String(s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }

  /* ------------------------------------------------------------------ datas */
  function parseData(v) {
    var m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(v || ''));
    return m ? new Date(+m[1], +m[2] - 1, +m[3]) : null;
  }
  function somarMeses(d, n) {
    var x = new Date(d.getTime());
    var dia = x.getDate();
    x.setDate(1);
    x.setMonth(x.getMonth() + n);
    var ultimo = new Date(x.getFullYear(), x.getMonth() + 1, 0).getDate();
    x.setDate(Math.min(dia, ultimo));
    return x;
  }
  function mesesEntre(a, b) {
    return (b.getFullYear() - a.getFullYear()) * 12 + (b.getMonth() - a.getMonth());
  }
  function chaveDe(d) {
    var m = d.getMonth() + 1;
    return d.getFullYear() + '-' + (m < 10 ? '0' : '') + m;
  }
  function dataCurta(d) {
    return String(d.getDate()).padStart(2, '0') + '/' + String(d.getMonth() + 1).padStart(2, '0') + '/' + d.getFullYear();
  }
  function mesAno(d) {
    return MESES_CURTOS[d.getMonth()] + '/' + d.getFullYear();
  }

  /* ------------------------------------------------------- tabelas e inflação */
  var HISTORICO = (Array.isArray(D.historico) ? D.historico : [])
    .filter(function (h) { return h && h.vigencia && h.valores; })
    .sort(function (a, b) { return a.vigencia < b.vigencia ? -1 : (a.vigencia > b.vigencia ? 1 : 0); });

  var INFL = (window.INFLACAO && window.INFLACAO.meses) ? window.INFLACAO.meses : null;
  var INDICE = null;
  var CHAVES_INFL = null;

  function montaIndice() {
    if (INDICE || !INFL) return;
    INDICE = {};
    var acc = 1;
    CHAVES_INFL = Object.keys(INFL).sort();
    for (var i = 0; i < CHAVES_INFL.length; i++) {
      acc *= 1 + (Number(INFL[CHAVES_INFL[i]].ipca) || 0) / 100;
      INDICE[CHAVES_INFL[i]] = acc;
    }
  }

  function deflator(chave) {
    montaIndice();
    if (!INDICE) return 1;
    var ref = CHAVES_INFL[CHAVES_INFL.length - 1];
    if (chave >= ref) return 1;
    var base = INDICE[chave] || INDICE[CHAVES_INFL[0]];
    return INDICE[ref] / base;
  }

  function rotuloInflacao() {
    montaIndice();
    if (!CHAVES_INFL) return '';
    var p = CHAVES_INFL[CHAVES_INFL.length - 1].split('-');
    return MESES_CURTOS[Number(p[1]) - 1] + '/' + p[0];
  }

  function serie(tit, reg) {
    var t = D.titulacoes[tit];
    return {
      titulacao: tit,
      rotulo: t.rotulo,
      estimado: !!t.estimado,
      niveis: D.niveis[tit],
      valores: t.valores[reg]
    };
  }

  function valoresNaData(tit, reg, chave, constante) {
    var atual = serie(tit, reg).valores;
    if (!HISTORICO.length || constante) return atual;
    var escolhida = null;
    for (var i = 0; i < HISTORICO.length; i++) {
      if (HISTORICO[i].vigencia <= chave) escolhida = HISTORICO[i];
    }
    if (!escolhida) escolhida = HISTORICO[0];
    var v = escolhida.valores[tit] && escolhida.valores[tit][reg];
    return (Array.isArray(v) && v.length === atual.length) ? v : atual;
  }

  /* ------------------------------------------------- regime de interstício */
  /* Interstício da progressão, configurável em data/salarios.yaml.
     A regra vale pela data de INÍCIO do interstício: quem começou antes da
     virada completa em 18 meses, mesmo que a progressão ocorra depois dela. */
  var INT_CFG = D.intersticio || {};
  /* limite inclusivo: interstício iniciado ATÉ essa data completa em 18 meses */
  var INT_ATE = INT_CFG.ate
    ? new Date(INT_CFG.ate + 'T23:59:59')
    : new Date(2012, 11, 31, 23, 59, 59);
  var MESES_ANTIGOS = Number(INT_CFG.meses_antigos || 18);
  var MESES_NOVOS = Number(INT_CFG.meses_novos || 24);

  function intersticioDe(data) {
    return data <= INT_ATE ? MESES_ANTIGOS : MESES_NOVOS;
  }

  function montarEventos(aceleracao, top, porTit) {
    var datas = [];
    var atual = new Date(aceleracao.getTime());
    for (var k = 0; k < top; k++) {
      atual = somarMeses(atual, intersticioDe(atual));
      datas.push(new Date(atual.getTime()));
    }
    return datas;
  }

  /* ------------------------------------------------------------- simulação */
  /* ordem das titulações; cada uma tem um topo de carreira */
  var ORDEM_TIT = ['graduacao', 'especializacao', 'mestrado', 'doutorado'];
  var NIVEIS_CANON = null;

  function niveisCanon() {
    if (!NIVEIS_CANON) NIVEIS_CANON = D.niveis.doutorado;
    return NIVEIS_CANON;
  }

  function topoDe(tit) {
    return D.niveis[tit].length - 1;
  }

  /* teto efetivo: só o doutorado alcança o Titular, e só se a conta incluir a
     promoção (já sou / pretendo). RSC III para no C4 como qualquer titulação. */
  function topoEfetivo(tit, incluirTitular) {
    var t = topoDe(tit);
    if (tit === 'doutorado' && !incluirTitular) return Math.min(t, t - 1);
    return t;
  }

  /* titulação em vigor numa data. Regra: título SEM data é considerado
     adquirido desde o início; título COM data vale a partir dela. Nunca passa
     da titulação final declarada. */
  function titulacaoEm(cfg, data) {
    var ordem = ORDEM_TIT;
    var idxFinal = ordem.indexOf(cfg.titulacao);
    var datas = cfg.datasTitulo || {};
    var t = 'graduacao';
    for (var i = 1; i <= idxFinal; i++) {
      var nome = ordem[i];
      var d = datas[nome];
      if (!d || data >= d) t = nome;
    }
    return t;
  }

  /* valor mensal do nível `k` (índice canônico) na titulação em vigor */
  function valorDoNivel(cfg, tit, k, chave, constante) {
    var v = valoresNaData(tit, cfg.regime, chave, constante);
    var idx = Math.min(k, v.length - 1);
    return v[idx];
  }

  function simular(cfg) {
    var niveis = niveisCanon();
    var topFinal = topoEfetivo(cfg.titulacao, cfg.incluirTitular);
    var base = Math.min(cfg.inicioNivel || 0, topFinal);
    var inicio = cfg.aceleracao;
    var eventos = cfg.eventos.slice(0, topFinal - base);
    var constante = !!cfg.constante;

    var intersticioInicial = intersticioDe(inicio);
    var atraso = Math.round(intersticioInicial / 2);   // metade do interstício zerada
    if (cfg.dataTitular && cfg.incluirTitular && eventos.length === topFinal - base) {
      eventos[eventos.length - 1] = new Date(cfg.dataTitular.getTime());
    }
    var eventosCorrigidos = eventos.map(function (d) { return somarMeses(d, -atraso); });

    var fimReal = eventos.length ? eventos[eventos.length - 1] : inicio;
    var fim = somarMeses(fimReal, 1);
    var totalMeses = Math.max(1, mesesEntre(inicio, fim));

    var hoje = new Date();
    hoje.setDate(1);

    var passado = 0, futuro = 0, passadoCorrigido = 0;
    var somaPor = {}, mesesPor = {};

    var nivelDe = function (datas, quando) {
      var n = 0;
      for (var i = 0; i < datas.length; i++) if (datas[i] <= quando) n = i + 1;
      return Math.min(base + n, topFinal);
    };

    for (var m = 0; m < totalMeses; m++) {
      var data = somarMeses(inicio, m);
      var chave = chaveDe(data);
      var titMes = titulacaoEm(cfg, data);
      var limite = (titMes === cfg.titulacao) ? topFinal : topoDe(titMes);

      var nivelReal = Math.min(nivelDe(eventos, data), limite);
      var nivelIdeal = Math.min(nivelDe(eventosCorrigidos, data), limite);
      if (nivelReal === nivelIdeal) continue;

      var d = valorDoNivel(cfg, titMes, nivelIdeal, chave, constante) -
              valorDoNivel(cfg, titMes, nivelReal, chave, constante);
      somaPor[nivelReal] = (somaPor[nivelReal] || 0) + d;
      mesesPor[nivelReal] = (mesesPor[nivelReal] || 0) + 1;

      if (data <= hoje) {
        passado += d;
        passadoCorrigido += d * deflator(chave);
      } else {
        futuro += d;
      }
    }

    var titHoje = titulacaoEm(cfg, hoje);
    var limiteHoje = (titHoje === cfg.titulacao) ? topFinal : topoDe(titHoje);
    var hojeReal = Math.min(nivelDe(eventos, hoje), limiteHoje);
    var hojeIdeal = Math.min(nivelDe(eventosCorrigidos, hoje), limiteHoje);

    var linhas = [];
    for (var k = base; k < topFinal; k++) {
      var ev = eventos[k - base];
      var evCorr = eventosCorrigidos[k - base];
      var titTransicao = titulacaoEm(cfg, evCorr || inicio);
      var chaveTrans = chaveDe(evCorr || inicio);
      var ifpe = valorDoNivel(cfg, titTransicao, k, chaveTrans, constante);
      var ref = valorDoNivel(cfg, titTransicao, k + 1, chaveTrans, constante);
      var dif = mesesPor[k] ? somaPor[k] / mesesPor[k] : (ref - ifpe);
      linhas.push({
        de: rotuloNivel(k, niveis),
        para: rotuloNivel(k + 1, niveis),
        ifpe: ifpe,
        ref: ref,
        dif: dif,
        ano: dif * F,
        salto: (niveis[k] === 'B4' || niveis[k] === 'C4'),
        dataReal: ev ? dataCurta(ev) : '—',
        dataIdeal: evCorr ? dataCurta(evCorr) : '—',
        status: k < hojeReal ? 'passado' : (k === hojeReal ? 'corrente' : 'futuro')
      });
    }

    var k13 = F / 12;
    return {
      serie: { niveis: niveis, rotulo: D.titulacoes[cfg.titulacao].rotulo, estimado: !!D.titulacoes[cfg.titulacao].estimado, titulacao: cfg.titulacao },
      top: topFinal,
      inicioNivel: base,
      meses: totalMeses,
      atraso: atraso,
      intersticio: intersticioInicial,
      eventos: eventos,
      eventosCorrigidos: eventosCorrigidos,
      inicio: inicio,
      fim: fim,
      nivelAtual: niveis[hojeReal],
      nivelDevido: niveis[hojeIdeal],
      idxAtual: hojeReal,
      idxDevido: hojeIdeal,
      salarioAtual: valorDoNivel(cfg, titHoje, hojeReal, chaveDe(hoje), constante),
      salarioDevido: valorDoNivel(cfg, titHoje, hojeIdeal, chaveDe(hoje), constante),
      difAgora: valorDoNivel(cfg, titHoje, hojeIdeal, chaveDe(hoje), constante) -
                valorDoNivel(cfg, titHoje, hojeReal, chaveDe(hoje), constante),
      passado: passado * k13,
      passadoCorrigido: passadoCorrigido * k13,
      futuro: futuro * k13,
      total: (passado + futuro) * k13,
      linhas: linhas,
      usaHistorico: HISTORICO.length > 0,
      titulacaoHoje: titHoje
    };
  }

  /* --------------------------------------------------------------- leitura */
  function perfilAtual() {
    var modoEl = form.querySelector('input[name="modo"]:checked');
    var modo = modoEl ? modoEl.value : 'simples';
    var tit = form.querySelector('input[name="titulacao"]:checked');
    var reg = form.querySelector('input[name="regime"]:checked');
    var escolha = tit ? tit.value : 'doutorado';
    var semTitular = (escolha === 'rsc3');
    var titulacao = semTitular ? 'doutorado' : escolha;   // mesma tabela de RT
    var titEl = form.querySelector('input[name="titularidade"]:checked');
    var titularidade = semTitular ? 'nao' : (titEl ? titEl.value : 'ja');
    var incluirTitular = titularidade !== 'nao';
    var topFinal = topoEfetivo(titulacao, incluirTitular);

    var entrada = null, aceleracao = null, inicioNivel = Math.min(4, topFinal), datasTitulo = {};

    if (modo === 'simples') {
      var anoEl = form.querySelector('#ano');
      var ano = anoEl ? Number(anoEl.value) : 2019;
      aceleracao = new Date(ano, 6, 1);
    } else {
      entrada = parseData(form.querySelector('#entrada').value);
      aceleracao = parseData(form.querySelector('#aceleracao').value);
      var inicioEl = form.querySelector('#nivelInicio');
      inicioNivel = inicioEl ? Math.min(Number(inicioEl.value) || 0, topFinal) : Math.min(4, topFinal);
      datasTitulo = {
        especializacao: parseData((form.querySelector('#data-especializacao') || {}).value),
        mestrado: parseData((form.querySelector('#data-mestrado') || {}).value),
        doutorado: parseData((form.querySelector('#data-doutorado') || {}).value)
      };
    }
    if (!aceleracao) aceleracao = new Date(2019, 6, 1);

    var padrao = montarEventos(aceleracao, topFinal - inicioNivel);
    var eventos = padrao.slice();
    var usados = 0;

    if (modo === 'avancado') {
      var campos = form.querySelectorAll('.ajuste-data');
      for (var i = 0; i < eventos.length; i++) {
        var campo = campos[i];
        var d = campo ? parseData(campo.value) : null;
        if (d && Math.abs(d - padrao[i]) > 12 * 3600 * 1000) { eventos[i] = d; usados++; }
      }
    }

    for (var j = 1; j < eventos.length; j++) {
      if (eventos[j] < eventos[j - 1]) eventos[j] = new Date(eventos[j - 1].getTime());
    }

    return {
      modo: modo,
      titulacao: titulacao,
      escolha: escolha,
      semTitular: semTitular,
      titularidade: titularidade,
      incluirTitular: incluirTitular,
      regime: reg ? reg.value : 'de',
      entrada: entrada,
      aceleracao: aceleracao,
      inicioNivel: inicioNivel,
      dataTitular: parseData((form.querySelector('#data-titular') || {}).value),
      datasTitulo: datasTitulo,
      eventos: eventos,
      usouAjuste: usados > 0
    };
  }

  /* ---------------------------------------------------------------- timeline */
  function blocoTimeline(s) {
    var inicio = s.inicio.getTime();
    var fim = s.fim.getTime();
    var total = Math.max(1, fim - inicio);
    var pos = function (d) { return ((d.getTime() - inicio) / total) * 100; };

    var real = '', ideal = '';
    var iniReal = inicio, iniIdeal = inicio;
    var base = Math.min(s.inicioNivel || 0, s.top);
    for (var i = base; i <= s.top; i++) {
      var idx = i - base;
      var fimReal = idx < s.eventos.length ? s.eventos[idx].getTime() : fim;
      var fimIdeal = idx < s.eventosCorrigidos.length ? s.eventosCorrigidos[idx].getTime() : fim;
      var larguraReal = Math.max(0, ((fimReal - iniReal) / total) * 100);
      var larguraIdeal = Math.max(0, ((fimIdeal - iniIdeal) / total) * 100);
      var nivel = rotuloNivel(i, s.serie.niveis);
      var curto = (larguraReal < 9 || larguraIdeal < 9);
      var rotulo = nivel;
      if (curto) {
        if (nivel === 'Titular') rotulo = 'Tit.';
        else if (nivel.length > 4) rotulo = nivel.slice(0, 4);
      }
      var curtoR = larguraReal < 9 ? ' lt__bloco--curto' : '';
      var curtoI = larguraIdeal < 9 ? ' lt__bloco--curto' : '';

      real += '<span class="lt__bloco lt__bloco--vermelho' + (i === s.idxAtual ? ' is-atual' : '') + curtoR +
        '" style="left:' + pos(new Date(iniReal)).toFixed(3) + '%;width:' + larguraReal.toFixed(3) + '%">' +
        '<span class="lt__nivel">' + esc(rotulo) + '</span></span>';
      ideal += '<span class="lt__bloco lt__bloco--ouro' + (i === s.idxDevido ? ' is-atual' : '') + curtoI +
        '" style="left:' + pos(new Date(iniIdeal)).toFixed(3) + '%;width:' + larguraIdeal.toFixed(3) + '%">' +
        '<span class="lt__nivel">' + esc(rotulo) + '</span></span>';

      iniReal = fimReal; iniIdeal = fimIdeal;
    }

    return '' +
      '<figure class="lt">' +
        '<figcaption class="lt__titulo">Sua trajetória, mês a mês <span>blocos = tempo em cada nível</span></figcaption>' +
        '<div class="lt__corpo">' +
          '<p class="lt__rot">Com o tempo já cumprido contado</p>' +
          '<div class="lt__trilha lt__trilha--ref">' + ideal + '</div>' +
          '<p class="lt__rot">Como aconteceu no IFPE</p>' +
          '<div class="lt__trilha lt__trilha--eu">' + real + '</div>' +
        '</div>' +
      '</figure>';
  }

  function tabelaLinhas(s) {
    var rotStatus = { passado: 'já ocorreu', corrente: 'acontecendo agora', futuro: 'ainda vem' };
    var out = '';
    for (var i = 0; i < s.linhas.length; i++) {
      var l = s.linhas[i];
      out += '<tr class="' + (l.salto ? 'linha--salto ' : '') + 'linha--' + l.status + '">' +
        '<th scope="row"><span class="degrau">' + esc(l.de) + ' → ' + esc(l.para) + '</span>' +
        '<span class="selo selo--' + l.status + '">' + rotStatus[l.status] + '</span>' +
        '<span class="datas"><span>' + esc(l.dataReal) + '</span><span>→ ' + esc(l.dataIdeal) + '</span></span></th>' +
        '<td class="num">' + N(l.ifpe) + '</td>' +
        '<td class="num">' + N(l.ref) + '</td>' +
        '<td class="num">' + N(l.dif) + '</td>' +
        '<td class="num num--forte">' + N(l.ano) + '</td>' +
        '</tr>';
    }
    return out;
  }

  function frases(perfil, s) {
    var partes = [];
    if (s.difAgora > 0) {
      partes.push('Você está no <strong>' + esc(rotuloNivel(s.idxAtual, s.serie.niveis)) + '</strong>; com o tempo já cumprido contado, ' +
        'estaria no <strong>' + esc(rotuloNivel(s.idxDevido, s.serie.niveis)) + '</strong>. A diferença hoje é de <strong>' +
        R(s.difAgora) + '</strong> por mês.');
    } else if (s.total > 0) {
      partes.push('Hoje você está no <strong>' + esc(rotuloNivel(s.idxAtual, s.serie.niveis)) + '</strong>, o mesmo nível da trajetória corrigida — ' +
        'a diferença volta no degrau seguinte.');
    } else {
      partes.push('Com esses dados ainda não há defasagem entre as duas trajetórias.');
    }
    partes.push('O interstício usado é de <strong>' + s.intersticio + ' meses</strong> e o tempo zerado foi de <strong>' +
      s.atraso + ' meses</strong> (' + ATRASO_MESES_TEXTO + ').');
    return partes.join(' ');
  }

  /* ---------------------------------------------------------------- render */
  function render() {
    var perfil = perfilAtual();
    var baseCfg = {
      titulacao: perfil.titulacao,
      incluirTitular: perfil.incluirTitular,
      regime: perfil.regime,
      inicioNivel: perfil.inicioNivel,
      aceleracao: perfil.aceleracao,
      datasTitulo: perfil.datasTitulo,
      dataTitular: perfil.dataTitular,
      eventos: perfil.eventos
    };
    var sNominal = simular(Object.assign({}, baseCfg, { constante: false }));
    var s = simular(Object.assign({}, baseCfg, { constante: true }));
    var sSemTitular = perfil.incluirTitular && perfil.titulacao === 'doutorado'
      ? simular(Object.assign({}, baseCfg, { constante: true, incluirTitular: false, dataTitular: null }))
      : null;

    var resumo = 'Calculei minha perda com o reposicionamento docente: ' + R(s.total) + ' até o fim da carreira.';
    var link = 'https://wa.me/?text=' + encodeURIComponent(resumo + ' Faça a sua conta: ' + location.href.split('#')[0] + '#calculadora');

    var entradas = perfil.entrada
      ? 'Entrada em ' + dataCurta(perfil.entrada) + ' · aceleração em ' + dataCurta(perfil.aceleracao)
      : 'Aceleração em ' + perfil.aceleracao.getFullYear() + ' (modo simples)';

    var titulos = [];
    if (perfil.datasTitulo.especializacao) titulos.push('RSC I em ' + mesAno(perfil.datasTitulo.especializacao));
    if (perfil.datasTitulo.mestrado) titulos.push('RSC II em ' + mesAno(perfil.datasTitulo.mestrado));
    if (perfil.datasTitulo.doutorado) titulos.push('RSC III em ' + mesAno(perfil.datasTitulo.doutorado));

    saida.innerHTML = '' +
      '<div class="resultado__cabeca">' +
        '<p class="resultado__rotulo">Perda estimada até o topo da carreira</p>' +
        '<p class="resultado__total">' + R(s.total) + '</p>' +
        '<p class="resultado__frase">' + frases(perfil, s) + '</p>' +
        (sSemTitular
          ? '<p class="resultado__comparacao">Sem contar a promoção a Titular, a conta fica em <strong>' +
            R(sSemTitular.total) + '</strong> (até o C4).</p>'
          : '') +
        (Math.abs(sNominal.total - s.total) >= 1
          ? '<div class="resultado__nominal">' +
              '<p class="resultado__nominal-titulo">Com a tabela vigente em cada mês</p>' +
              '<ul class="resultado__nominal-lista">' +
                '<li><span>Total na carreira</span><strong>' + R(sNominal.total) + '</strong></li>' +
                '<li><span>Já perdido, em valores da época</span><strong>' + R(sNominal.passado) + '</strong></li>' +
                '<li><span>Já perdido, corrigido pelo IPCA até ' + rotuloInflacao() + '</span><strong>' +
                  R(sNominal.passadoCorrigido) + '</strong></li>' +
              '</ul>' +
            '</div>'
          : '') +
        '<p class="resultado__selo">' + esc(perfil.semTitular ? 'RSC III (sem doutorado)' : s.serie.rotulo) + ' · ' +
          (perfil.regime === 'de' ? 'dedicação exclusiva' : '40 horas') + ' · ' + entradas +
          (perfil.usouAjuste ? ' · datas de progressão ajustadas' : '') +
          (titulos.length ? ' · ' + titulos.join(' · ') : '') +
          (s.serie.estimado ? ' · <span class="tag-estimativa">valores estimados</span>' : '') +
        '</p>' +
      '</div>' +

      '<div class="cards">' +
        '<div class="card-stat"><span class="card-stat__rot">Já perdido (base abr/2026)</span>' +
          '<span class="card-stat__val">' + R(s.passado) + '</span></div>' +
        '<div class="card-stat"><span class="card-stat__rot">Ainda vai perder (base abr/2026)</span>' +
          '<span class="card-stat__val">' + R(s.futuro) + '</span></div>' +
        '<div class="card-stat"><span class="card-stat__rot">Tempo zerado</span>' +
          '<span class="card-stat__val">' + s.atraso + ' meses</span>' +
          '<span class="card-stat__nota">em cada um dos ' + s.linhas.length + ' degraus</span></div>' +
      '</div>' +

      blocoTimeline(s) +

      '<div class="nomenclatura">' +
        '<span class="nomenclatura__rotulo">Códigos dos níveis</span>' +
        '<div class="nomenclatura__opcoes">' +
          '<button type="button" class="nomenclatura__btn' + (NOMENCLATURA === 'atual' ? ' is-ativo' : '') + '" data-nom="atual">B1 – C4</button>' +
          '<button type="button" class="nomenclatura__btn' + (NOMENCLATURA === 'antiga' ? ' is-ativo' : '') + '" data-nom="antiga">D301 – D404</button>' +
        '</div>' +
      '</div>' +

      '<div class="tabela-wrap tabela-wrap--dinamica">' +
        '<table class="tabela tabela--compacta">' +
          '<caption class="sr-only">Perda por degrau</caption>' +
          '<thead><tr>' +
            '<th scope="col">Degrau<span>data real → corrigida</span></th>' +
            '<th scope="col" class="num">No IFPE<span>mensal</span></th>' +
            '<th scope="col" class="num">Corrigido<span>mensal</span></th>' +
            '<th scope="col" class="num">Diferença<span>mensal</span></th>' +
            '<th scope="col" class="num">Perda/ano<span>× 13⅓</span></th>' +
          '</tr></thead>' +
          '<tbody>' + tabelaLinhas(s) + '</tbody>' +
          '<tfoot><tr><th scope="row">Total na carreira</th><td colspan="3"></td>' +
          '<td class="num">' + R(s.total) + '</td></tr></tfoot>' +
        '</table>' +
      '</div>' +

      '<div class="resultado__pe">' +
        '<p>O valor em destaque usa a tabela de abril/2026 em toda a carreira; a linha em valores nominais usa a tabela vigente em cada mês (malhas de 2015 a 2026). ' +
        'Valores brutos, sem descontos legais. <a href="' + (document.body.dataset.metodologia || '/metodologia/') + '">Metodologia</a>.</p>' +
        '<a class="btn btn--ouro btn--sm" href="' + link + '" target="_blank" rel="noopener">Compartilhar no WhatsApp</a>' +
      '</div>';
  }

  /* ------------------------------------------------- ajustes de datas (UI) */
  var listaAjustes = document.getElementById('ajustes-lista');

  function desenharAjustes() {
    var modoEl = form.querySelector('input[name="modo"]:checked');
    if (!listaAjustes || (modoEl && modoEl.value !== 'avancado')) { if (listaAjustes) listaAjustes.innerHTML = ''; return; }
    var tit = form.querySelector('input[name="titulacao"]:checked');
    var s = serie(tit ? tit.value : 'doutorado', 'de');
    var aceleracao = parseData(form.querySelector('#aceleracao').value) || new Date(2019, 6, 1);
    var top = s.valores.length - 1;
    var inicioEl = form.querySelector('#nivelInicio');
    var base = inicioEl ? Math.min(Number(inicioEl.value), top) : Math.min(4, top);
    var eventos = montarEventos(aceleracao, top - base);
    var html = '';
    for (var i = 0; i < eventos.length; i++) {
      var de = rotuloNivel(base + i, s.niveis);
      var para = rotuloNivel(base + i + 1, s.niveis);
      html += '<label class="ajuste"><span>' + esc(de) + ' → ' + esc(para) + '</span>' +
        '<input type="date" class="ajuste-data" data-i="' + i + '" value="' +
        eventos[i].toISOString().slice(0, 10) + '"></label>';
    }
    listaAjustes.innerHTML = html;
  }

  /* reescreve as opções do select de nível inicial conforme a nomenclatura */
  function atualizarOpcoesNivel() {
    var sel = form.querySelector('#nivelInicio');
    if (!sel) return;
    var niveis = D.niveis.doutorado;
    var atual = sel.value;
    sel.innerHTML = '';
    for (var i = 0; i < niveis.length; i++) {
      var opt = document.createElement('option');
      opt.value = String(i);
      opt.textContent = rotuloNivel(i, niveis);
      sel.appendChild(opt);
    }
    sel.value = atual && Number(atual) < niveis.length ? atual : '4';
  }

  function atualizarTitular() {
    var campo = document.getElementById('campo-titular');
    var tit = form.querySelector('input[name="titulacao"]:checked');
    var ehDoutorado = tit && tit.value === 'doutorado';
    if (campo) campo.hidden = !ehDoutorado;

    var modoEl = form.querySelector('input[name="modo"]:checked');
    var avancado = modoEl && modoEl.value === 'avancado';
    var titEl = form.querySelector('input[name="titularidade"]:checked');
    var jaTitular = titEl && titEl.value === 'ja';
    var campoData = document.getElementById('campo-data-titular');
    if (campoData) campoData.hidden = !(ehDoutorado && avancado && jaTitular);
  }

  function aplicarModo() {
    var modoEl = form.querySelector('input[name="modo"]:checked');
    var modo = modoEl ? modoEl.value : 'simples';
    var simples = document.getElementById('modo-simples');
    var avancado = document.getElementById('modo-avancado');
    if (simples) simples.hidden = modo !== 'simples';
    if (avancado) avancado.hidden = modo !== 'avancado';
  }

  saida.addEventListener('click', function (e) {
    var btn = e.target.closest('.nomenclatura__btn');
    if (!btn) return;
    NOMENCLATURA = btn.getAttribute('data-nom');
    atualizarOpcoesNivel();
    desenharAjustes();
    render();
  });

  form.addEventListener('change', function (e) {
    if (e.target && e.target.name === 'modo') { aplicarModo(); desenharAjustes(); }
    if (e.target && (e.target.name === 'titulacao' || e.target.name === 'titularidade' ||
        e.target.name === 'modo')) atualizarTitular();
    if (e.target && (e.target.id === 'aceleracao' || e.target.name === 'titulacao' ||
        e.target.id === 'nivelInicio')) desenharAjustes();
    render();
  });
  form.addEventListener('submit', function (e) { e.preventDefault(); render(); });

  aplicarModo();
  atualizarTitular();
  atualizarOpcoesNivel();
  desenharAjustes();
  render();
})();

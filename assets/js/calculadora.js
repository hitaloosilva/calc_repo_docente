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
  /* Lei 12.772/2012: interstício de 24 meses a partir de dezembro/2012.
     Antes disso, 18 meses — e quem já estava em curso fazia a próxima em 18. */
  var MUDANCA_INTERSTICIO = new Date(2012, 11, 1);

  function intersticioDe(data) {
    return data < MUDANCA_INTERSTICIO ? 18 : 24;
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
  function simular(cfg) {
    var s = serie(cfg.titulacao, cfg.regime);
    var top = s.valores.length - 1;
    var base = Math.min(cfg.inicioNivel || 0, top);
    var inicio = cfg.aceleracao;
    var eventos = cfg.eventos.slice(0, top - base);
    var constante = !!cfg.constante;

    var intersticioInicial = intersticioDe(inicio);
    var atraso = Math.round(intersticioInicial / 2);   // metade do interstício zerada

    var eventosCorrigidos = eventos.map(function (d) { return somarMeses(d, -atraso); });

    var fimReal = eventos.length ? eventos[eventos.length - 1] : inicio;
    var fim = somarMeses(fimReal, 1);
    var totalMeses = Math.max(1, mesesEntre(inicio, fim));

    var hoje = new Date();
    hoje.setDate(1);

    var passado = 0, futuro = 0, passadoCorrigido = 0;
    var somaPor = [], mesesPor = [];
    for (var i = 0; i < top; i++) { somaPor.push(0); mesesPor.push(0); }

    var nivelDe = function (datas, quando) {
      var n = 0;
      for (var i = 0; i < datas.length; i++) if (datas[i] <= quando) n = i + 1;
      return Math.min(base + n, top);
    };

    var amostras = [];
    for (var m = 0; m < totalMeses; m++) {
      var data = somarMeses(inicio, m);
      var chave = chaveDe(data);
      var nivelReal = nivelDe(eventos, data);
      var nivelIdeal = nivelDe(eventosCorrigidos, data);
      if (nivelReal === nivelIdeal) {
        amostras.push(null);
        continue;
      }
      var v = valoresNaData(cfg.titulacao, cfg.regime, chave, constante);
      var d = v[nivelIdeal] - v[nivelReal];
      somaPor[nivelReal] += d;
      mesesPor[nivelReal] += 1;
      amostras.push({ data: data, nivelReal: nivelReal, nivelIdeal: nivelIdeal, valor: d });
      if (data <= hoje) {
        passado += d;
        passadoCorrigido += d * deflator(chave);
      } else {
        futuro += d;
      }
    }

    var hojeNivelReal = nivelDe(eventos, hoje);
    var hojeNivelIdeal = nivelDe(eventosCorrigidos, hoje);

    var vHoje = valoresNaData(cfg.titulacao, cfg.regime, chaveDe(hoje), constante);

    var linhas = [];
    for (var k = base; k < top; k++) {
      var ev = eventos[k - base];
      var evCorr = eventosCorrigidos[k - base];
      var vRef = valoresNaData(cfg.titulacao, cfg.regime, chaveDe(evCorr), constante);
      var dif = mesesPor[k] ? somaPor[k] / mesesPor[k] : (vRef[k + 1] - vRef[k]);
      linhas.push({
        de: s.niveis[k],
        para: s.niveis[k + 1],
        ifpe: vRef[k],
        ref: vRef[k + 1],
        dif: dif,
        ano: dif * F,
        salto: (s.niveis[k] === 'B4' || s.niveis[k] === 'C4'),
        dataReal: ev ? dataCurta(ev) : '—',
        dataIdeal: evCorr ? dataCurta(evCorr) : '—',
        status: k < hojeNivelReal ? 'passado' : (k === hojeNivelReal ? 'corrente' : 'futuro')
      });
    }

    var k13 = F / 12;
    return {
      serie: s,
      top: top,
      inicioNivel: base,
      meses: totalMeses,
      atraso: atraso,
      intersticio: intersticioInicial,
      eventos: eventos,
      eventosCorrigidos: eventosCorrigidos,
      inicio: inicio,
      fim: fim,
      nivelAtual: s.niveis[hojeNivelReal],
      nivelDevido: s.niveis[hojeNivelIdeal],
      idxAtual: hojeNivelReal,
      idxDevido: hojeNivelIdeal,
      salarioAtual: vHoje[hojeNivelReal],
      salarioDevido: vHoje[hojeNivelIdeal],
      difAgora: vHoje[hojeNivelIdeal] - vHoje[hojeNivelReal],
      passado: passado * k13,
      passadoCorrigido: passadoCorrigido * k13,
      futuro: futuro * k13,
      total: (passado + futuro) * k13,
      linhas: linhas,
      amostras: amostras,
      usaHistorico: HISTORICO.length > 0,
      anos: Math.floor(mesesEntre(inicio, hoje) / 12),
      mesesResto: mesesEntre(inicio, hoje) % 12
    };
  }

  /* --------------------------------------------------------------- leitura */
  function perfilAtual() {
    var tit = form.querySelector('input[name="titulacao"]:checked');
    var reg = form.querySelector('input[name="regime"]:checked');
    var entrada = parseData(form.querySelector('#entrada').value);
    var aceleracao = parseData(form.querySelector('#aceleracao').value);
    if (!aceleracao) aceleracao = new Date(2019, 6, 1);

    var niveisTit = D.niveis[tit ? tit.value : 'doutorado'];
    var top = niveisTit.length - 1;
    var inicioEl = form.querySelector('#nivelInicio');
    var inicioNivel = inicioEl ? Math.min(Number(inicioEl.value) || 0, top) : Math.min(4, top);
    var padrao = montarEventos(aceleracao, top - inicioNivel);
    var eventos = padrao.slice();
    var campos = form.querySelectorAll('.ajuste-data');
    var usados = 0;
    for (var i = 0; i < eventos.length; i++) {
      var campo = campos[i];
      var d = campo ? parseData(campo.value) : null;
      if (d && Math.abs(d - padrao[i]) > 12 * 3600 * 1000) {
        eventos[i] = d;
        usados++;
      }
    }
    // mantém a ordem cronológica mesmo com ajustes fora de sequência
    for (var j = 1; j < eventos.length; j++) {
      if (eventos[j] < eventos[j - 1]) eventos[j] = new Date(eventos[j - 1].getTime());
    }

    return {
      titulacao: tit ? tit.value : 'doutorado',
      regime: reg ? reg.value : 'de',
      entrada: entrada,
      aceleracao: aceleracao,
      inicioNivel: inicioNivel,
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
      var nivel = s.serie.niveis[i];
      var rotulo = (larguraReal < 9 || larguraIdeal < 9) && nivel.length > 3 ? nivel.slice(0, 3) + '.' : nivel;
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
        '<span class="selo selo--' + l.status + '">' + rotStatus[l.status] + '</span></th>' +
        '<td class="datas"><span>' + esc(l.dataReal) + '</span><span>→ ' + esc(l.dataIdeal) + '</span></td>' +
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
      partes.push('Você está no <strong>' + esc(s.nivelAtual) + '</strong>; com o tempo já cumprido contado, ' +
        'estaria no <strong>' + esc(s.nivelDevido) + '</strong>. A diferença hoje é de <strong>' +
        R(s.difAgora) + '</strong> por mês.');
    } else if (s.total > 0) {
      partes.push('Hoje você está no <strong>' + esc(s.nivelAtual) + '</strong>, o mesmo nível da trajetória corrigida — ' +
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
    var sNominal = simular({ titulacao: perfil.titulacao, regime: perfil.regime, inicioNivel: perfil.inicioNivel, aceleracao: perfil.aceleracao, eventos: perfil.eventos, constante: false });
    var s = simular({ titulacao: perfil.titulacao, regime: perfil.regime, inicioNivel: perfil.inicioNivel, aceleracao: perfil.aceleracao, eventos: perfil.eventos, constante: true });

    var resumo = 'Calculei minha perda com o reposicionamento docente: ' + R(s.total) + ' até o fim da carreira.';
    var link = 'https://wa.me/?text=' + encodeURIComponent(resumo + ' Faça a sua conta: ' + location.href.split('#')[0] + '#calculadora');

    var entradas = '';
    if (perfil.entrada) {
      entradas = 'Entrada em ' + dataCurta(perfil.entrada) + ' · aceleração em ' + dataCurta(perfil.aceleracao);
    } else {
      entradas = 'Aceleração em ' + dataCurta(perfil.aceleracao);
    }

    saida.innerHTML = '' +
      '<div class="resultado__cabeca">' +
        '<p class="resultado__rotulo">Perda estimada até o topo da carreira</p>' +
        '<p class="resultado__total">' + R(s.total) + '</p>' +
        '<p class="resultado__frase">' + frases(perfil, s) + '</p>' +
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
        '<p class="resultado__selo">' + esc(s.serie.rotulo) + ' · ' +
          (perfil.regime === 'de' ? 'dedicação exclusiva' : '40 horas') + ' · ' + entradas +
          (perfil.usouAjuste ? ' · datas de progressão ajustadas' : '') +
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

      '<div class="tabela-wrap tabela-wrap--dinamica">' +
        '<table class="tabela tabela--compacta">' +
          '<caption class="sr-only">Perda por degrau</caption>' +
          '<thead><tr>' +
            '<th scope="col">Degrau</th>' +
            '<th scope="col">Datas<span>real → corrigida</span></th>' +
            '<th scope="col" class="num">No IFPE<span>mensal</span></th>' +
            '<th scope="col" class="num">Corrigido<span>mensal</span></th>' +
            '<th scope="col" class="num">Diferença<span>mensal</span></th>' +
            '<th scope="col" class="num">Perda/ano<span>× 13⅓</span></th>' +
          '</tr></thead>' +
          '<tbody>' + tabelaLinhas(s) + '</tbody>' +
          '<tfoot><tr><th scope="row">Total na carreira</th><td colspan="4"></td>' +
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
    if (!listaAjustes) return;
    var tit = form.querySelector('input[name="titulacao"]:checked');
    var s = serie(tit ? tit.value : 'doutorado', 'de');
    var aceleracao = parseData(form.querySelector('#aceleracao').value) || new Date(2019, 6, 1);
    var top = s.valores.length - 1;
    var inicioEl = form.querySelector('#nivelInicio');
    var base = inicioEl ? Math.min(Number(inicioEl.value), top) : Math.min(4, top);
    var eventos = montarEventos(aceleracao, top - base);
    var html = '';
    for (var i = 0; i < eventos.length; i++) {
      var de = s.niveis[base + i];
      var para = s.niveis[base + i + 1];
      html += '<label class="ajuste"><span>' + esc(de) + ' → ' + esc(para) + '</span>' +
        '<input type="date" class="ajuste-data" data-i="' + i + '" value="' +
        eventos[i].toISOString().slice(0, 10) + '"></label>';
    }
    listaAjustes.innerHTML = html;
  }

  form.addEventListener('change', function (e) {
    if (e.target && (e.target.id === 'aceleracao' || e.target.name === 'titulacao' ||
        e.target.id === 'nivelInicio')) desenharAjustes();
    render();
  });
  form.addEventListener('submit', function (e) { e.preventDefault(); render(); });

  desenharAjustes();
  render();
})();

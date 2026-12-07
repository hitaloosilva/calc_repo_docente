/* Calculadora de perdas salariais — reposicionamento docente (EBTT)
   Sem dependências. Expõe window.Calculadora para o módulo do Portal. */
(function () {
  'use strict';

  var D = window.CALC_DADOS;
  var form = document.getElementById('form-calc');
  var saida = document.getElementById('resultado');
  if (!D || !form || !saida) return;

  var F = Number(D.fator_anual);            // 13 1/3
  var MESES = Number(D.meses_por_degrau);    // 24
  var ATRASO = Number(D.meses_de_atraso);    // 12

  var brl = new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' });
  var dec = new Intl.NumberFormat('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  var R = function (v) { return brl.format(v); };
  var N = function (v) { return dec.format(v); };

  function esc(s) {
    return String(s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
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

  /* ---------------------------------------------------------------------------
     Tabelas por vigência.
     Se data/salarios.yaml trouxer `historico` (lista de {vigencia, valores}),
     a simulação usa, para CADA MÊS, a tabela em vigor naquele mês. Sem
     histórico, usa-se a tabela atual em todos os meses (valores constantes).
     ------------------------------------------------------------------------- */
  var HISTORICO = (Array.isArray(D.historico) ? D.historico : [])
    .filter(function (h) { return h && h.vigencia && h.valores; })
    .sort(function (a, b) { return a.vigencia < b.vigencia ? -1 : (a.vigencia > b.vigencia ? 1 : 0); });

  function chaveMes(d) {
    var m = d.getMonth() + 1;
    return d.getFullYear() + '-' + (m < 10 ? '0' : '') + m;
  }

  /* chave AAA-MM do mês atual deslocado em N meses (negativo = passado) */
  function chaveDeslocada(meses) {
    var d = new Date();
    d.setDate(1);
    d.setMonth(d.getMonth() + meses);
    return chaveMes(d);
  }

  /* aceita "10/2026", "2026-10" ou vazio (mês atual) */
  function chaveDeReferencia(ref) {
    if (!ref) return chaveDeslocada(0);
    var s = String(ref).trim();
    var br = s.match(/^(\d{1,2})\/(\d{4})$/);
    if (br) return br[2] + '-' + (Number(br[1]) < 10 ? '0' : '') + Number(br[1]);
    var iso = s.match(/^(\d{4})-(\d{1,2})$/);
    if (iso) return iso[1] + '-' + (Number(iso[2]) < 10 ? '0' : '') + Number(iso[2]);
    return chaveDeslocada(0);
  }

  function valoresNaData(tit, reg, chave) {
    var atual = serie(tit, reg).valores;
    if (!HISTORICO.length) return atual;
    var escolhida = null;
    for (var i = 0; i < HISTORICO.length; i++) {
      if (HISTORICO[i].vigencia <= chave) escolhida = HISTORICO[i];
    }
    if (!escolhida) escolhida = HISTORICO[0];
    var v = escolhida.valores[tit] && escolhida.valores[tit][reg];
    return (Array.isArray(v) && v.length === atual.length) ? v : atual;
  }

  function mesesDesdeAno(ano) {
    var h = new Date();
    var m = (h.getFullYear() - ano) * 12 + h.getMonth();
    return Math.max(0, m);
  }

  /* Simula mês a mês: no IFPE o docente fica ATRASO meses atrás da trajetória
     em que o tempo já cumprido teria sido contado. */
  function simular(perfil) {
    var s = serie(perfil.titulacao, perfil.regime);
    var top = s.valores.length - 1;
    var maxM = MESES * top + ATRASO;

    /* O nível informado (pelo Portal ou à mão) manda no degrau atual, mas
       preserva a fase dentro do ciclo de 24 meses indicada pelo ano. */
    var meses;
    if (typeof perfil.nivel === 'number' && perfil.nivel >= 0) {
      var alvo = Math.min(perfil.nivel, top);
      meses = alvo * MESES + (perfil.meses % MESES);
    } else {
      meses = perfil.meses;
    }
    meses = Math.min(meses, maxM);

    var vHoje = valoresNaData(perfil.titulacao, perfil.regime, chaveDeslocada(0));
    var nivelAtual = Math.min(Math.floor(meses / MESES), top);
    var nivelDevido = Math.min(Math.floor((meses + ATRASO) / MESES), top);

    var passado = 0, futuro = 0;
    var somaPor = [], mesesPor = [];
    for (var i = 0; i < top; i++) { somaPor.push(0); mesesPor.push(0); }

    for (var m = 0; m < maxM; m++) {
      var eu = Math.min(Math.floor(m / MESES), top);
      var ref = Math.min(Math.floor((m + ATRASO) / MESES), top);
      if (ref === eu) continue;
      var vMes = valoresNaData(perfil.titulacao, perfil.regime, chaveDeslocada(m - meses));
      var d = vMes[ref] - vMes[eu];
      somaPor[eu] += d;
      mesesPor[eu] += 1;
      if (m < meses) passado += d; else futuro += d;
    }

    var linhas = [];
    for (var j = 0; j < top; j++) {
      var vIni = valoresNaData(perfil.titulacao, perfil.regime, chaveDeslocada(j * MESES - meses));
      var dif = mesesPor[j] ? somaPor[j] / mesesPor[j] : (vHoje[j + 1] - vHoje[j]);
      linhas.push({
        de: s.niveis[j],
        para: s.niveis[j + 1],
        ifpe: vIni[j],
        ref: vIni[j + 1],
        dif: dif,
        ano: dif * F,
        salto: (s.niveis[j] === 'B4' || s.niveis[j] === 'C4'),
        status: j < nivelAtual ? 'passado' : (j === nivelAtual ? 'corrente' : 'futuro')
      });
    }

    var k = F / 12;
    return {
      serie: s,
      top: top,
      maxM: maxM,
      meses: meses,
      nivelAtual: s.niveis[nivelAtual],
      nivelDevido: s.niveis[nivelDevido],
      idxAtual: nivelAtual,
      idxDevido: nivelDevido,
      salarioAtual: vHoje[nivelAtual],
      salarioDevido: vHoje[nivelDevido],
      difAgora: vHoje[nivelDevido] - vHoje[nivelAtual],
      passado: passado * k,
      futuro: futuro * k,
      total: (passado + futuro) * k,
      linhas: linhas,
      anos: Math.floor(meses / 12),
      mesesResto: meses % 12,
      usaHistorico: HISTORICO.length > 1
    };
  }

  function perfilAtual() {
    var tit = form.querySelector('input[name="titulacao"]:checked');
    var reg = form.querySelector('input[name="regime"]:checked');
    var ano = Number(form.querySelector('#ano').value);
    var nivelEl = form.querySelector('#nivel');
    var nivel = nivelEl && nivelEl.value !== '' ? Number(nivelEl.value) : null;
    return {
      titulacao: tit ? tit.value : 'doutorado',
      regime: reg ? reg.value : 'de',
      ano: ano,
      nivel: nivel,
      meses: mesesDesdeAno(ano)
    };
  }

  function blocoTimeline(s) {
    var v = s.serie.valores, top = s.top;
    var totalW = s.maxM;
    var ref = '', eu = '';
    for (var i = 0; i <= top; i++) {
      var inicioRef = Math.max(0, i * MESES - ATRASO);
      var fimRef = Math.min(i * MESES + MESES - ATRASO, totalW);
      var inicioEu = i * MESES;
      var fimEu = Math.min(inicioEu + MESES, totalW);
      var wRef = Math.max(0, ((fimRef - inicioRef) / totalW) * 100);
      var wEu = Math.max(0, ((fimEu - inicioEu) / totalW) * 100);
      var curtoRef = wRef < 9 ? ' lt__bloco--curto' : '';
      var curtoEu = wEu < 9 ? ' lt__bloco--curto' : '';
      var nivel = s.serie.niveis[i];
      var rotulo = (wRef < 9 || wEu < 9) && nivel.length > 3 ? nivel.slice(0, 3) + '.' : nivel;
      ref += '<span class="lt__bloco lt__bloco--ouro' + (i === s.idxDevido ? ' is-atual' : '') + curtoRef +
        '" style="left:' + ((inicioRef / totalW) * 100).toFixed(3) + '%;width:' + wRef.toFixed(3) + '%">' +
        '<span class="lt__nivel">' + esc(rotulo) + '</span></span>';
      eu += '<span class="lt__bloco lt__bloco--vermelho' + (i === s.idxAtual ? ' is-atual' : '') + curtoEu +
        '" style="left:' + ((inicioEu / totalW) * 100).toFixed(3) + '%;width:' + wEu.toFixed(3) + '%">' +
        '<span class="lt__nivel">' + esc(rotulo) + '</span></span>';
    }
    var hoje = ((s.meses / totalW) * 100).toFixed(3);

    return '' +
      '<figure class="lt">' +
        '<figcaption class="lt__titulo">O mesmo docente, dois calendários <span>cada bloco = 24 meses</span></figcaption>' +
        '<div class="lt__corpo">' +
          '<p class="lt__rot">Com o tempo contado</p>' +
          '<div class="lt__trilha lt__trilha--ref">' + ref + '</div>' +
          '<p class="lt__rot">No IFPE hoje</p>' +
          '<div class="lt__trilha lt__trilha--eu">' + eu + '</div>' +
          '<span class="lt__hoje" style="left:' + hoje + '%"><span>hoje</span></span>' +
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
        '<td class="num">' + N(l.ifpe) + '</td>' +
        '<td class="num">' + N(l.ref) + '</td>' +
        '<td class="num">' + N(l.dif) + '</td>' +
        '<td class="num num--forte">' + N(l.ano) + '</td>' +
        '</tr>';
    }
    return out;
  }

  function texto(perfil, s) {
    var frase;
    if (s.difAgora > 0) {
      frase = 'Você está no <strong>' + esc(s.nivelAtual) + '</strong>. Com o tempo já cumprido contado, ' +
        'estaria no <strong>' + esc(s.nivelDevido) + '</strong>. A diferença hoje é de <strong>' +
        R(s.difAgora) + '</strong> por mês — ' + R(s.difAgora * F) + ' por ano.';
    } else {
      frase = 'Neste intervalo você está no <strong>' + esc(s.nivelAtual) + '</strong>, o mesmo nível da trajetória corrigida. ' +
        'A diferença volta no degrau seguinte: <strong>' + R(s.linhas[Math.min(s.idxAtual, s.linhas.length - 1)].dif) + '</strong> por mês.';
    }
    if (s.total <= 0) {
      frase = 'Com a aceleração há ' + s.anos + ' ano(s), sua carreira ainda está começando: ' +
        'a perda aparece a partir do primeiro degrau seguinte.';
    }
    return frase;
  }

  function render() {
    var perfil = perfilAtual();
    var s = simular(perfil);

    /* tempo real desde a aceleração (não o recalibrado pelo nível informado) */
    var anosReais = Math.floor(perfil.meses / 12);
    var mesesReais = perfil.meses % 12;
    var tempo = anosReais > 0
      ? anosReais + (anosReais === 1 ? ' ano' : ' anos') + (mesesReais > 0 ? ' e ' + mesesReais + ' ' + (mesesReais === 1 ? 'mês' : 'meses') : '')
      : perfil.meses + (perfil.meses === 1 ? ' mês' : ' meses');

    var resumo = 'Calculei minha perda com o reposicionamento docente: ' + R(s.total) + ' até o fim da carreira.';
    var link = 'https://wa.me/?text=' + encodeURIComponent(resumo + ' Faça a sua conta: ' + location.href.split('#')[0] + '#calculadora');

    saida.innerHTML = '' +
      '<div class="resultado__cabeca">' +
        '<p class="resultado__rotulo">Perda estimada até o topo da carreira</p>' +
        '<p class="resultado__total">' + R(s.total) + '</p>' +
        '<p class="resultado__frase">' + texto(perfil, s) + '</p>' +
        '<p class="resultado__selo">' + esc(s.serie.rotulo) + ' · ' +
          (perfil.regime === 'de' ? 'dedicação exclusiva' : '40 horas') +
          ' · aceleração em ' + perfil.ano + ' (' + tempo + ')' +
          (perfil.nivel !== null ? ' · nível informado: ' + esc(s.nivelAtual) : '') +
          (s.serie.estimado ? ' · <span class="tag-estimativa">valores estimados</span>' : '') +
        '</p>' +
      '</div>' +

      '<div class="cards">' +
        '<div class="card-stat"><span class="card-stat__rot">Já perdido até hoje</span>' +
          '<span class="card-stat__val">' + R(s.passado) + '</span></div>' +
        '<div class="card-stat"><span class="card-stat__rot">Ainda vai perder</span>' +
          '<span class="card-stat__val">' + R(s.futuro) + '</span></div>' +
        '<div class="card-stat"><span class="card-stat__rot">Atraso na carreira</span>' +
          '<span class="card-stat__val">1 ano</span>' +
          '<span class="card-stat__nota">em cada um dos ' + s.linhas.length + ' degraus</span></div>' +
      '</div>' +

      blocoTimeline(s) +

      '<div class="tabela-wrap tabela-wrap--dinamica">' +
        '<table class="tabela tabela--compacta">' +
          '<caption class="sr-only">Perda por degrau</caption>' +
          '<thead><tr>' +
            '<th scope="col">Degrau</th>' +
            '<th scope="col" class="num">No IFPE<span>mensal</span></th>' +
            '<th scope="col" class="num">Tempo contado<span>mensal</span></th>' +
            '<th scope="col" class="num">Diferença<span>mensal</span></th>' +
            '<th scope="col" class="num">Perda/ano<span>× 13⅓</span></th>' +
          '</tr></thead>' +
          '<tbody>' + tabelaLinhas(s) + '</tbody>' +
          '<tfoot><tr><th scope="row">Total na carreira</th><td colspan="3"></td>' +
          '<td class="num">' + R(s.total) + '</td></tr></tfoot>' +
        '</table>' +
      '</div>' +

      '<div class="resultado__pe">' +
        '<p>' + (s.usaHistorico
          ? 'Cada mês usa a tabela salarial vigente naquele mês; valores brutos, sem descontos legais. '
          : 'Valores brutos e constantes, tabela de referência de abril/2026 — sem reajustes, portanto em valores dessa data. ') +
        'A projeção assume que as progressões seguem a cada 24 meses. ' +
        '<a href="' + (document.body.dataset.metodologia || '/metodologia/') + '">Metodologia</a>.</p>' +
        '<a class="btn btn--ouro btn--sm" href="' + link + '" target="_blank" rel="noopener">Compartilhar no WhatsApp</a>' +
      '</div>';
  }

  form.addEventListener('change', render);
  form.addEventListener('submit', function (e) { e.preventDefault(); render(); });
  render();

  /* Ponto de entrada usado pelo módulo do Portal da Transparência */
  window.Calculadora = {
    render: render,
    perfil: perfilAtual,
    serie: serie,
    /* recebe { titulacao, regime } já inferidos do Portal */
    aplicar: function (dados) {
      if (!dados) return;
      var tit = form.querySelector('input[name="titulacao"][value="' + dados.titulacao + '"]');
      if (tit) tit.checked = true;
      var reg = form.querySelector('input[name="regime"][value="' + dados.regime + '"]');
      if (reg) reg.checked = true;
      var nivelEl = form.querySelector('#nivel');
      if (nivelEl && typeof dados.nivelIndice === 'number') {
        nivelEl.value = String(Math.min(dados.nivelIndice, 8));
      }
      render();
      saida.scrollIntoView({ behavior: 'smooth', block: 'start' });
    },
    /* comparar remuneração do Portal com a tabela vigente no mês de referência
       e sugerir titulação/regime/nível */
    inferir: function (valor, regimePreferido, mesReferencia) {
      var chave = chaveDeReferencia(mesReferencia);
      var melhor = null;
      Object.keys(D.titulacoes).forEach(function (tit) {
        var regs = regimePreferido ? [regimePreferido] : ['de', 'h40'];
        regs.forEach(function (reg) {
          valoresNaData(tit, reg, chave).forEach(function (v, i) {
            var erro = Math.abs(v - valor) / valor;
            if (!melhor || erro < melhor.erro) {
              melhor = { titulacao: tit, regime: reg, indice: i, erro: erro, vigencia: chave };
            }
          });
        });
      });
      return melhor;
    }
  };
})();

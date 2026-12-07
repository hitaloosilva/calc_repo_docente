/* Consulta ao índice de servidores docentes do IFPE, gerado a partir da API do
   Portal da Transparência (CGU) pelo workflow de sincronização.
   O índice é estático (JSON) — o token da API fica apenas no GitHub Actions. */
(function () {
  'use strict';

  var CFG = window.PORTAL_CFG || {};
  var campo = document.getElementById('busca-nome');
  var lista = document.getElementById('busca-resultados');
  var status = document.getElementById('busca-status');
  if (!campo || !lista || !status) return;

  var dados = null;         // { atualizadoEm, fonte, servidores: [...] }
  var carregando = false;
  var tentou = false;

  var brl = new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' });

  function normaliza(s) {
    return String(s || '')
      .normalize('NFD').replace(/[\u0300-\u036f]/g, '')
      .toLowerCase().replace(/\s+/g, ' ').trim();
  }

  function esc(s) {
    return String(s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }

  function aviso(html, tipo) {
    status.innerHTML = '<p class="busca__aviso' + (tipo ? ' busca__aviso--' + tipo : '') + '">' + html + '</p>';
  }

  function linkPortal() {
    var termo = encodeURIComponent(campo.value.trim());
    return (CFG.busca || 'https://portaldatransparencia.gov.br/busca') + (termo ? '?termo=' + termo : '');
  }

  function carregar() {
    if (dados || carregando || tentou) return Promise.resolve(dados);
    tentou = true;
    carregando = true;
    aviso('Consultando o índice de servidores…');
    return fetch(CFG.indice || 'servidores.json', { cache: 'force-cache' })
      .then(function (r) {
        if (!r.ok) throw new Error('HTTP ' + r.status);
        return r.json();
      })
      .then(function (json) {
        dados = json && Array.isArray(json.servidores) ? json : { servidores: [] };
        carregando = false;
        if (!dados.servidores.length) {
          aviso('O índice de servidores ainda não foi sincronizado. ' +
            'Você pode consultar diretamente no <a href="' + linkPortal() + '" target="_blank" rel="noopener">Portal da Transparência</a>.');
        } else {
          aviso('');
        }
        return dados;
      })
      .catch(function () {
        carregando = false;
        aviso('Não foi possível carregar o índice agora. ' +
          'Consulte seu registro no <a href="' + linkPortal() + '" target="_blank" rel="noopener">Portal da Transparência</a> ' +
          'e preencha os campos abaixo.');
        return null;
      });
  }

  function filtrar(termo) {
    var alvo = normaliza(termo);
    if (alvo.length < 3) return [];
    var partes = alvo.split(' ');
    var achados = [];
    for (var i = 0; i < dados.servidores.length; i++) {
      var s = dados.servidores[i];
      var nome = s.nomeNormalizado || normaliza(s.nome);
      var ok = true;
      for (var p = 0; p < partes.length; p++) {
        if (nome.indexOf(partes[p]) === -1) { ok = false; break; }
      }
      if (ok) achados.push(s);
      if (achados.length >= 40) break;
    }
    achados.sort(function (a, b) {
      var na = normaliza(a.nome), nb = normaliza(b.nome);
      var pa = na.indexOf(alvo) === 0 ? 0 : (na.indexOf(alvo) > -1 ? 1 : 2);
      var pb = nb.indexOf(alvo) === 0 ? 0 : (nb.indexOf(alvo) > -1 ? 1 : 2);
      return pa - pb || na.localeCompare(nb, 'pt-BR');
    });
    return achados.slice(0, 8);
  }

  function linha(s) {
    var meta = [s.cargo, s.unidade].filter(Boolean).join(' · ');
    var valor = typeof s.remuneracao === 'number' ? brl.format(s.remuneracao) : null;
    return '<li><button type="button" class="resultado-item" data-nome="' + esc(s.nome) + '">' +
      '<span class="resultado-item__principal">' +
        '<span class="resultado-item__nome">' + esc(s.nome) + '</span>' +
        '<span class="resultado-item__meta">' + esc(meta) + '</span>' +
      '</span>' +
      (valor ? '<span class="resultado-item__valor">' + valor + '</span>' : '') +
    '</button></li>';
  }

  function busca() {
    var termo = campo.value;
    if (normaliza(termo).length < 3) { lista.innerHTML = ''; return; }
    carregar().then(function () {
      if (!dados || !dados.servidores.length) return;
      var achados = filtrar(termo);
      if (!achados.length) {
        aviso('Nenhum docente encontrado com esse nome no índice. ' +
          'Confira a grafia ou consulte no <a href="' + linkPortal() + '" target="_blank" rel="noopener">Portal da Transparência</a>. ' +
          'Você também pode preencher os campos abaixo manualmente.');
        lista.innerHTML = '';
        return;
      }
      var nota = dados.atualizadoEm
        ? 'Índice público de docentes do IFPE · atualizado em ' + dados.atualizadoEm + ' · sem CPF e sem matrícula'
        : 'Índice público de docentes do IFPE · sem CPF e sem matrícula';
      aviso(achados.length + ' resultado(s). ' + nota);
      lista.innerHTML = achados.map(linha).join('');
    });
  }

  campo.addEventListener('input', function () {
    if (normaliza(campo.value).length >= 3) busca();
    else { lista.innerHTML = ''; aviso(''); }
  });

  campo.addEventListener('focus', function () { carregar(); });

  lista.addEventListener('click', function (e) {
    var btn = e.target.closest('.resultado-item');
    if (!btn || !dados) return;
    var nome = btn.getAttribute('data-nome');
    var reg = null;
    for (var i = 0; i < dados.servidores.length; i++) {
      if (dados.servidores[i].nome === nome) { reg = dados.servidores[i]; break; }
    }
    if (!reg) return;

    var sug = window.Calculadora.inferir(reg.remuneracao, reg.regime || null, reg.mesReferencia || null);
    var confiavel = sug && sug.erro <= 0.06;

    if (confiavel) {
      window.Calculadora.aplicar({
        titulacao: sug.titulacao,
        regime: sug.regime,
        nivelIndice: sug.indice
      });
    }

    var rotulo = confiavel
      ? 'Encontramos seu vínculo: <strong>' + esc(reg.nome) + '</strong>. ' +
        'Pela remuneração informada, o cálculo foi preenchido com <strong>' +
        esc(D_nomeTit(sug.titulacao)) + ' · ' + (sug.regime === 'de' ? 'dedicação exclusiva' : '40 horas') + '</strong> ' +
        'no nível <strong>' + esc(nivelDe(sug)) + '</strong>. ' +
        'Ajuste o ano da aceleração e, se precisar, o nível abaixo.'
      : 'Encontramos seu vínculo: <strong>' + esc(reg.nome) + '</strong>' +
        (typeof reg.remuneracao === 'number' ? ' (remuneração bruta de ' + brl.format(reg.remuneracao) + ')' : '') +
        '. Não foi possível identificar sua titulação pela remuneração — escolha os campos abaixo.';

    aviso(rotulo, 'ok');
    lista.innerHTML = '';
    campo.blur();
  });

  function D_nomeTit(t) {
    var D = window.CALC_DADOS;
    return D && D.titulacoes[t] ? D.titulacoes[t].rotulo : t;
  }

  function nivelDe(sug) {
    var D = window.CALC_DADOS;
    try { return D.niveis[sug.titulacao][sug.indice]; } catch (e) { return '—'; }
  }
})();

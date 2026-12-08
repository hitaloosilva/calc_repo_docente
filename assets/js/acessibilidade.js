/* Controles de acessibilidade: tamanho do texto e alto contraste.
   Preferências ficam no localStorage e são aplicadas no <html>. */
(function () {
  'use strict';

  var raiz = document.documentElement;
  var CHAVE = 'classista-a11y';
  var NIVEIS = ['normal', 'grande', 'maior'];
  var estado = { texto: 'normal', contraste: 'normal' };

  try {
    var salvo = JSON.parse(localStorage.getItem(CHAVE) || '{}');
    if (salvo.texto && NIVEIS.indexOf(salvo.texto) > -1) estado.texto = salvo.texto;
    if (salvo.contraste === 'alto') estado.contraste = 'alto';
  } catch (e) { /* sem localStorage: segue o padrão */ }

  function aplicar() {
    if (estado.texto === 'normal') raiz.removeAttribute('data-texto');
    else raiz.setAttribute('data-texto', estado.texto);

    if (estado.contraste === 'alto') raiz.setAttribute('data-contraste', 'alto');
    else raiz.removeAttribute('data-contraste');

    var botao = document.querySelector('[data-a11y="contraste"]');
    if (botao) {
      botao.setAttribute('aria-pressed', estado.contraste === 'alto' ? 'true' : 'false');
      botao.textContent = estado.contraste === 'alto' ? 'Contraste normal' : 'Alto contraste';
    }
    try { localStorage.setItem(CHAVE, JSON.stringify(estado)); } catch (e) {}
  }

  function mudarTexto(delta) {
    var i = NIVEIS.indexOf(estado.texto) + delta;
    if (i < 0) i = 0;
    if (i > NIVEIS.length - 1) i = NIVEIS.length - 1;
    estado.texto = NIVEIS[i];
    aplicar();
  }

  document.addEventListener('click', function (e) {
    var btn = e.target.closest('[data-a11y]');
    if (!btn) return;
    var acao = btn.getAttribute('data-a11y');
    if (acao === 'texto-mais') mudarTexto(1);
    else if (acao === 'texto-menos') mudarTexto(-1);
    else if (acao === 'contraste') {
      estado.contraste = estado.contraste === 'alto' ? 'normal' : 'alto';
      aplicar();
    }
  });

  /* atalho: Alt+1 / Alt+2 / Alt+3 ajustam o texto */
  document.addEventListener('keydown', function (e) {
    if (!e.altKey) return;
    if (e.key === '1') { estado.texto = 'normal'; aplicar(); }
    else if (e.key === '2') { estado.texto = 'grande'; aplicar(); }
    else if (e.key === '3') { estado.texto = 'maior'; aplicar(); }
  });

  aplicar();
})();

/*
 * Tela de abertura (splash) do Facil — identidade visual 0.27.0.
 *
 * Arquivo externo por causa da CSP (`script-src 'self'`).
 * - `facilBootDone()`: chamado pelo `main.tsx` depois do primeiro commit do
 *   React; faz o fade de 220 ms e remove o splash do DOM em 260 ms.
 * - Timeout de 12 s: se o aplicativo não montar, mostra o recado com link para
 *   recarregar; o pulso do F continua (nada trava).
 */
(function () {
  var TIMEOUT_MS = 12000;
  var REMOVE_AFTER_MS = 260;

  var loader = document.getElementById("boot-splash");
  if (!loader) return;

  var timeoutId = null;
  var done = false;

  function showTimeoutMessage() {
    if (done) return;
    var box = document.getElementById("boot-timeout");
    if (box) box.hidden = false;
  }

  window.facilBootDone = function () {
    if (done) return;
    done = true;
    if (timeoutId !== null) {
      clearTimeout(timeoutId);
      timeoutId = null;
    }
    loader.classList.add("is-leaving");
    setTimeout(function () {
      if (loader.parentNode) loader.parentNode.removeChild(loader);
    }, REMOVE_AFTER_MS);
  };

  timeoutId = setTimeout(showTimeoutMessage, TIMEOUT_MS);

  // Erro ao carregar o main/assets antecipa o recado (fase de captura).
  window.addEventListener(
    "error",
    function (event) {
      var target = event.target;
      if (target && target.tagName === "SCRIPT") showTimeoutMessage();
    },
    true,
  );
})();

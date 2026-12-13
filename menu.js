// Menu du téléphone : le bouton aux trois traits ouvre et ferme le menu
(function () {
  var top = document.querySelector('.top'), btn = top.querySelector('.burger');
  function set(open) {
    top.classList.toggle('open', open);
    document.documentElement.classList.toggle('menu-open', open);
    btn.setAttribute('aria-expanded', open);
    btn.setAttribute('aria-label', open ? 'Fermer le menu' : 'Ouvrir le menu');
  }
  btn.addEventListener('click', function () { set(!top.classList.contains('open')); });
  document.addEventListener('keydown', function (e) {
    if (e.key === 'Escape' && top.classList.contains('open')) { set(false); btn.focus(); }
  });
  // retour en arrière ou passage en grand écran : menu refermé
  window.addEventListener('pageshow', function () { set(false); });
  window.matchMedia('(min-width:861px)').addEventListener('change', function () { set(false); });
})();

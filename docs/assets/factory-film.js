/* Keep media URLs inert until the visitor explicitly starts the film. */
(function () {
  'use strict';
  document.querySelectorAll('.factory-film').forEach(function (film) {
    var video = film.querySelector('.factory-film__video');
    var start = film.querySelector('.factory-film__start');
    var status = film.querySelector('.factory-film__status');
    if (!video || !start || !video.dataset.src) return;

    function showFailure() {
      if (status) status.hidden = false;
    }
    video.addEventListener('error', showFailure);
    video.addEventListener('playing', function () {
      if (status) status.hidden = true;
    });
    start.addEventListener('click', function () {
      if (!video.getAttribute('src')) video.setAttribute('src', video.dataset.src);
      start.hidden = true;
      video.focus({preventScroll: true});
      try {
        var playback = video.play();
        if (playback && typeof playback.catch === 'function') playback.catch(showFailure);
      } catch (_) {
        showFailure();
      }
    });
    start.hidden = false;
  });
})();

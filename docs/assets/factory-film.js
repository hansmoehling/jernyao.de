/* Keep media URLs inert until the visitor explicitly starts the film. */
(function () {
  'use strict';
  document.querySelectorAll('.factory-film').forEach(function (film) {
    var video = film.querySelector('.factory-film__video');
    var start = film.querySelector('.factory-film__start');
    var status = film.querySelector('.factory-film__status');
    if (!video || !start || !video.dataset.src) return;
    var started = false;
    var manualCaptions = false;
    var automaticMode = null;

    function captionTrack() {
      return video.textTracks && video.textTracks[0];
    }
    function rememberCaptionChoice() {
      var track = captionTrack();
      // Native CC changes can arrive after volumechange. Compare the current
      // mode as well as listening for change; our own queued events are ignored.
      if (started && track && automaticMode !== null && track.mode !== automaticMode) {
        manualCaptions = true;
      }
    }
    function updateCaptions() {
      if (!started) return;
      var track = captionTrack();
      if (!track) return;
      rememberCaptionChoice();
      if (manualCaptions) return;
      automaticMode = video.muted || video.volume === 0 ? 'showing' : 'disabled';
      track.mode = automaticMode;
    }
    if (video.textTracks) video.textTracks.addEventListener('change', rememberCaptionChoice);
    video.addEventListener('volumechange', updateCaptions);

    function showFailure() {
      if (status) status.hidden = false;
    }
    video.addEventListener('error', showFailure);
    video.addEventListener('playing', function () {
      if (status) status.hidden = true;
    });
    start.addEventListener('click', function () {
      video.querySelectorAll('track[data-src]').forEach(function (track) {
        if (!track.getAttribute('src')) track.setAttribute('src', track.dataset.src);
      });
      started = true;
      updateCaptions();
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

(function (w, d) {
  "use strict";
  var video, label, lastView = "home", torrentActive = false;
  var statsTimer = null, waitingTimer = null, preparingTorrent = false;
  function status(value) { if (label) label.textContent = value; }
  function activeView() {
    var active = d.querySelector(".view.active");
    return active && active.id ? active.id.replace(/^view-/, "") : "home";
  }
  function clearTimers() {
    if (statsTimer) { clearInterval(statsTimer); statsTimer = null; }
    if (waitingTimer) { clearTimeout(waitingTimer); waitingTimer = null; }
    preparingTorrent = false;
  }
  function stopTorrent() {
    if (torrentActive && w.NotflixTorrent) {
      torrentActive = false;
      w.NotflixTorrent.stop();
    }
  }
  function showStats() {
    if (!w.NotflixTorrent || !w.NotflixTorrent.getStats) return;
    w.NotflixTorrent.getStats(function (error, data) {
      if (error || !data || (!torrentActive && !preparingTorrent)) return;
      if (!data.stats) {
        if (preparingTorrent) status("Preparando torrent · esperando la primera respuesta del motor…");
        return;
      }
      var stats = data.stats || {};
      var rate = Number(stats.downBps || 0);
      var peers = Number(stats.peers || 0);
      var seeds = Number(stats.seeds || 0);
      var mbps = (rate * 8 / 1000000).toFixed(2);
      if (preparingTorrent) {
        status("Preparando torrent · " + mbps + " Mb/s · " + peers + " pares · " + seeds + " semillas.");
      } else if (torrentActive && video && video.paused && rate > 0) {
        status("Recibiendo datos · " + mbps + " Mb/s · " + peers + " pares.");
      }
    });
  }
  function startStats() {
    if (statsTimer) clearInterval(statsTimer);
    statsTimer = setInterval(showStats, 5000);
    showStats();
  }
  function play(url, returnView) {
    url = String(url || "").replace(/^\s+|\s+$/g, "");
    if (!/^https?:\/\//i.test(url)) {
      status("La fuente no contiene una URL HTTP/HTTPS reproducible.");
      return;
    }
    var isLocalTorrent = /^http:\/\/127\.0\.0\.1:11472\//i.test(url);
    if (torrentActive && !isLocalTorrent) stopTorrent();
    clearTimers();
    torrentActive = isLocalTorrent;
    lastView = returnView || activeView();
    if (lastView === "player") lastView = "home";
    w.NotflixApp.showView("player");
    video.pause();
    video.removeAttribute("src");
    video.load();
    video.src = url;
    video.load();
    status("Abriendo fuente de vídeo…");
    if (torrentActive) startStats();
    var promise = video.play();
    if (promise && promise.then) {
      promise.then(function () { status("Reproduciendo."); }, function () {
        status("La fuente está preparada. Pulsa Play en los controles del televisor.");
      });
    }
  }
  function playTorrent(stream) {
    if (!w.NotflixTorrent) {
      w.NotflixApp.showView("player");
      status("El módulo del motor BitTorrent no está disponible en esta instalación.");
      return;
    }
    lastView = activeView();
    if (lastView === "player") lastView = "home";
    clearTimers();
    stopTorrent();
    w.NotflixApp.showView("player");
    video.pause();
    video.removeAttribute("src");
    video.load();
    preparingTorrent = true;
    status("Iniciando servicio BitTorrent del televisor…");
    startStats();
    w.NotflixTorrent.open(stream, function (error, url) {
      preparingTorrent = false;
      if (error) {
        if (statsTimer) { clearInterval(statsTimer); statsTimer = null; }
        w.NotflixTorrent.stop();
        status("No se pudo preparar esta fuente torrent: " + error.message);
        return;
      }
      play(url, lastView);
    }, function (message) {
      status(message);
    });
  }
  function armWaitingWatchdog() {
    if (waitingTimer) clearTimeout(waitingTimer);
    waitingTimer = setTimeout(function () {
      if (!video || video.paused || video.ended) return;
      status(torrentActive
        ? "El reproductor sigue esperando datos del torrent. Comprueba pares, semillas y compatibilidad del archivo."
        : "El vídeo lleva 30 segundos sin recibir datos. La fuente puede estar bloqueada o no responder.");
      showStats();
    }, 30000);
  }
  function init() {
    video = d.getElementById("video-player");
    label = d.getElementById("player-status");
    d.getElementById("play-url").addEventListener("click", function () {
      play(d.getElementById("media-url").value, "settings");
    });
    d.getElementById("open-player").addEventListener("click", function () {
      w.NotflixApp.showView("settings");
      d.getElementById("media-url").focus();
    });
    d.getElementById("close-player").addEventListener("click", function () {
      clearTimers();
      video.pause();
      video.removeAttribute("src");
      video.load();
      stopTorrent();
      w.NotflixApp.showView(lastView);
    });
    video.addEventListener("loadstart", function () { status("Conectando con la fuente…"); });
    video.addEventListener("loadedmetadata", function () {
      if (waitingTimer) { clearTimeout(waitingTimer); waitingTimer = null; }
      status("Vídeo preparado. Iniciando reproducción…");
    });
    video.addEventListener("timeupdate", function () {
      if (waitingTimer) { clearTimeout(waitingTimer); waitingTimer = null; }
    });
    video.addEventListener("ended", function () {
      clearTimers();
      stopTorrent();
      status("Reproducción finalizada.");
    });
    video.addEventListener("error", function () {
      var error = video.error, code = error ? error.code : 0;
      var messages = {
        1: "La reproducción se ha cancelado.",
        2: "Error de red al recibir el vídeo.",
        3: "Error de decodificación: el códec, perfil o pista de audio no es compatible con webOS.",
        4: "Formato o fuente no compatible con el reproductor del televisor."
      };
      clearTimers();
      stopTorrent();
      status((messages[code] || "No se pudo reproducir la fuente.") +
        " (código " + code + ", red " + video.networkState + ", estado " + video.readyState + ").");
    });
    video.addEventListener("playing", function () {
      if (waitingTimer) { clearTimeout(waitingTimer); waitingTimer = null; }
      status("Reproduciendo.");
      if (statsTimer) { clearInterval(statsTimer); statsTimer = null; }
    });
    video.addEventListener("waiting", armWaitingWatchdog);
    video.addEventListener("stalled", armWaitingWatchdog);
    video.addEventListener("pause", function () {
      if (video && !video.ended && torrentActive) showStats();
    });
  }
  w.NotflixPlayer = { init: init, play: play, playTorrent: playTorrent };
}(window, document));

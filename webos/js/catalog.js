(function (w, d) {
  "use strict";
  var KEY = "notflix.webos.tmdb.apiKey";
  var type = "movie";
  var request = null;
  function byId(id) { return d.getElementById(id); }
  function clean(value) { return String(value || "").replace(/^\s+|\s+$/g, ""); }
  function status(message) { byId("catalog-status").textContent = message; }
  function apiKey() { return clean(w.localStorage.getItem(KEY)); }
  function requestJson(url, done) {
    var xhr = new XMLHttpRequest();
    xhr.open("GET", url, true);
    xhr.timeout = 15000;
    xhr.onreadystatechange = function () {
      if (xhr.readyState !== 4) { return; }
      if (xhr.status >= 200 && xhr.status < 300) {
        try { done(null, JSON.parse(xhr.responseText)); }
        catch (e) { done(new Error("La respuesta de TMDB no es JSON válido.")); }
      } else {
        var message = "TMDB respondió HTTP " + xhr.status + ".";
        try {
          var body = JSON.parse(xhr.responseText);
          if (body.status_message) { message += " " + body.status_message; }
        } catch (ignore) {}
        done(new Error(message));
      }
    };
    xhr.onerror = function () { done(new Error("Error de red o CORS al conectar con TMDB.")); };
    xhr.ontimeout = function () { done(new Error("TMDB ha tardado demasiado en responder.")); };
    try { xhr.send(null); } catch (e) { done(e); }
    return xhr;
  }
  function escapeText(value) { return String(value || ""); }
  function render(items) {
    var node = byId("catalog-results");
    var i;
    node.innerHTML = "";
    if (!items.length) {
      node.textContent = "No se han encontrado resultados.";
      w.NotflixRemote.refresh();
      return;
    }
    for (i = 0; i < items.length; i += 1) {
      (function (item) {
        var card = d.createElement("div");
        var poster = d.createElement("img");
        var copy = d.createElement("div");
        var title = d.createElement("h3");
        var meta = d.createElement("p");
        var overview = d.createElement("p");
        var button = d.createElement("button");
        var date = item.release_date || item.first_air_date || "";
        card.className = "catalog-card";
        if (item.poster_path) {
          poster.src = "https://image.tmdb.org/t/p/w342" + item.poster_path;
          poster.alt = "";
        } else {
          poster.className = "poster-missing";
          poster.alt = "Sin cartel";
        }
        title.textContent = escapeText(item.title || item.name || "Sin título");
        meta.className = "catalog-meta";
        meta.textContent = (type === "movie" ? "Película" : "Serie") + (date ? " · " + date.substring(0, 4) : "");
        overview.className = "catalog-overview";
        overview.textContent = escapeText(item.overview || "Sin sinopsis disponible.");
        button.className = "catalog-select";
        button.textContent = "Ver ficha";
        button.addEventListener("click", function () {
          var detailType = type;
          var detailUrl = "https://api.themoviedb.org/3/" + detailType + "/" + item.id +
            "?api_key=" + encodeURIComponent(apiKey()) + "&language=es-ES";
          status("Cargando ficha…");
          requestJson(detailUrl, function (error, detail) {
            if (error) { status(error.message); return; }
            showDetail(detail, detailType);
          });
        });
        copy.appendChild(title);
        copy.appendChild(meta);
        copy.appendChild(overview);
        copy.appendChild(button);
        card.appendChild(poster);
        card.appendChild(copy);
        node.appendChild(card);
      }(items[i]));
    }
    status(items.length + " resultado(s).");
    w.NotflixRemote.refresh();
  }
  function showDetail(item, detailType) {
    var node = byId("catalog-results");
    var card = d.createElement("div");
    var title = d.createElement("h2");
    var overview = d.createElement("p");
    var meta = d.createElement("p");
    var back = d.createElement("button");
    var date = item.release_date || item.first_air_date || "";
    node.innerHTML = "";
    card.className = "catalog-detail";
    title.textContent = item.title || item.name || "Sin título";
    meta.className = "catalog-meta";
    meta.textContent = (detailType === "movie" ? "Película" : "Serie") +
      (date ? " · " + date.substring(0, 4) : "") +
      (item.vote_average ? " · Nota TMDB: " + item.vote_average + "/10" : "");
    overview.textContent = item.overview || "Sin sinopsis disponible.";
    overview.className = "catalog-overview";
    back.className = "catalog-select";
    back.textContent = "Volver a resultados";
    back.addEventListener("click", search);
    card.appendChild(title);
    card.appendChild(meta);
    card.appendChild(overview);
    if (item.poster_path) {
      var poster = d.createElement("img");
      poster.className = "detail-poster";
      poster.src = "https://image.tmdb.org/t/p/w500" + item.poster_path;
      poster.alt = "";
      card.appendChild(poster);
    }
    var streamsButton = d.createElement("button");
    var streamsOutput = d.createElement("div");
    streamsButton.className = "catalog-select";
    streamsButton.textContent = "Buscar fuentes en complementos";
    streamsOutput.className = "catalog-stream-results";
    streamsButton.addEventListener("click", function () {
      var resourceType = detailType === "tv" ? "tv" : "movie";
      streamsButton.disabled = true;
      streamsOutput.textContent = "Obteniendo identificador IMDb…";
      var externalUrl = "https://api.themoviedb.org/3/" + detailType + "/" + item.id +
        "/external_ids?api_key=" + encodeURIComponent(apiKey());
      requestJson(externalUrl, function (externalError, external) {
        if (externalError) { streamsOutput.textContent = externalError.message; streamsButton.disabled = false; return; }
        if (!external || !external.imdb_id) {
          streamsOutput.textContent = "TMDB no proporciona un identificador IMDb para este título.";
          streamsButton.disabled = false;
          return;
        }
        if (!w.NotflixStremio) {
          streamsOutput.textContent = "El módulo de complementos Stremio no está disponible.";
          streamsButton.disabled = false;
          return;
        }
        streamsOutput.textContent = "Consultando complementos para " + external.imdb_id + "…";
        w.NotflixStremio.getStreams(resourceType, external.imdb_id, 1, 1, function (streamError, streams, warnings) {
          streamsOutput.innerHTML = "";
          if (streamError) {
            streamsOutput.textContent = streamError.message;
          } else if (!streams.length) {
            streamsOutput.textContent = "Los complementos no han devuelto fuentes para este título.";
          } else {
            var heading = d.createElement("p");
            heading.className = "catalog-meta";
            heading.textContent = streams.length + " fuente(s) recibidas.";
            streamsOutput.appendChild(heading);
            streams.forEach(function (stream) {
              var row = d.createElement("div");
              var label = d.createElement("p");
              var details = d.createElement("p");
              row.className = "catalog-stream";
              label.className = "catalog-meta";
              label.textContent = (stream.name || stream._addonName || "Fuente") + (stream.title ? " · " + stream.title : "");
              details.className = "catalog-overview";
              details.textContent = [stream.quality, stream.behaviorHints && stream.behaviorHints.notWebReady ? "No preparado para web" : "", stream.infoHash ? "Torrent BitTorrent" : ""].filter(Boolean).join(" · ");
              row.appendChild(label);
              if (details.textContent) { row.appendChild(details); }
              if (stream.url && (stream.url.indexOf("http://") === 0 || stream.url.indexOf("https://") === 0)) {
                var play = d.createElement("button");
                play.className = "catalog-select";
                play.textContent = "Reproducir";
                play.addEventListener("click", function () { w.NotflixPlayer.play(stream.url); });
                row.appendChild(play);
              } else if (stream.infoHash || stream.info_hash || stream.infohash || (stream.url && /^magnet:/i.test(stream.url))) {
                var torrentPlay = d.createElement("button");
                torrentPlay.className = "catalog-select";
                torrentPlay.textContent = "Reproducir torrent";
                torrentPlay.addEventListener("click", function () { w.NotflixPlayer.playTorrent(stream); });
                row.appendChild(torrentPlay);
              } else {
                var unsupported = d.createElement("p");
                unsupported.className = "catalog-overview";
                unsupported.textContent = "Sin URL HTTP directa: el reproductor webOS no puede abrir esta fuente.";
                row.appendChild(unsupported);
              }
              streamsOutput.appendChild(row);
            });
            if (warnings && warnings.length) {
              var warning = d.createElement("p");
              warning.className = "catalog-overview";
              warning.textContent = "Avisos: " + warnings.join(" | ");
              streamsOutput.appendChild(warning);
            }
          }
          streamsButton.disabled = false;
          w.NotflixRemote.refresh();
        });
      });
    });
    card.appendChild(streamsButton);
    card.appendChild(streamsOutput);
    card.appendChild(back);
    node.appendChild(card);
    status("Ficha de TMDB.");
    w.NotflixRemote.refresh();
  }
  function search() {
    var query = clean(byId("search-input").value);
    var key = apiKey();
    if (!key) { status("Configura primero tu API key de TMDB en Ajustes."); return; }
    if (!query) { status("Escribe un título para buscar."); return; }
    if (request && request.abort) { request.abort(); }
    byId("catalog-results").innerHTML = "";
    status("Buscando en TMDB…");
    var url = "https://api.themoviedb.org/3/search/" + type + "?api_key=" +
      encodeURIComponent(key) + "&language=es-ES&include_adult=false&query=" + encodeURIComponent(query);
    request = requestJson(url, function (error, data) {
      if (error) { status(error.message); return; }
      render(data.results || []);
    });
  }
  function init() {
    byId("tmdb-key").value = apiKey();
    byId("tmdb-save").addEventListener("click", function () {
      var value = clean(byId("tmdb-key").value);
      if (value) { w.localStorage.setItem(KEY, value); }
      else { w.localStorage.removeItem(KEY); }
      status(value ? "API key guardada en este televisor." : "API key eliminada.");
    });
    byId("search-button").addEventListener("click", search);
    byId("search-input").addEventListener("keydown", function (event) {
      if ((event.keyCode || event.which) === 13) { search(); event.preventDefault(); }
    });
    byId("search-movies").addEventListener("click", function () {
      type = "movie";
      byId("search-movies").className = "type-button selected";
      byId("search-tv").className = "type-button";
      if (clean(byId("search-input").value)) { search(); }
    });
    byId("search-tv").addEventListener("click", function () {
      type = "tv";
      byId("search-tv").className = "type-button selected";
      byId("search-movies").className = "type-button";
      if (clean(byId("search-input").value)) { search(); }
    });
  }
  w.NotflixCatalog = { init: init, search: search };
}(window, document));

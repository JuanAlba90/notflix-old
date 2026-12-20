(function (w, d) {
  "use strict";
  var current = null, currentExtra = {}, currentOffset = 0, lastMetas = [];
  function byId(id) { return d.getElementById(id); }
  function clean(v) { return String(v || "").replace(/^\s+|\s+$/g, ""); }
  function node(tag, cls, value) {
    var el = d.createElement(tag);
    if (cls) { el.className = cls; }
    if (typeof value !== "undefined") { el.textContent = value; }
    return el;
  }
  function status(value) { byId("stremio-catalog-status").textContent = value; }
  function searchPlaceholder() { byId("stremio-catalog-search").value = ""; }
  function renderCatalogList() {
    var root = byId("stremio-catalog-list"), entries = w.NotflixStremio.getCatalogs(), i;
    root.innerHTML = "";
    if (!entries.length) {
      root.textContent = "Instala un complemento que proporcione catálogos, como Nuvio Catalog Addon.";
      return;
    }
    for (i = 0; i < entries.length; i += 1) {
      (function (entry) {
        var b = node("button", "type-button", (entry.catalog.type === "series" ? "Series · " : "Películas · ") + entry.catalog.name);
        b.addEventListener("click", function () {
          current = entry;
          var select = byId("stremio-catalog-genre"), extras = entry.catalog.extra || [], j, k;
          select.innerHTML = "";
          select.appendChild(node("option", "", "Todos los géneros / filtros"));
          for (j = 0; j < extras.length; j += 1) {
            if (extras[j].name === "genre" && extras[j].options) {
              for (k = 0; k < extras[j].options.length; k += 1) {
                var opt = node("option", "", extras[j].options[k]); opt.value = extras[j].options[k]; select.appendChild(opt);
              }
            }
          }
          searchPlaceholder();
          openCatalog(entry, {}, 0);
        });
        root.appendChild(b);
      }(entries[i]));
    }
    w.NotflixRemote.refresh();
  }
  function openCatalog(entry, extra, skip) {
    current = entry;
    currentExtra = extra || {};
    currentExtra.skip = skip || 0;
    currentOffset = skip || 0;
    status("Cargando " + entry.catalog.name + "…");
    byId("stremio-catalog-results").innerHTML = "";
    w.NotflixStremio.getCatalog(entry, currentExtra, function (error, metas) {
      if (error) { status("No se pudo cargar el catálogo: " + error.message); return; }
      lastMetas = metas;
      currentOffset = metas.length;
      renderMetas(metas, skip || 0);
    });
  }
  function renderMetas(metas, skip) {
    var root = byId("stremio-catalog-results"), i;
    root.innerHTML = "";
    if (!metas.length && !skip) {
      root.textContent = "Este catálogo no contiene resultados.";
      status("0 resultados.");
      return;
    }
    for (i = 0; i < metas.length; i += 1) {
      (function (meta) {
        var card = node("div", "catalog-card"), copy = node("div"), title = node("h3", "", meta.name || "Sin título");
        var poster = node("img"), info = node("p", "catalog-meta");
        if (meta.poster) { poster.src = meta.poster; poster.alt = ""; }
        else { poster.className = "poster-missing"; poster.alt = "Sin cartel"; }
        info.textContent = (current.catalog.type === "series" ? "Serie" : "Película") +
          (meta.releaseInfo ? " · " + meta.releaseInfo : "") +
          (meta.year ? " · " + meta.year : "") +
          (meta.imdbRating ? " · IMDb " + meta.imdbRating : "");
        var desc = node("p", "catalog-overview", meta.description || meta.plot || "");
        var open = node("button", "catalog-select", "Ver detalles y fuentes");
        open.addEventListener("click", function () { showMeta(meta); });
        copy.appendChild(title); copy.appendChild(info);
        if (desc.textContent) { copy.appendChild(desc); }
        copy.appendChild(open); card.appendChild(poster); card.appendChild(copy); root.appendChild(card);
      }(metas[i]));
    }
    var more = node("button", "primary-button", "Cargar más");
    more.addEventListener("click", function () {
      var next = currentOffset;
      var extra = {};
      var k;
      for (k in currentExtra) { if (Object.prototype.hasOwnProperty.call(currentExtra, k)) { extra[k] = currentExtra[k]; } }
      extra.skip = next;
      status("Cargando más resultados…");
      w.NotflixStremio.getCatalog(current, extra, function (error, nextMetas) {
        if (error) { status(error.message); return; }
        if (!nextMetas.length) { more.disabled = true; more.textContent = "No hay más resultados"; status("Fin del catálogo."); return; }
        lastMetas = lastMetas.concat(nextMetas);
        currentOffset += nextMetas.length;
        renderMetas(lastMetas, 0);
      });
    });
    root.appendChild(more);
    status(metas.length + " resultado(s) · " + current.addon.name + ".");
    w.NotflixRemote.refresh();
  }
  function resolveImdb(meta, done) {
    var direct = meta.imdb_id || (/^tt\d+$/.test(meta.id || "") ? meta.id : "");
    if (direct) { done(null, direct); return; }
    var match = /^tmdb:(\d+)$/.exec(meta.id || "");
    var key = "";
    try { key = w.localStorage.getItem("notflix.webos.tmdb.apiKey") || ""; } catch (ignore) {}
    if (!match || !key) { done(new Error("No hay IMDb ID y no se ha configurado una API key TMDB para resolverlo.")); return; }
    var kind = current.catalog.type === "series" ? "tv" : "movie";
    var xhr = new XMLHttpRequest();
    xhr.open("GET", "https://api.themoviedb.org/3/" + kind + "/" + match[1] + "/external_ids?api_key=" + encodeURIComponent(key), true);
    xhr.timeout = 12000;
    xhr.onreadystatechange = function () {
      if (xhr.readyState !== 4) { return; }
      if (xhr.status >= 200 && xhr.status < 300) {
        try { var data = JSON.parse(xhr.responseText); if (data.imdb_id) { done(null, data.imdb_id); } else { done(new Error("TMDB no devuelve un IMDb ID para este título.")); } }
        catch (e) { done(new Error("No se pudo interpretar la respuesta de TMDB.")); }
      } else { done(new Error(xhr.status ? "TMDB respondió HTTP " + xhr.status + "." : "No se pudo conectar con TMDB (red/CORS/TLS).")); }
    };
    xhr.onerror = function () { done(new Error("Error de red o CORS al resolver el IMDb ID en TMDB.")); };
    xhr.ontimeout = function () { done(new Error("TMDB ha tardado demasiado en resolver el identificador.")); };
    xhr.send(null);
  }
  function showMeta(meta) {
    var root = byId("stremio-catalog-results"), card = node("div", "catalog-detail");
    root.innerHTML = "";
    card.appendChild(node("h2", "", meta.name || "Sin título"));
    card.appendChild(node("p", "catalog-meta", (current.catalog.type === "series" ? "Serie" : "Película") +
      (meta.releaseInfo ? " · " + meta.releaseInfo : "") + (meta.imdbRating ? " · IMDb " + meta.imdbRating : "")));
    if (meta.poster) { var poster = node("img", "detail-poster"); poster.src = meta.poster; poster.alt = ""; card.appendChild(poster); }
    card.appendChild(node("p", "catalog-overview", meta.description || meta.plot || "Sin sinopsis disponible."));
    if (meta.genres && meta.genres.length) { card.appendChild(node("p", "catalog-meta", "Géneros: " + meta.genres.join(", "))); }
    var sourceBox = node("div", "catalog-stream-results");
    var back = node("button", "catalog-select", "Volver al catálogo");
    back.addEventListener("click", function () { renderMetas(lastMetas, currentExtra.skip || 0); });
    var sources = node("button", "catalog-select", "Buscar fuentes en Torrentio y otros complementos");
    sources.addEventListener("click", function () {
      sources.disabled = true;
      sourceBox.textContent = "Resolviendo identificador IMDb…";
      resolveImdb(meta, function (idError, imdb) {
        if (idError) { sourceBox.textContent = idError.message; sources.disabled = false; return; }
        sourceBox.textContent = "Consultando complementos para " + imdb + "…";
        var type = current.catalog.type === "series" ? "tv" : "movie";
        w.NotflixStremio.getStreams(type, imdb, 1, 1, function (error, streams, warnings) {
        sourceBox.innerHTML = "";
        if (error) { sourceBox.textContent = error.message; }
        else if (!streams.length) { sourceBox.textContent = "Los complementos no han devuelto fuentes."; }
        else {
          sourceBox.appendChild(node("p", "catalog-meta", streams.length + " fuente(s) recibidas."));
          streams.forEach(function (stream) {
            var row = node("div", "catalog-stream");
            row.appendChild(node("p", "catalog-meta", (stream.name || stream._addonName || "Fuente") + (stream.title ? " · " + stream.title : "")));
            var details = [stream.quality, stream.infoHash ? "Torrent BitTorrent" : "", stream.behaviorHints && stream.behaviorHints.notWebReady ? "No preparado para web" : ""].filter(Boolean).join(" · ");
            if (details) { row.appendChild(node("p", "catalog-overview", details)); }
            if (stream.url && (stream.url.indexOf("http://") === 0 || stream.url.indexOf("https://") === 0)) {
              var play = node("button", "catalog-select", "Reproducir");
              play.addEventListener("click", function () { w.NotflixPlayer.play(stream.url); });
              row.appendChild(play);
            } else if (stream.infoHash || stream.info_hash || stream.infohash || (stream.url && /^magnet:/i.test(stream.url))) {
              var torrentPlay = node("button", "catalog-select", "Reproducir torrent");
              torrentPlay.addEventListener("click", function () { w.NotflixPlayer.playTorrent(stream); });
              row.appendChild(torrentPlay);
            } else {
              row.appendChild(node("p", "catalog-overview", "Sin URL HTTP directa: no reproducible en el reproductor webOS actual."));
            }
            sourceBox.appendChild(row);
          });
          if (warnings && warnings.length) { sourceBox.appendChild(node("p", "catalog-overview", "Avisos: " + warnings.join(" | "))); }
        }
        sources.disabled = false;
        w.NotflixRemote.refresh();
        });
      });
    });
    card.appendChild(sources); card.appendChild(sourceBox); card.appendChild(back); root.appendChild(card);
    status("Ficha del catálogo.");
    w.NotflixRemote.refresh();
  }
  function init() {
    renderCatalogList();
    var search = byId("stremio-catalog-search"), genre = byId("stremio-catalog-genre");
    byId("stremio-catalog-filter").addEventListener("click", function () {
      if (!current) { status("Selecciona primero un catálogo."); return; }
      var extra = {}, q = clean(search.value), g = genre.value;
      if (q) { extra.search = q; }
      if (g) { extra.genre = g; }
      openCatalog(current, extra, 0);
    });
    byId("stremio-catalog-refresh").addEventListener("click", renderCatalogList);
  }
  w.NotflixStremioCatalogs = { init: init, refresh: renderCatalogList };
}(window, document));

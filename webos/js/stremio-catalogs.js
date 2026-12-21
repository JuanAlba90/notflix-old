(function (w, d) {
  "use strict";
  var current = null, currentExtra = {}, lastMetas = [], selectedType = "movie";
  function byId(id) { return d.getElementById(id); }
  function clean(v) { return String(v || "").replace(/^\s+|\s+$/g, ""); }
  function node(tag, cls, value) {
    var el = d.createElement(tag);
    if (cls) el.className = cls;
    if (typeof value !== "undefined") el.textContent = value;
    return el;
  }
  function status(value) { byId("stremio-catalog-status").textContent = value; }
  function mediaLabel(type) { return type === "series" ? "Series" : "Películas"; }
  function posterButton(meta, entry) {
    var button = node("button", "catalog-poster");
    var img = node("img");
    button.type = "button";
    button.setAttribute("aria-label", meta.name || "Abrir título");
    button.setAttribute("title", meta.name || "");
    if (meta.poster) { img.src = meta.poster; img.alt = ""; }
    else { img.className = "poster-missing"; img.alt = "Sin cartel"; }
    button.appendChild(img);
    button.addEventListener("click", function () {
      current = entry;
      currentExtra = {};
      lastMetas = [meta];
      showMeta(meta);
    });
    return button;
  }
  function renderCatalogList() {
    var root = byId("stremio-catalog-list"), all = w.NotflixStremio.getCatalogs();
    var tabs = node("div", "catalog-type-tabs"), movies = node("button", selectedType === "movie" ? "type-button selected" : "type-button", "Películas");
    var series = node("button", selectedType === "series" ? "type-button selected" : "type-button", "Series");
    var entries = [], i, entry;
    root.innerHTML = "";
    root.style.display = "block";
    byId("stremio-catalog-results").innerHTML = "";
    movies.addEventListener("click", function () { if (selectedType !== "movie") { selectedType = "movie"; renderCatalogList(); } });
    series.addEventListener("click", function () { if (selectedType !== "series") { selectedType = "series"; renderCatalogList(); } });
    tabs.appendChild(movies); tabs.appendChild(series); root.appendChild(tabs);
    for (i = 0; i < all.length; i += 1) {
      entry = all[i];
      if (entry.catalog && entry.catalog.type === selectedType) entries.push(entry);
    }
    if (!entries.length) {
      root.appendChild(node("p", "muted", "No hay catálogos de " + mediaLabel(selectedType).toLowerCase() + ". Instala un complemento de catálogo compatible desde Ajustes."));
      status("No hay catálogos disponibles.");
      w.NotflixRemote.refresh();
      return;
    }
    status("Cargando catálogos de " + mediaLabel(selectedType).toLowerCase() + "…");
    entries.slice(0, 10).forEach(function (catalogEntry) {
      var shelf = node("section", "catalog-shelf");
      var heading = node("h2", "catalog-shelf-title", catalogEntry.catalog.name || "Catálogo");
      var rail = node("div", "catalog-rail");
      shelf.appendChild(heading);
      shelf.appendChild(rail);
      root.appendChild(shelf);
      w.NotflixStremio.getCatalog(catalogEntry, {}, function (error, metas) {
        var count = 0;
        if (error) {
          rail.appendChild(node("p", "muted", "No se pudo cargar este catálogo: " + error.message));
          return;
        }
        metas = metas || [];
        for (var j = 0; j < metas.length && count < 24; j += 1) {
          if (!metas[j] || !metas[j].poster) continue;
          rail.appendChild(posterButton(metas[j], catalogEntry));
          count += 1;
        }
        if (!count) rail.appendChild(node("p", "muted", "Este catálogo no tiene carátulas disponibles."));
        if (w.NotflixRemote) w.NotflixRemote.refresh();
      });
    });
    status(entries.length + " catálogos disponibles · mostrando los primeros " + Math.min(entries.length, 10) + ".");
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
      if (xhr.readyState !== 4) return;
      if (xhr.status >= 200 && xhr.status < 300) {
        try { var data = JSON.parse(xhr.responseText); if (data.imdb_id) done(null, data.imdb_id); else done(new Error("TMDB no devuelve un IMDb ID para este título.")); }
        catch (e) { done(new Error("No se pudo interpretar la respuesta de TMDB.")); }
      } else done(new Error(xhr.status ? "TMDB respondió HTTP " + xhr.status + "." : "No se pudo conectar con TMDB (red/CORS/TLS)."));
    };
    xhr.onerror = function () { done(new Error("Error de red o CORS al resolver el IMDb ID en TMDB.")); };
    xhr.ontimeout = function () { done(new Error("TMDB ha tardado demasiado en resolver el identificador.")); };
    xhr.send(null);
  }
  function isTorrent(stream) {
    return !!(stream.infoHash || stream.info_hash || stream.infohash || (stream.url && /^magnet:/i.test(stream.url)));
  }
  function showMeta(meta) {
    var root = byId("stremio-catalog-results"), card = node("div", "catalog-detail");
    byId("stremio-catalog-list").style.display = "none";
    root.innerHTML = "";
    card.appendChild(node("h2", "", meta.name || "Sin título"));
    card.appendChild(node("p", "catalog-meta", (current.catalog.type === "series" ? "Serie" : "Película") +
      (meta.releaseInfo ? " · " + meta.releaseInfo : "") + (meta.imdbRating ? " · IMDb " + meta.imdbRating : "")));
    if (meta.poster) { var poster = node("img", "detail-poster"); poster.src = meta.poster; poster.alt = ""; card.appendChild(poster); }
    card.appendChild(node("p", "catalog-overview", meta.description || meta.plot || "Sin sinopsis disponible."));
    if (meta.genres && meta.genres.length) card.appendChild(node("p", "catalog-meta", "Géneros: " + meta.genres.join(", ")));
    var sourceBox = node("div", "catalog-stream-results");
    var back = node("button", "catalog-select", "Volver al catálogo");
    back.addEventListener("click", renderCatalogList);
    var sources = node("button", "primary-button", "Buscar fuentes");
    sources.addEventListener("click", function () {
      sources.disabled = true;
      sourceBox.textContent = "Resolviendo identificador IMDb…";
      resolveImdb(meta, function (idError, imdb) {
        if (idError) { sourceBox.textContent = idError.message; sources.disabled = false; return; }
        sourceBox.textContent = "Consultando complementos para " + imdb + "…";
        var type = current.catalog.type === "series" ? "tv" : "movie";
        w.NotflixStremio.getStreams(type, imdb, 1, 1, function (error, streams, warnings) {
          sourceBox.innerHTML = "";
          if (error) sourceBox.textContent = error.message;
          else if (!streams.length) sourceBox.textContent = "Los complementos no han devuelto fuentes.";
          else {
            sourceBox.appendChild(node("p", "catalog-meta", streams.length + " fuente(s) recibidas."));
            streams.forEach(function (stream) {
              var row = node("div", "catalog-stream");
              row.appendChild(node("p", "catalog-meta", (stream.name || stream._addonName || "Fuente") + (stream.title ? " · " + stream.title : "")));
              var details = [stream.quality, stream.behaviorHints && stream.behaviorHints.notWebReady ? "No preparado para web" : "", isTorrent(stream) ? "BitTorrent" : "HTTP"].filter(Boolean).join(" · ");
              if (details) row.appendChild(node("p", "catalog-overview", details));
              if (stream.url && /^https?:\/\//i.test(stream.url)) {
                var play = node("button", "catalog-select", "Reproducir");
                play.addEventListener("click", function () { w.NotflixPlayer.play(stream.url); });
                row.appendChild(play);
              } else if (isTorrent(stream)) {
                var torrentPlay = node("button", "catalog-select", "Reproducir torrent");
                torrentPlay.addEventListener("click", function () { w.NotflixPlayer.playTorrent(stream); });
                row.appendChild(torrentPlay);
              } else row.appendChild(node("p", "catalog-overview", "Esta fuente no contiene una URL reproducible."));
              sourceBox.appendChild(row);
            });
            if (warnings && warnings.length) sourceBox.appendChild(node("p", "catalog-overview", "Avisos: " + warnings.join(" | ")));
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
    byId("stremio-catalog-refresh").addEventListener("click", renderCatalogList);
  }
  w.NotflixStremioCatalogs = { init: init, refresh: renderCatalogList };
}(window, document));

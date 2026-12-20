(function (w, d) {
  "use strict";
  var KEY = "notflix.webos.stremioAddons.v1";
  var MAX_RESULTS = 30;
  function trim(v) { return String(v || "").replace(/^\s+|\s+$/g, ""); }
  function validHttp(v) { return /^https?:\/\//i.test(v); }
  function read() {
    try { var a = JSON.parse(w.localStorage.getItem(KEY) || "[]"); return Object.prototype.toString.call(a) === "[object Array]" ? a : []; }
    catch (e) { return []; }
  }
  function save(a) {
    try { w.localStorage.setItem(KEY, JSON.stringify(a)); return true; }
    catch (e) { return false; }
  }
  function request(url, done) {
    var xhr = new XMLHttpRequest(), ended = false;
    function finish(err, value) { if (ended) { return; } ended = true; done(err, value); }
    function hostOf(value) {
      var text = String(value || ""), start = text.indexOf("://"), end;
      if (start < 0) { return text; }
      start += 3;
      end = text.indexOf("/", start);
      if (end < 0) { end = text.length; }
      return text.substring(start, end);
    }
    function statusZero() {
      return new Error("webOS no recibió una respuesta HTTP de " + hostOf(url) +
        ". El estado 0 no permite distinguir entre bloqueo CORS, fallo TLS/certificado, DNS o conexión. " +
        "No es un HTTP 0 enviado por Torrentio. Prueba la misma URL en el navegador del televisor; " +
        "si abre allí pero falla en Notflix, es probable un bloqueo CORS. Si tampoco abre, revisa TLS/DNS o el certificado.");
    }
    try {
      xhr.open("GET", url, true);
      xhr.timeout = 20000;
      xhr.onreadystatechange = function () {
        if (xhr.readyState !== 4) { return; }
        if (xhr.status >= 200 && xhr.status < 300) {
          try { finish(null, JSON.parse(xhr.responseText)); }
          catch (e) { finish(new Error("La respuesta de " + hostOf(url) + " no es JSON válido.")); }
        } else if (xhr.status === 0) { finish(statusZero()); }
        else { finish(new Error("HTTP " + xhr.status + " al consultar " + hostOf(url) + ".")); }
      };
      xhr.onerror = function () { finish(statusZero()); };
      xhr.ontimeout = function () { finish(new Error("La petición a " + hostOf(url) + " superó 20 segundos.")); };
      xhr.onabort = function () { finish(new Error("La petición a " + hostOf(url) + " fue cancelada.")); };
      xhr.send(null);
    } catch (e) { finish(e); }
  }
  function normalizeUrl(raw) {
    var url = trim(raw);
    if (!url) { throw new Error("Introduce la URL del manifiesto."); }
    if (!/^https?:\/\//i.test(url)) { url = "https://" + url; }
    if (!/\/manifest\.json(?:\?|$)/i.test(url)) { url = url.replace(/\/$/, "") + "/manifest.json"; }
    return url;
  }
  function resourceEntry(addon, wanted) {
    var resources = addon.resources || [], i, r;
    for (i = 0; i < resources.length; i += 1) {
      r = resources[i];
      if ((typeof r === "string" ? r : r && r.name) === wanted) { return r; }
    }
    return null;
  }
  function supports(addon, wanted, type, id) {
    var resource = resourceEntry(addon, wanted);
    var types, prefixes, i, matched;
    if (!resource) { return false; }
    types = (typeof resource === "object" && resource.types) ? resource.types : addon.types;
    prefixes = (typeof resource === "object" && resource.idPrefixes) ? resource.idPrefixes : addon.idPrefixes;
    if (types && types.length && type && types.indexOf(type) < 0) { return false; }
    if (prefixes && prefixes.length && id) {
      matched = false;
      for (i = 0; i < prefixes.length; i += 1) {
        if (String(id).indexOf(prefixes[i]) === 0) { matched = true; break; }
      }
      if (!matched) { return false; }
    }
    return true;
  }
  function manifestSupportsMedia(manifest) {
    var types = manifest.types || [], resources = manifest.resources || [], i, r, rt;
    if (types.indexOf("movie") >= 0 || types.indexOf("series") >= 0) { return true; }
    for (i = 0; i < resources.length; i += 1) {
      r = resources[i];
      rt = r && typeof r === "object" ? r.types : null;
      if (rt && (rt.indexOf("movie") >= 0 || rt.indexOf("series") >= 0)) { return true; }
    }
    return false;
  }
  function render() {
    var node = d.getElementById("stremio-addon-list"), items = read(), i;
    if (!node) { return; }
    node.innerHTML = "";
    if (!items.length) { node.textContent = "No hay complementos Stremio instalados."; return; }
    for (i = 0; i < items.length; i += 1) {
      (function (item, index) {
        var row = d.createElement("li"), name = d.createElement("span"), meta = d.createElement("p"), remove = d.createElement("button");
        name.className = "repo-name"; name.textContent = item.name || item.url;
        meta.className = "repo-meta"; meta.textContent = "v" + (item.version || "?") + " · " + item.url;
        remove.className = "repo-remove"; remove.textContent = "Eliminar";
        remove.addEventListener("click", function () { var list = read(); list.splice(index, 1); save(list); render(); w.NotflixRemote.refresh(); });
        row.appendChild(name); row.appendChild(meta); row.appendChild(remove); node.appendChild(row);
      }(items[i], i));
    }
    w.NotflixRemote.refresh();
  }
  function add(rawOverride) {
    var input = d.getElementById("stremio-addon-url"), status = d.getElementById("stremio-addon-status"), url;
    try { url = normalizeUrl(typeof rawOverride === "string" ? rawOverride : input.value); } catch (e) { status.textContent = e.message; return; }
    var list = read(), i;
    for (i = 0; i < list.length; i += 1) { if (list[i].url === url) { status.textContent = "Ese complemento ya está instalado."; return; } }
    status.textContent = "Descargando manifiesto Stremio…";
    request(url, function (error, manifest) {
      if (error) { status.textContent = "No se pudo instalar: " + error.message; return; }
      if (!manifest || !manifest.id || !manifest.name || !manifest.version || (!resourceEntry({ resources: manifest.resources || [] }, "stream") && !resourceEntry({ resources: manifest.resources || [] }, "catalog"))) {
        status.textContent = "Manifiesto no compatible: se requiere id, name, version y recurso catalog o stream.";
        return;
      }
      var types = manifest.types || [];
      if (!manifestSupportsMedia(manifest)) {
        status.textContent = "El complemento no declara soporte para películas ni series.";
        return;
      }
      list.push({ url: url, id: manifest.id, name: manifest.name, version: manifest.version, types: types, idPrefixes: manifest.idPrefixes || [], resources: manifest.resources || [], catalogs: manifest.catalogs || [] });
      if (!save(list)) { status.textContent = "No hay espacio suficiente en el almacenamiento del televisor."; return; }
      if (typeof rawOverride !== "string") { input.value = ""; }
      render();
      status.textContent = "Instalado: " + manifest.name + ".";
    });
  }
  function encodePath(value) {
    return encodeURIComponent(String(value)).replace(/[!'()*]/g, function (c) { return "%" + c.charCodeAt(0).toString(16).toUpperCase(); });
  }
  function streamUrl(addon, type, id) {
    var base = addon.url.substring(0, addon.url.indexOf("/manifest.json"));
    var query = addon.url.indexOf("?") >= 0 ? addon.url.substring(addon.url.indexOf("?")) : "";
    return base + "/stream/" + type + "/" + encodePath(id) + ".json" + query;
  }
  function getStreams(type, imdbId, season, episode, done) {
    var addons = read(), eligible = [], i, pending, results = [], errors = [];
    var resourceType = type === "tv" ? "series" : "movie";
    for (i = 0; i < addons.length; i += 1) {
      if (supports(addons[i], "stream", resourceType, imdbId)) { eligible.push(addons[i]); }
    }
    if (!eligible.length) { done(new Error("No hay complementos instalados compatibles con " + resourceType + ".")); return; }
    pending = eligible.length;
    eligible.forEach(function (addon) {
      var mediaId = resourceType === "series" ? imdbId + ":" + (season || 1) + ":" + (episode || 1) : imdbId;
      request(streamUrl(addon, resourceType, mediaId), function (error, payload) {
        if (error) { errors.push(addon.name + ": " + error.message); }
        else {
          var streams = payload && payload.streams;
          if (Object.prototype.toString.call(streams) === "[object Array]") {
            streams.slice(0, MAX_RESULTS).forEach(function (stream) {
              stream._addonName = addon.name;
              results.push(stream);
            });
          }
        }
        pending -= 1;
        if (!pending) {
          if (!results.length && errors.length) { done(new Error(errors.join(" | "))); }
          else { done(null, results, errors); }
        }
      });
    });
  }
  function init() {
    var button = d.getElementById("stremio-addon-add");
    if (button) { button.addEventListener("click", function () { add(); }); }
    var torrentio = d.getElementById("stremio-torrentio-install");
    if (torrentio) { torrentio.addEventListener("click", function () { add("https://torrentio.strem.fun/providers=yts,eztv,rarbg,1337x,thepiratebay,kickasstorrents,torrentgalaxy,magnetdl,horriblesubs,nyaasi,tokyotosho,anidex,nekobt,mejortorrent,wolfmax4k|language=spanish|qualityfilter=threed,scr,cam,unknown|limit=10/manifest.json"); }); }
    var nuvio = d.getElementById("stremio-nuvio-install");
    if (nuvio) { nuvio.addEventListener("click", function () { add("https://catalog.nuvio.tv/%7B%22language%22%3A%22es-ES%22%2C%22region%22%3A%22ES%22%7D/manifest.json"); }); }
    render();
  }
  function getCatalogs() {
    var addons = read(), out = [], i, j;
    for (i = 0; i < addons.length; i += 1) {
      for (j = 0; j < (addons[i].catalogs || []).length; j += 1) {
        out.push({ addon: addons[i], catalog: addons[i].catalogs[j] });
      }
    }
    return out;
  }
  function catalogUrl(addon, catalog, extra) {
    var marker = addon.url.toLowerCase().indexOf("/manifest.json");
    var base = marker >= 0 ? addon.url.substring(0, marker) : addon.url.replace(/\/$/, "");
    var url = base + "/catalog/" + encodePath(catalog.type) + "/" + encodePath(catalog.id) + ".json";
    var pairs = [], key;
    extra = extra || {};
    for (key in extra) {
      if (Object.prototype.hasOwnProperty.call(extra, key) && extra[key] !== "" && extra[key] !== null && typeof extra[key] !== "undefined") {
        pairs.push(encodeURIComponent(key) + "=" + encodeURIComponent(String(extra[key])));
      }
    }
    return url + (pairs.length ? "?" + pairs.join("&") : "");
  }
  function getCatalog(entry, extra, done) {
    request(catalogUrl(entry.addon, entry.catalog, extra), function (error, payload) {
      if (error) { done(error); return; }
      var metas = payload && payload.metas;
      if (Object.prototype.toString.call(metas) !== "[object Array]") {
        done(new Error("El catálogo no devolvió una lista 'metas' válida."));
        return;
      }
      done(null, metas);
    });
  }
  w.NotflixStremio = { init: init, render: render, getStreams: getStreams, getCatalogs: getCatalogs, getCatalog: getCatalog };
}(window, document));

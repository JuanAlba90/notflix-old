(function (w) {
  "use strict";
  var SERVICE = "com.juanalba.notflixwebos.torrent.service";
  var BRIDGE = "http://127.0.0.1:11472/";
  function clean(value) { return String(value || "").replace(/^\s+|\s+$/g, ""); }
  function base32ToHex(value) {
    var alphabet = "ABCDEFGHIJKLMNOPQRSTUVWXYZ234567";
    var buffer = 0, bits = 0, bytes = [], i, n, out = "";
    value = String(value || "").toUpperCase().replace(/=+$/g, "");
    for (i = 0; i < value.length; i += 1) {
      n = alphabet.indexOf(value.charAt(i));
      if (n < 0) return "";
      buffer = (buffer << 5) | n;
      bits += 5;
      if (bits >= 8) {
        bits -= 8;
        bytes.push((buffer >> bits) & 255);
        buffer &= (1 << bits) - 1;
      }
    }
    if (bytes.length !== 20) return "";
    for (i = 0; i < bytes.length; i += 1) {
      out += ("0" + bytes[i].toString(16)).slice(-2);
    }
    return out;
  }
  function normalizeHash(value) {
    var hash = clean(value);
    if (/^[0-9a-f]{40}$/i.test(hash)) return hash.toLowerCase();
    if (/^[a-z2-7]{32}$/i.test(hash)) return base32ToHex(hash);
    return "";
  }
  function hashFromStream(stream) {
    var hash = normalizeHash(stream.infoHash || stream.info_hash || stream.infohash);
    var magnet = String(stream.url || "");
    var match;
    if (hash) return hash;
    match = /xt=urn:btih:([a-z0-9]{32,40})/i.exec(magnet);
    return match ? normalizeHash(match[1]) : "";
  }
  function trackersFromStream(stream) {
    var list = stream.sources || stream.trackers || [];
    var magnet = String(stream.url || "");
    var found = magnet.match(/[?&]tr=([^&]+)/g) || [];
    var result = [];
    var i, item, value;
    if (typeof list === "string") list = [list];
    for (i = 0; i < list.length; i += 1) {
      item = String(list[i] || "").replace(/^tracker:/i, "");
      if (/^(udp|http):\/\//i.test(item) && result.indexOf(item) < 0) result.push(item);
    }
    for (i = 0; i < found.length; i += 1) {
      value = found[i].substring(4);
      try { value = decodeURIComponent(value); } catch (ignore) {}
      value = String(value).replace(/^tracker:/i, "");
      if (/^(udp|http):\/\//i.test(value) && result.indexOf(value) < 0) result.push(value);
    }
    return result;
  }
  function callService(method, payload, callback) {
    var maxAttempts = method === "start" ? 3 : 1;
    var attemptTimeout = method === "test" ? 45000 : (method === "start" ? 10000 : 10000);
    var attempts = 0;
    var finished = false;
    function finish(error, result) {
      if (finished) return;
      finished = true;
      if (error) callback(error);
      else callback(null, result);
    }
    function invoke() {
      var bridge, attempt, timer;
      if (finished) return;
      attempts += 1;
      attempt = attempts;
      try {
        bridge = new w.PalmServiceBridge();
      } catch (error) {
        if (attempts < maxAttempts) return setTimeout(invoke, 1500);
        return finish(new Error("No se pudo crear PalmServiceBridge: " + error.message));
      }
      timer = setTimeout(function () {
        try { if (bridge.cancel) bridge.cancel(); } catch (ignore) {}
        if (attempts < maxAttempts) {
          setTimeout(invoke, 1500);
        } else {
          finish(new Error("El servicio torrent de Notflix no responde."));
        }
      }, attemptTimeout);
      bridge.onservicecallback = function (raw) {
        var result;
        if (finished || attempt !== attempts) return;
        clearTimeout(timer);
        try { result = typeof raw === "string" ? JSON.parse(raw) : raw; }
        catch (error) { return finish(new Error("Respuesta no válida del servicio torrent.")); }
        if (!result || result.returnValue === false) {
          return finish(new Error(result && (result.error || result.errorText) || "El servicio torrent no pudo iniciarse."));
        }
        finish(null, result);
        try { if (bridge.cancel) bridge.cancel(); } catch (ignore) {}
      };
      try {
        bridge.call("luna://" + SERVICE + "/" + method, JSON.stringify(payload || {}));
      } catch (error) {
        clearTimeout(timer);
        try { if (bridge.cancel) bridge.cancel(); } catch (ignore) {}
        if (attempts < maxAttempts) setTimeout(invoke, 1500);
        else finish(new Error("No se pudo llamar al servicio torrent: " + error.message));
      }
    }
    if (typeof w.PalmServiceBridge !== "function") {
      callback(new Error("webOS no ha expuesto PalmServiceBridge; no se puede iniciar el motor torrent."));
      return;
    }
    invoke();
  }
  function prepareStream(prepareUrl, callback) {
    var xhr = new XMLHttpRequest();
    var finished = false;
    function finish(error, result) {
      if (finished) return;
      finished = true;
      if (error) callback(error);
      else callback(null, result);
    }
    xhr.open("GET", prepareUrl, true);
    xhr.timeout = 150000;
    xhr.onreadystatechange = function () {
      if (xhr.readyState !== 4) return;
      var data = null;
      try { data = JSON.parse(xhr.responseText || "{}"); } catch (ignore) {}
      if (xhr.status >= 200 && xhr.status < 300 && data && data.url) {
        finish(null, data);
      } else {
        finish(new Error(data && data.error ? data.error : "No se pudo preparar el torrent (HTTP " + xhr.status + ")."));
      }
    };
    xhr.onerror = function () { finish(new Error("No se pudo conectar con el motor torrent local.")); };
    xhr.ontimeout = function () { finish(new Error("El torrent tardó demasiado en preparar el vídeo.")); };
    try { xhr.send(null); } catch (error) { finish(new Error(error.message)); }
  }
  function open(stream, callback, progress) {
    var hash = hashFromStream(stream || {});
    var index = parseInt(stream && (stream.fileIdx != null ? stream.fileIdx : stream.file_idx), 10);
    var trackers, query, localUrl, prepareUrl;
    function report(message) { if (typeof progress === "function") progress(message); }
    if (!hash) {
      callback(new Error("El complemento no ha proporcionado un infoHash válido."));
      return;
    }
    if (!(index >= 0)) index = 0;
    trackers = trackersFromStream(stream || {});
    query = trackers.map(function (tracker) { return "tr=" + encodeURIComponent(tracker); }).join("&");
    localUrl = BRIDGE + hash + "/" + index + (query ? "?" + query : "");
    prepareUrl = BRIDGE + "prepare/" + hash + "/" + index + (query ? "?" + query : "");
    report("Iniciando el servicio local del motor…");
    callService("start", {}, function (error) {
      if (error) return callback(error);
      report("Servicio activo. Obteniendo metadatos y preparando el archivo torrent…");
      prepareStream(prepareUrl, function (prepareError) {
        if (prepareError) return callback(prepareError);
        report("Archivo preparado. Abriendo el reproductor…");
        callback(null, localUrl);
      });
    });
  }
  function getStats(callback) {
    var xhr = new XMLHttpRequest();
    xhr.open("GET", BRIDGE + "stats.json", true);
    xhr.timeout = 4000;
    xhr.onreadystatechange = function () {
      if (xhr.readyState !== 4) return;
      if (xhr.status >= 200 && xhr.status < 300) {
        try { callback(null, JSON.parse(xhr.responseText || "{}")); }
        catch (error) { callback(error); }
      } else callback(new Error("HTTP " + xhr.status));
    };
    xhr.onerror = function () { callback(new Error("No se pudo consultar el estado del motor torrent.")); };
    xhr.ontimeout = function () { callback(new Error("Tiempo agotado al consultar el motor torrent.")); };
    try { xhr.send(null); } catch (error) { callback(error); }
  }
  function stop() {
    callService("stop", {}, function () {});
  }
  function check(callback) {
    callService("start", {}, function (startError) {
      if (startError) return callback(startError);
      callService("test", {}, function (error, result) {
        if (error) return callback(error);
        callback(null, result);
      });
    });
  }
  var checkButton = document.getElementById("torrent-check");
  if (checkButton) {
    checkButton.addEventListener("click", function () {
      var label = document.getElementById("torrent-status");
      label.textContent = "Comprobando servicio y ejecutable…";
      check(function (error, result) {
        label.textContent = error ? error.message : "Motor Nuvio iniciado correctamente en el televisor (" + (result.engineVersion || "versión desconocida") + ").";
      });
    });
  }
  w.NotflixTorrent = { open: open, stop: stop, check: check, getStats: getStats };
}(window));

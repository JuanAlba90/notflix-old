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
    if (typeof w.PalmServiceBridge !== "function") {
      callback(new Error("webOS no ha expuesto PalmServiceBridge; no se puede iniciar el motor torrent."));
      return;
    }
    var bridge = new w.PalmServiceBridge();
    var finished = false;
    var timer = setTimeout(function () { finish(new Error("El servicio torrent de Notflix no responde.")); }, 15000);
    function finish(error, result) {
      if (finished) return;
      finished = true;
      clearTimeout(timer);
      if (error) callback(error);
      else callback(null, result);
      try { if (bridge.cancel) bridge.cancel(); } catch (ignore) {}
    }
    bridge.onservicecallback = function (raw) {
      var result;
      try { result = typeof raw === "string" ? JSON.parse(raw) : raw; }
      catch (error) { return finish(new Error("Respuesta no válida del servicio torrent.")); }
      if (!result || result.returnValue === false) {
        return finish(new Error(result && (result.error || result.errorText) || "El servicio torrent no pudo iniciarse."));
      }
      finish(null, result);
    };
    try {
      bridge.call("luna://" + SERVICE + "/" + method, JSON.stringify(payload || {}));
    } catch (error) {
      finish(new Error("No se pudo llamar al servicio torrent: " + error.message));
    }
  }
  function open(stream, callback) {
    var hash = hashFromStream(stream || {});
    var index = parseInt(stream && (stream.fileIdx != null ? stream.fileIdx : stream.file_idx), 10);
    var trackers, query, localUrl;
    if (!hash) {
      callback(new Error("El complemento no ha proporcionado un infoHash válido."));
      return;
    }
    if (!(index >= 0)) index = 0;
    trackers = trackersFromStream(stream || {});
    query = trackers.map(function (tracker) { return "tr=" + encodeURIComponent(tracker); }).join("&");
    localUrl = BRIDGE + hash + "/" + index + (query ? "?" + query : "");
    callService("start", {}, function (error) {
      if (error) return callback(error);
      callback(null, localUrl);
    });
  }
  function stop() {
    callService("stop", {}, function () {});
  }
  function check(callback) {
    callService("start", {}, function (startError) {
      if (startError) return callback(startError);
      callService("status", {}, function (error, result) {
        if (error) return callback(error);
        if (!result.ready || !result.engineBinary) return callback(new Error("Servicio activo, pero no se encuentra el ejecutable ARMv7 del motor."));
        callback(null, result);
      });
    });
  }
  var checkButton = document.getElementById("torrent-check");
  if (checkButton) {
    checkButton.addEventListener("click", function () {
      var label = document.getElementById("torrent-status");
      label.textContent = "Comprobando servicio y ejecutable…";
      check(function (error) {
        label.textContent = error ? error.message : "Servicio webOS activo. Ejecutable ARMv7 presente. El motor se inicia al reproducir una fuente torrent.";
      });
    });
  }
  w.NotflixTorrent = { open: open, stop: stop, check: check };
}(window));

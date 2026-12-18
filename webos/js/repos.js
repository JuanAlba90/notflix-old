(function (window, document) {
  "use strict";
  var STORAGE_KEY = "notflix.webos.repositories";
  function readStored() {
    try {
      var value = window.localStorage.getItem(STORAGE_KEY);
      return value ? JSON.parse(value) : [];
    } catch (e) { return []; }
  }
  function save(items) {
    try { window.localStorage.setItem(STORAGE_KEY, JSON.stringify(items)); }
    catch (e) { setStatus("No se pudo guardar la lista en el almacenamiento local."); }
  }
  function setStatus(message) { document.getElementById("repo-status").textContent = message; }
  function validUrl(value) { return /^https?:\/\//i.test(value); }
  function getJson(url, done) {
    var completed = false;
    function finish(error, value) {
      if (completed) { return; }
      completed = true;
      done(error, value);
    }
    var xhr = new XMLHttpRequest();
    xhr.open("GET", url, true);
    xhr.timeout = 15000;
    xhr.onreadystatechange = function () {
      if (xhr.readyState !== 4) { return; }
      if (xhr.status >= 200 && xhr.status < 300) {
        try { finish(null, JSON.parse(xhr.responseText)); }
        catch (e) { finish(new Error("La respuesta no contiene JSON válido.")); }
      } else {
        finish(new Error("HTTP " + xhr.status + ". Comprueba la URL y los permisos CORS del servidor."));
      }
    };
    xhr.onerror = function () { finish(new Error("No se pudo acceder al repositorio. Puede ser un bloqueo CORS o un error de red.")); };
    xhr.ontimeout = function () { finish(new Error("Tiempo de espera agotado al consultar el repositorio.")); };
    try { xhr.send(null); } catch (e) { finish(e); }
  }
  function resolveUrl(base, relative) {
    if (/^https?:\/\//i.test(relative)) { return relative; }
    var anchor = document.createElement("a");
    anchor.href = base;
    var root = anchor.protocol + "//" + anchor.host + anchor.pathname.substring(0, anchor.pathname.lastIndexOf("/") + 1);
    if (relative.charAt(0) === "/") { return anchor.protocol + "//" + anchor.host + relative; }
    return root + relative;
  }
  function inspectRepo(url, done) {
    getJson(url, function (error, data) {
      if (error) { done(error); return; }
      if (data && data.name && data.version && Object.prototype.toString.call(data.scrapers) === "[object Array]") {
        done(null, { name: data.name, url: url, format: "Manifiesto Nuvio", version: data.version, scraperCount: data.scrapers.length });
        return;
      }
      if (data && data.name && Object.prototype.toString.call(data.pluginLists) === "[object Array]") {
        inspectPluginLists(url, data, done);
        return;
      }
      if (Object.prototype.toString.call(data) === "[object Array]") {
        done(null, { name: url.split("/").pop(), url: url, format: "Lista externa", version: "", scraperCount: data.length });
        return;
      }
      done(new Error("Formato no reconocido. Se esperaba un manifest Nuvio, un manifest externo con pluginLists o una lista JSON."));
    });
  }
  function inspectPluginLists(baseUrl, manifest, done) {
    var urls = manifest.pluginLists;
    var remaining = urls.length;
    var total = 0;
    var failures = [];
    var i;
    if (!remaining) { done(new Error("El manifest externo no contiene listas de complementos.")); return; }
    for (i = 0; i < urls.length; i += 1) {
      (function (listUrl) {
        getJson(resolveUrl(baseUrl, listUrl), function (error, entries) {
          if (error) { failures.push(listUrl + ": " + error.message); }
          else if (Object.prototype.toString.call(entries) === "[object Array]") { total += entries.length; }
          else { failures.push(listUrl + ": la respuesta no es una lista JSON."); }
          remaining -= 1;
          if (remaining === 0) {
            if (failures.length) { done(new Error("No se pudieron comprobar todas las listas: " + failures.join(" | "))); }
            else { done(null, { name: manifest.name, url: baseUrl, format: "Repositorio externo", version: "", scraperCount: total, description: manifest.description || "" }); }
          }
        });
      }(urls[i]));
    }
  }
  function render() {
    var list = document.getElementById("repo-list");
    var items = readStored();
    var i;
    list.innerHTML = "";
    if (!items.length) { setStatus("No se han añadido repositorios."); return; }
    setStatus(items.length + " repositorio(s) guardado(s). Los complementos aún no se ejecutan en webOS.");
    for (i = 0; i < items.length; i += 1) {
      (function (item, index) {
        var li = document.createElement("li");
        var name = document.createElement("span");
        var meta = document.createElement("span");
        var remove = document.createElement("button");
        name.className = "repo-name";
        name.textContent = item.name;
        meta.className = "repo-meta";
        meta.textContent = item.format + " · " + item.scraperCount + " complemento(s) · " + item.url;
        remove.className = "repo-remove";
        remove.textContent = "Eliminar";
        remove.addEventListener("click", function () {
          var current = readStored();
          current.splice(index, 1);
          save(current);
          render();
          window.NotflixRemote.refresh();
        });
        li.appendChild(name);
        li.appendChild(meta);
        li.appendChild(document.createElement("br"));
        li.appendChild(remove);
        list.appendChild(li);
      }(items[i], i));
    }
    window.NotflixRemote.refresh();
  }
  function add() {
    var input = document.getElementById("repo-url");
    var url = input.value.replace(/^\s+|\s+$/g, "");
    if (!validUrl(url)) { setStatus("Introduce una URL completa que empiece por http:// o https://."); return; }
    var current = readStored();
    var i;
    for (i = 0; i < current.length; i += 1) {
      if (current[i].url.toLowerCase() === url.toLowerCase()) { setStatus("Ese repositorio ya está guardado."); return; }
    }
    setStatus("Consultando manifest y comprobando su formato…");
    inspectRepo(url, function (error, repo) {
      if (error) { setStatus("No se pudo añadir: " + error.message); return; }
      var items = readStored();
      items.push(repo);
      save(items);
      input.value = "";
      render();
      setStatus("Repositorio añadido: " + repo.name + ". Solo se ha inspeccionado su manifiesto.");
    });
  }
  window.NotflixRepositories = {
    init: function () {
      document.getElementById("add-repo").addEventListener("click", add);
      document.getElementById("repo-url").addEventListener("keydown", function (event) {
        if ((event.keyCode || event.which) === 13) { add(); event.preventDefault(); }
      });
      render();
    }
  };
}(window, document));
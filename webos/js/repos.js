(function (window, document) {
  "use strict";
  var STORAGE_KEY = "notflix.webos.repositories.v2";
  var MAX_PLUGIN_CODE_CHARS = 350000;

  function readStored() {
    try {
      var value = window.localStorage.getItem(STORAGE_KEY);
      return value ? JSON.parse(value) : [];
    } catch (e) { return []; }
  }
  function save(items) {
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(items));
      return true;
    } catch (e) {
      setStatus("No se pudo guardar: el almacenamiento local del televisor puede estar lleno.");
      return false;
    }
  }
  function setStatus(message) { document.getElementById("repo-status").textContent = message; }
  function trim(value) { return String(value || "").replace(/^\s+|\s+$/g, ""); }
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
        finish(new Error("HTTP " + xhr.status + ". Comprueba la URL y los permisos CORS."));
      }
    };
    xhr.onerror = function () { finish(new Error("Error de red o bloqueo CORS del servidor.")); };
    xhr.ontimeout = function () { finish(new Error("Tiempo de espera agotado.")); };
    try { xhr.send(null); } catch (e) { finish(e); }
  }
  function getText(url, done) {
    var xhr = new XMLHttpRequest();
    xhr.open("GET", url, true);
    xhr.timeout = 20000;
    xhr.onreadystatechange = function () {
      if (xhr.readyState !== 4) { return; }
      if (xhr.status >= 200 && xhr.status < 300) {
        if (xhr.responseText.length > MAX_PLUGIN_CODE_CHARS) {
          done(new Error("El archivo supera el límite de tamaño de esta versión."));
        } else { done(null, xhr.responseText); }
      } else { done(new Error("HTTP " + xhr.status + " al descargar " + url)); }
    };
    xhr.onerror = function () { done(new Error("No se pudo descargar " + url + ". Puede ser CORS.")); };
    xhr.ontimeout = function () { done(new Error("Tiempo agotado al descargar " + url)); };
    try { xhr.send(null); } catch (e) { done(e); }
  }
  function resolveUrl(base, relative) {
    if (/^https?:\/\//i.test(relative)) { return relative; }
    var anchor = document.createElement("a");
    anchor.href = base;
    var root = anchor.protocol + "//" + anchor.host + anchor.pathname.substring(0, anchor.pathname.lastIndexOf("/") + 1);
    if (relative.charAt(0) === "/") { return anchor.protocol + "//" + anchor.host + relative; }
    return root + relative;
  }
  function supportsWebPlatform(info) {
    var supported = info.supportedPlatforms || [];
    var disabled = info.disabledPlatforms || [];
    var i;
    if (supported.length) {
      var found = false;
      for (i = 0; i < supported.length; i += 1) {
        if (String(supported[i]).toLowerCase() === "webos" || String(supported[i]).toLowerCase() === "web") { found = true; }
      }
      if (!found) { return false; }
    }
    for (i = 0; i < disabled.length; i += 1) {
      if (String(disabled[i]).toLowerCase() === "webos") { return false; }
    }
    return true;
  }
  function fetchScrapers(manifestUrl, manifest, done) {
    if (!manifest || !manifest.name || !manifest.version || Object.prototype.toString.call(manifest.scrapers) !== "[object Array]" || !manifest.scrapers.length) {
      done(new Error("El manifiesto no cumple el formato Nuvio: necesita name, version y scrapers[]."));
      return;
    }
    var baseUrl = manifestUrl.substring(0, manifestUrl.lastIndexOf("/") + 1);
    var candidates = [];
    var i;
    for (i = 0; i < manifest.scrapers.length; i += 1) {
      if (supportsWebPlatform(manifest.scrapers[i]) && manifest.scrapers[i].enabled !== false) {
        candidates.push(manifest.scrapers[i]);
      }
    }
    if (!candidates.length) {
      done(null, { name: manifest.name, version: manifest.version, description: manifest.description || "", url: manifestUrl, scrapers: [] });
      return;
    }
    var remaining = candidates.length;
    var loaded = [];
    var errors = [];
    for (i = 0; i < candidates.length; i += 1) {
      (function (info) {
        if (!info.id || !info.name || !info.filename) {
          errors.push("Entrada sin id, name o filename.");
          remaining -= 1;
          if (!remaining) { finish(); }
          return;
        }
        var codeUrl = validUrl(info.filename) ? info.filename : resolveUrl(baseUrl, info.filename);
        getText(codeUrl, function (error, code) {
          if (error) { errors.push(info.name + ": " + error.message); }
          else {
            loaded.push({
              id: String(info.id),
              name: String(info.name),
              description: info.description || "",
              version: info.version || "",
              filename: info.filename,
              codeUrl: codeUrl,
              supportedTypes: info.supportedTypes || ["movie", "tv"],
              contentLanguage: info.contentLanguage || [],
              formats: info.formats || info.supportedFormats || [],
              hasSettings: info.hasSettings === true,
              code: code
            });
          }
          remaining -= 1;
          if (!remaining) { finish(); }
        });
      }(candidates[i]));
    }
    function finish() {
      if (errors.length && !loaded.length) {
        done(new Error("No se pudo descargar ningún scraper: " + errors.join(" | ")));
      } else {
        done(null, {
          name: manifest.name,
          version: manifest.version,
          description: manifest.description || "",
          url: manifestUrl,
          scrapers: loaded,
          warnings: errors
        });
      }
    }
  }
  function importRepository(url, done) {
    getJson(url, function (error, manifest) {
      if (error) { done(error); return; }
      fetchScrapers(url, manifest, done);
    });
  }
  function render() {
    var reposNode = document.getElementById("repo-list");
    var scrapersNode = document.getElementById("scraper-list");
    var items = readStored();
    var scraperCount = 0;
    var i;
    reposNode.innerHTML = "";
    scrapersNode.innerHTML = "";
    if (!items.length) { setStatus("No se han añadido repositorios."); }
    else { setStatus(items.length + " repositorio(s) guardado(s)."); }
    for (i = 0; i < items.length; i += 1) {
      (function (repo, index) {
        var li = document.createElement("li");
        var name = document.createElement("span");
        var meta = document.createElement("span");
        var remove = document.createElement("button");
        name.className = "repo-name";
        name.textContent = repo.name + " · v" + repo.version;
        meta.className = "repo-meta";
        meta.textContent = repo.scrapers.length + " scraper(s) importados · " + repo.url;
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
        reposNode.appendChild(li);
      }(items[i], i));
      scraperCount += items[i].scrapers.length;
      for (var j = 0; j < items[i].scrapers.length; j += 1) {
        var scraper = items[i].scrapers[j];
        var scraperLi = document.createElement("li");
        var scraperName = document.createElement("span");
        var scraperMeta = document.createElement("span");
        scraperName.className = "repo-name";
        scraperName.textContent = scraper.name + (scraper.version ? " · v" + scraper.version : "");
        scraperMeta.className = "repo-meta";
        scraperMeta.textContent = (scraper.supportedTypes || []).join(", ") + " · " + scraper.filename;
        scraperLi.appendChild(scraperName);
        scraperLi.appendChild(scraperMeta);
        var testButton = document.createElement("button");
        var testOutput = document.createElement("div");
        testButton.className = "repo-remove scraper-test";
        testButton.textContent = "Probar scraper";
        testOutput.className = "scraper-test-output";
        testOutput.textContent = "Sin probar.";
        testButton.addEventListener("click", (function (scraper, button, output) {
          return function () {
            if (!window.NotflixQuickJSRuntime || typeof window.NotflixQuickJSRuntime.runScraper !== "function") {
              output.textContent = "El runtime QuickJS no está disponible.";
              return;
            }
            button.disabled = true;
            output.textContent = "Ejecutando en QuickJS…";
            var mediaType = (scraper.supportedTypes || []).some(function (t) {
              return String(t).toLowerCase() === "movie";
            }) ? "movie" : "tv";
            window.NotflixQuickJSRuntime.runScraper(scraper.code, {
              tmdbId: "603", mediaType: mediaType, season: mediaType === "tv" ? 1 : null,
              episode: mediaType === "tv" ? 1 : null,
              scraperId: scraper.id,
              tmdbApiKey: window.localStorage.getItem("notflix.webos.tmdb.apiKey") || ""
            }).then(function (result) {
              output.innerHTML = "";
              var summary = document.createElement("p");
              summary.className = "repo-meta";
              var count = result.results ? result.results.length : 0;
              if (result.ok) {
                summary.textContent = "Ejecución correcta: " + count + " resultado(s).";
              } else {
                summary.textContent = "Error: " + String(result.error || "El scraper no devolvió resultados válidos.");
              }
              output.appendChild(summary);
              if (result.ok && count) {
                var limit = Math.min(count, 20);
                for (var k = 0; k < limit; k += 1) {
                  (function (item, index) {
                    var row = document.createElement("div");
                    var label = document.createElement("span");
                    var playButton = document.createElement("button");
                    var url = typeof item === "string" ? item : item && (item.url || item.link || item.streamUrl || item.file);
                    var title = item && typeof item === "object" ?
                      (item.title || item.name || item.quality || item.resolution || ("Fuente " + (index + 1))) :
                      ("Fuente " + (index + 1));
                    row.className = "scraper-stream";
                    label.className = "repo-meta";
                    label.textContent = String(title) + (item && item.quality && item.title ? " · " + String(item.quality) : "");
                    row.appendChild(label);
                    if (typeof url === "string" && validUrl(url)) {
                      playButton.className = "repo-remove scraper-play";
                      playButton.textContent = "Reproducir";
                      playButton.addEventListener("click", function () {
                        if (window.NotflixPlayer && typeof window.NotflixPlayer.play === "function") {
                          window.NotflixPlayer.play(url);
                        } else {
                          summary.textContent = "El reproductor no está disponible.";
                        }
                      });
                      row.appendChild(playButton);
                      if (item && item.headers && Object.keys(item.headers).length) {
                        var warning = document.createElement("span");
                        warning.className = "repo-meta";
                        warning.textContent = "Esta fuente declara cabeceras HTTP; el reproductor webOS actual no puede aplicarlas.";
                        row.appendChild(warning);
                      }
                    } else {
                      var unavailable = document.createElement("span");
                      unavailable.className = "repo-meta";
                      unavailable.textContent = "Sin URL HTTP/HTTPS directa compatible para el reproductor.";
                      row.appendChild(unavailable);
                    }
                    output.appendChild(row);
                  }(result.results[k], k));
                }
                if (count > limit) {
                  var more = document.createElement("p");
                  more.className = "repo-meta";
                  more.textContent = "Se muestran los primeros " + limit + " resultados.";
                  output.appendChild(more);
                }
              }
              if (result.logs && result.logs.length) {
                var logs = document.createElement("p");
                logs.className = "repo-meta";
                logs.textContent = "Consola: " + result.logs.slice(0, 3).join(" | ").substring(0, 500);
                output.appendChild(logs);
              }
            }, function (error) {
              output.textContent = "Error de runtime: " + String(error && error.message || error);
            }).then(function () {
              button.disabled = false;
              window.NotflixRemote.refresh();
            });
          };
        }(scraper, testButton, testOutput)));
        scraperLi.appendChild(document.createElement("br"));
        scraperLi.appendChild(testButton);
        scraperLi.appendChild(testOutput);
        scrapersNode.appendChild(scraperLi);
      }
    }
    if (scraperCount) {
      var notice = document.createElement("li");
      notice.className = "repo-meta";
      notice.textContent = scraperCount + " scraper(s) importados. Puedes probarlos individualmente en QuickJS; todavía no se envían automáticamente al reproductor.";
      scrapersNode.appendChild(notice);
    }
    window.NotflixRemote.refresh();
  }
  function add() {
    var input = document.getElementById("repo-url");
    var url = trim(input.value);
    var current = readStored();
    var i;
    if (!validUrl(url)) { setStatus("Introduce una URL http:// o https:// válida."); return; }
    for (i = 0; i < current.length; i += 1) {
      if (current[i].url.toLowerCase() === url.toLowerCase()) { setStatus("Ese repositorio ya está instalado."); return; }
    }
    setStatus("Descargando manifiesto y archivos JavaScript…");
    importRepository(url, function (error, repo) {
      if (error) { setStatus("No se pudo importar: " + error.message); return; }
      var items = readStored();
      items.push(repo);
      if (!save(items)) { return; }
      input.value = "";
      render();
      setStatus("Importado " + repo.name + ": " + repo.scrapers.length + " scraper(s). " +
        (repo.warnings && repo.warnings.length ? "Algunos archivos fallaron al descargarse." : "Archivos guardados localmente."));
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
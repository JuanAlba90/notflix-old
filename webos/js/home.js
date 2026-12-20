(function (w, d) {
  "use strict";

  var API = "https://api.themoviedb.org/3";
  var IMAGE = "https://image.tmdb.org/t/p/";
  var featured = null;
  var lastKey = null;
  var loaded = false;
  var eventsBound = false;

  function getApiKey() {
    try {
      return String(w.localStorage.getItem("notflix.webos.tmdb.apiKey") || "").replace(/^\\s+|\\s+$/g, "");
    } catch (ignore) {
      return "";
    }
  }

  function setStatus(id, value) {
    var element = d.getElementById(id);
    if (element) element.textContent = value;
  }

  function setRailMessage(id, value) {
    var root = d.getElementById(id);
    var message;
    if (!root) return;
    root.innerHTML = "";
    message = d.createElement("p");
    message.className = "home-rail-status";
    message.textContent = value;
    root.appendChild(message);
  }

  function showSettingsButton() {
    var button = d.getElementById("home-settings-button");
    if (button) button.style.display = "inline-block";
    if (w.NotflixRemote && w.NotflixRemote.refresh) w.NotflixRemote.refresh();
  }

  function request(endpoint, callback) {
    var xhr = new XMLHttpRequest();
    var key = getApiKey();
    var finished = false;
    function done(error, data) {
      if (finished) return;
      finished = true;
      callback(error, data);
    }
    xhr.open("GET", API + endpoint + "?api_key=" + encodeURIComponent(key) + "&language=es-ES&include_adult=false", true);
    xhr.timeout = 15000;
    xhr.onreadystatechange = function () {
      if (xhr.readyState !== 4) return;
      if (xhr.status >= 200 && xhr.status < 300) {
        try {
          done(null, JSON.parse(xhr.responseText || "{}"));
        } catch (error) {
          done(new Error("TMDB devolvió una respuesta que no se pudo interpretar."));
        }
      } else {
        done(new Error("TMDB respondió HTTP " + xhr.status + ". Revisa la clave en Ajustes."));
      }
    };
    xhr.onerror = function () {
      done(new Error("No se pudo conectar con TMDB desde el televisor."));
    };
    xhr.ontimeout = function () {
      done(new Error("Se agotó el tiempo al cargar las recomendaciones."));
    };
    try {
      xhr.send(null);
    } catch (error) {
      done(new Error(error.message || "No se pudo iniciar la petición a TMDB."));
    }
  }

  function openSearch(item, type) {
    var input = d.getElementById("search-input");
    var typeButton = d.getElementById(type === "tv" ? "search-tv" : "search-movies");
    var searchButton = d.getElementById("search-button");
    if (w.NotflixApp) w.NotflixApp.showView("search");
    if (input) input.value = "";
    if (typeButton) typeButton.click();
    if (input) input.value = item.title || item.name || "";
    if (searchButton) searchButton.click();
  }

  function renderRail(id, results, type) {
    var root = d.getElementById(id);
    var count = 0;
    var i, item, button, image, title;
    if (!root) return;
    root.innerHTML = "";
    results = results || [];
    for (i = 0; i < results.length && count < 12; i += 1) {
      item = results[i];
      if (!item || !item.poster_path) continue;
      button = d.createElement("button");
      button.className = "home-poster";
      button.setAttribute("type", "button");
      button.setAttribute("aria-label", item.title || item.name || "Abrir título");
      image = d.createElement("img");
      image.src = IMAGE + "w342" + item.poster_path;
      image.alt = "";
      title = d.createElement("span");
      title.className = "home-poster-title";
      title.textContent = item.title || item.name || "Sin título";
      button.appendChild(image);
      button.appendChild(title);
      button.addEventListener("click", (function (selected) {
        return function () { openSearch(selected, type); };
      }(item)));
      root.appendChild(button);
      count += 1;
    }
    if (!count) {
      setRailMessage(id, "No hay carteles disponibles en este momento.");
    }
    if (w.NotflixRemote && w.NotflixRemote.refresh) w.NotflixRemote.refresh();
  }

  function updateFeatured(item) {
    var hero = d.querySelector("#view-home .hero");
    var heading, intro, eyebrow, startButton;
    if (!item) return;
    featured = item;
    if (!hero) return;
    heading = hero.querySelector("h1");
    intro = hero.querySelector(".intro");
    eyebrow = hero.querySelector(".eyebrow");
    startButton = d.getElementById("start-search");
    if (heading) heading.textContent = item.title || item.name || "Destacado";
    if (intro) intro.textContent = item.overview || "Descubre más títulos en el catálogo.";
    if (eyebrow) eyebrow.textContent = "DESTACADO ESTA SEMANA";
    if (item.backdrop_path) {
      hero.className += " hero-featured";
      hero.style.backgroundImage = 'linear-gradient(90deg, rgba(10,10,10,.96) 0%, rgba(10,10,10,.78) 44%, rgba(10,10,10,.18) 100%), url("' + IMAGE + "w1280" + item.backdrop_path + '")';
    }
    if (startButton) startButton.textContent = "Ver película";
  }

  function configurePrompt() {
    setStatus("home-movies-status", "Configura tu API key de TMDB para cargar recomendaciones.");
    setRailMessage("home-trending", "Añade tu clave TMDB para ver las películas que son tendencia.");
    setStatus("home-series-status", "La clave se guarda localmente en el televisor.");
    setRailMessage("home-series", "Tus series populares aparecerán aquí.");
    showSettingsButton();
  }

  function init() {
    var key = getApiKey();
    if (loaded && key === lastKey) return;
    lastKey = key;
    loaded = true;
    var settingsButton = d.getElementById("home-settings-button");
    var startButton = d.getElementById("start-search");

    if (!eventsBound) {
      eventsBound = true;
      if (settingsButton) {
        settingsButton.addEventListener("click", function () {
          if (w.NotflixApp) w.NotflixApp.showView("settings");
        });
      }
      if (startButton) {
        startButton.addEventListener("click", function () {
          if (featured) openSearch(featured, "movie");
        });
      }
    }
    if (!key) {
      configurePrompt();
      return;
    }

    setStatus("home-movies-status", "Cargando recomendaciones…");
    setStatus("home-series-status", "Cargando recomendaciones…");

    request("/trending/movie/week", function (error, data) {
      var results;
      if (error) {
        setStatus("home-movies-status", error.message);
        setRailMessage("home-trending", error.message);
        loaded = false;
        showSettingsButton();
        return;
      }
      results = data.results || [];
      renderRail("home-trending", results, "movie");
      setStatus("home-movies-status", results.length + " títulos");
      if (results.length) updateFeatured(results[0]);
    });

    request("/trending/tv/week", function (error, data) {
      var results;
      if (error) {
        setStatus("home-series-status", error.message);
        setRailMessage("home-series", error.message);
        loaded = false;
        showSettingsButton();
        return;
      }
      results = data.results || [];
      renderRail("home-series", results, "tv");
      setStatus("home-series-status", results.length + " series");
    });
  }

  w.NotflixHome = { refresh: init };
  w.addEventListener("load", init);
}(window, document));

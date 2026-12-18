(function (window, document) {
  "use strict";
  var views = document.querySelectorAll(".view");
  var navButtons = document.querySelectorAll(".nav-item");

  function showView(name) {
    var i;
    for (i = 0; i < views.length; i += 1) {
      views[i].className = views[i].id === "view-" + name ? "view active" : "view";
    }
    for (i = 0; i < navButtons.length; i += 1) {
      navButtons[i].className = navButtons[i].getAttribute("data-view") === name ? "nav-item focused" : "nav-item";
    }
    window.NotflixRemote.index = 0;
    window.NotflixRemote.refresh();
    if (name === "search") {
      document.getElementById("search-input").focus();
    }
  }

  document.getElementById("main-nav").addEventListener("click", function (event) {
    var name = event.target.getAttribute("data-view");
    if (name) { showView(name); }
  });
  document.getElementById("start-search").addEventListener("click", function () {
    showView("search");
  });
  document.getElementById("search-input").addEventListener("keydown", function (event) {
    if ((event.keyCode || event.which) === 13) {
      document.getElementById("search-feedback").textContent = "La búsqueda estará disponible cuando conectemos el catálogo.";
      event.preventDefault();
    }
  });
  document.addEventListener("keydown", function (event) {
    var key = event.keyCode || event.which;
    if (key === 461 || key === 8) {
      if (document.getElementById("view-search").className.indexOf("active") !== -1 ||
          document.getElementById("view-settings").className.indexOf("active") !== -1) {
        showView("home");
        event.preventDefault();
      }
      return;
    }
    window.NotflixRemote.handleKey(event);
  });
  window.addEventListener("load", function () {
    showView("home");
    window.NotflixRepositories.init();
  });
}(window, document));
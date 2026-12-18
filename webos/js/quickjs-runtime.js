(function (w, d) {
  "use strict";
  var bundlePromise = null;

  function loadBundle() {
    if (w.NotflixQuickJSBundle) {
      return w.NotflixQuickJSBundle.ready;
    }
    if (bundlePromise) {
      return bundlePromise;
    }
    bundlePromise = new Promise(function (resolve, reject) {
      var script = d.createElement("script");
      script.src = "vendor/quickjs.bundle.js";
      script.async = true;
      script.onload = function () {
        if (!w.NotflixQuickJSBundle || !w.NotflixQuickJSBundle.ready) {
          reject(new Error("El bundle se cargó, pero no inicializó QuickJS."));
          return;
        }
        w.NotflixQuickJSBundle.ready.then(resolve, reject);
      };
      script.onerror = function () {
        reject(new Error("No se pudo cargar vendor/quickjs.bundle.js."));
      };
      d.head.appendChild(script);
    });
    return bundlePromise;
  }

  w.NotflixQuickJSRuntime = {
    test: function () {
      return loadBundle().then(function () {
        return w.NotflixQuickJSBundle.smokeTest();
      });
    }
  };
}(window, document));

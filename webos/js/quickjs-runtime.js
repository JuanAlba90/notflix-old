(function (w, d) {
  "use strict";
  var bundlePromise = null;
  var diagnostics = w.NotflixQuickJSDiagnostics || (w.NotflixQuickJSDiagnostics = {
    phase: "waiting-to-load",
    error: null
  });

  function errorDetails(error) {
    if (!error) { return "Error desconocido"; }
    var parts = [];
    if (error.name) { parts.push(error.name); }
    if (error.message) { parts.push(error.message); }
    if (error.stack) { parts.push(error.stack); }
    return parts.join("\n") || String(error);
  }

  function showFailure(error, phase) {
    diagnostics.phase = phase || diagnostics.phase;
    diagnostics.error = errorDetails(error);
    var detail = "Fase: " + diagnostics.phase + "\n" + diagnostics.error;
    if (w.NotflixQuickJSBundle && w.NotflixQuickJSBundle.getDiagnostics) {
      var bundleInfo = w.NotflixQuickJSBundle.getDiagnostics();
      if (bundleInfo.phase) { detail = "Fase: " + bundleInfo.phase + "\n" + detail; }
      if (bundleInfo.error) { detail += "\nDetalle del módulo: " + bundleInfo.error; }
    }
    return new Error(detail);
  }

  function loadBundle() {
    if (w.NotflixQuickJSBundle) {
      diagnostics.phase = "bundle-already-present";
      return w.NotflixQuickJSBundle.ready;
    }
    if (bundlePromise) { return bundlePromise; }

    diagnostics.phase = "creating-script";
    bundlePromise = new Promise(function (resolve, reject) {
      var script = d.createElement("script");
      script.src = "vendor/quickjs.bundle.js";
      script.async = true;

      var onWindowError = function (event) {
        diagnostics.phase = "bundle-runtime-error";
        diagnostics.error = (event && (event.message || event.error)) ?
          errorDetails(event.error || new Error(event.message)) : "Error JavaScript global durante la carga.";
      };
      var onUnhandled = function (event) {
        diagnostics.phase = "bundle-unhandled-rejection";
        diagnostics.error = errorDetails(event && event.reason);
      };

      w.addEventListener("error", onWindowError, true);
      w.addEventListener("unhandledrejection", onUnhandled, true);

      script.onload = function () {
        diagnostics.phase = "script-loaded";
        if (!w.NotflixQuickJSBundle || !w.NotflixQuickJSBundle.ready) {
          reject(showFailure(new Error(diagnostics.error || "El script terminó de cargarse, pero no creó NotflixQuickJSBundle."), "script-loaded-without-bundle"));
          return;
        }
        diagnostics.phase = "waiting-module-promise";
        w.NotflixQuickJSBundle.ready.then(function (module) {
          diagnostics.phase = "quickjs-ready";
          resolve(module);
        }, function (error) {
          reject(showFailure(error, "module-initialization-rejected"));
        });
      };
      script.onerror = function (event) {
        reject(showFailure(new Error(diagnostics.error || "El navegador no pudo ejecutar vendor/quickjs.bundle.js. Comprueba el archivo y la compatibilidad JavaScript."), "script-load-or-execution-error"));
      };
      d.head.appendChild(script);
    });
    return bundlePromise;
  }

  w.NotflixQuickJSRuntime = {
    test: function () {
      return loadBundle().then(function () {
        diagnostics.phase = "starting-smoke-test";
        return w.NotflixQuickJSBundle.smokeTest();
      }).catch(function (error) {
        throw showFailure(error, diagnostics.phase || "test-failed");
      });
    }
  };

  var testButton = d.getElementById("quickjs-check");
  var status = d.getElementById("quickjs-status");
  if (testButton && status) {
    testButton.addEventListener("click", function () {
      testButton.disabled = true;
      status.textContent = "Diagnóstico: cargando QuickJS asm.js…";
      w.NotflixQuickJSRuntime.test().then(function (result) {
        status.textContent = "Correcto: " + result.engine + ". Suma 1..100 = " + result.total + "; CommonJS = " + result.commonJs + ". Scrapers aún no habilitados.";
      }, function (error) {
        status.textContent = "Error QuickJS:\n" + errorDetails(error);
      }).then(function () {
        testButton.disabled = false;
        if (w.NotflixRemote) { w.NotflixRemote.refresh(); }
      });
    });
  }
}(window, document));

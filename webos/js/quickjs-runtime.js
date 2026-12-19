(function (w, d) {
  "use strict";
  var bundlePromise = null;
  var diagnostics = w.NotflixQuickJSDiagnostics || (w.NotflixQuickJSDiagnostics = {
    phase: "waiting-to-load",
    error: null
  });

  function errorDetails(error) {
    if (!error) { return "Error desconocido"; }
    var message = error.message ? String(error.message) : String(error);
    return message.length > 500 ? message.slice(0, 500) + "\u2026" : message;
  }

  function showFailure(error, phase) {
    diagnostics.phase = phase || diagnostics.phase;
    diagnostics.error = errorDetails(error);
    var detail = "Fase: " + diagnostics.phase + "\n" + diagnostics.error;
    if (w.NotflixQuickJSBundle && w.NotflixQuickJSBundle.getDiagnostics) {
      var bundleInfo = w.NotflixQuickJSBundle.getDiagnostics();
      if (bundleInfo.phase && bundleInfo.phase !== diagnostics.phase) {
        detail = "Fase m\u00f3dulo: " + bundleInfo.phase + "\n" + detail;
      }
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

      script.onload = function () {
        diagnostics.phase = "script-loaded";
        if (!w.NotflixQuickJSBundle || !w.NotflixQuickJSBundle.ready) {
          reject(showFailure(new Error("El script carg\u00f3, pero no cre\u00f3 NotflixQuickJSBundle."), "script-loaded-without-bundle"));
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
      script.onerror = function () {
        reject(showFailure(new Error("No se pudo cargar vendor/quickjs.bundle.js."), "script-load-or-execution-error"));
      };
      d.head.appendChild(script);
    });
    return bundlePromise;
  }

  w.NotflixQuickJSRuntime = {
    runScraper: function (code, args) {
      return loadBundle().then(function () {
        if (!w.NotflixQuickJSBundle || typeof w.NotflixQuickJSBundle.runScraper !== "function") {
          throw new Error("El runtime no incluye el ejecutor de scrapers.");
        }
        return w.NotflixQuickJSBundle.runScraper(code, args || {}, 45000);
      });
    },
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
      status.textContent = "Diagn\u00f3stico: cargando QuickJS asm.js\u2026";
      w.NotflixQuickJSRuntime.test().then(function (result) {
        status.textContent = (result.report || (
          "Suma 1..100 = " + result.total +
          "\nCommonJS = " + result.commonJs +
          "\nCaché = " + result.moduleCache
        )) + "\nRed HTTP: iniciando prueba real…";
        return w.NotflixQuickJSBundle.networkTest().then(function (network) {
          status.textContent += "\nRed HTTP/JSON: " +
            (network.ok ? "OK — " : "FALLO — ") + network.detail;
        });
      }, function (error) {
        status.textContent = "Error QuickJS:\n" + errorDetails(error);
      }).then(function () {
        testButton.disabled = false;
        if (w.NotflixRemote) { w.NotflixRemote.refresh(); }
      });
    });
  }
}(window, document));

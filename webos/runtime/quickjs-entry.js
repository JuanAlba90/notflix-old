import variant from "@jitl/quickjs-asmjs-mjs-release-sync";
import { newQuickJSWASMModuleFromVariant } from "quickjs-emscripten-core";

var diagnostics = window.NotflixQuickJSDiagnostics || (window.NotflixQuickJSDiagnostics = {});
diagnostics.phase = "imports-loaded";
diagnostics.error = null;

function describeError(error) {
  if (!error) { return "Error desconocido"; }
  var parts = [];
  if (error.name) { parts.push(error.name); }
  if (error.message) { parts.push(error.message); }
  if (error.stack) { parts.push(error.stack); }
  return parts.join("\n") || String(error);
}

var modulePromise;
try {
  diagnostics.phase = "creating-quickjs-module";
  modulePromise = newQuickJSWASMModuleFromVariant(variant).then(function (QuickJS) {
    diagnostics.phase = "quickjs-module-ready";
    return QuickJS;
  }, function (error) {
    diagnostics.phase = "quickjs-module-rejected";
    diagnostics.error = describeError(error);
    throw error;
  });
} catch (error) {
  diagnostics.phase = "quickjs-module-threw";
  diagnostics.error = describeError(error);
  modulePromise = Promise.reject(error);
}

window.NotflixQuickJSBundle = {
  ready: modulePromise,
  getDiagnostics: function () {
    return { phase: diagnostics.phase, error: diagnostics.error };
  },
  smokeTest: function () {
    diagnostics.phase = "smoke-test-start";
    return modulePromise.then(function (QuickJS) {
      diagnostics.phase = "creating-runtime";
      var runtime = QuickJS.newRuntime();
      var context;
      var result;
      try {
        runtime.setMemoryLimit(8 * 1024 * 1024);
        runtime.setMaxStackSize(256 * 1024);
        diagnostics.phase = "creating-context";
        context = runtime.newContext();
        diagnostics.phase = "evaluating-smoke-test";
        result = context.evalCode(
          "(function(){ var sum=0; for(var i=1;i<=100;i++){sum+=i;} " +
          "return {engine:'QuickJS', total:sum, commonJs: (function(){var module={exports:{}};" +
          "(function(module,exports){exports.answer=42;})(module,module.exports);" +
          "return module.exports.answer;})()}; })()"
        );
        if (result.error) {
          var errorText = context.dump(result.error);
          throw new Error(typeof errorText === "string" ? errorText : JSON.stringify(errorText));
        }
        var value = context.dump(result.value);
        if (!value || value.total !== 5050 || value.commonJs !== 42) {
          throw new Error("El resultado del motor no coincide con lo esperado.");
        }
        diagnostics.phase = "smoke-test-passed";
        return { ok: true, engine: value.engine, total: value.total, commonJs: value.commonJs };
      } catch (error) {
        diagnostics.phase = "smoke-test-failed";
        diagnostics.error = describeError(error);
        throw error;
      } finally {
        if (result && result.error && result.error.alive) { result.error.dispose(); }
        if (result && result.value && result.value.alive) { result.value.dispose(); }
        if (context) { context.dispose(); }
        if (runtime) { runtime.dispose(); }
      }
    });
  }
};

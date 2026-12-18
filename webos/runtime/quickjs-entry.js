import variant from "@jitl/quickjs-asmjs-mjs-release-sync";
import commonJsLoaderSource from "./commonjs-loader.js";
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
        result = context.evalCode("(function(){ var sum=0; for(var i=1;i<=100;i++){sum+=i;} return sum; })()");
        if (result.error) {
          var errorText = context.dump(result.error);
          throw new Error(typeof errorText === "string" ? errorText : JSON.stringify(errorText));
        }
        var value = context.dump(result.value);
        if (value !== 5050) throw new Error("La suma de QuickJS no coincide con lo esperado.");
        diagnostics.phase = "testing-commonjs-loader";
        var loaderResult = context.evalCode(commonJsLoaderSource +
          "\n(function(){ var modules = {" +
          "'lib/math.js': 'exports.add = function(a,b){ return a+b; };'," +
          "'lib/cached.js': 'global.__notflixModuleRuns = (global.__notflixModuleRuns || 0) + 1; module.exports = {runs: global.__notflixModuleRuns};'," +
          "'features/main.js': \"var math = require('../lib/math'); var cached = require('../lib/cached'); require('../lib/cached'); module.exports = {answer: math.add(19,23), runs: cached.runs};\"" +
          "}; var loader = NotflixCommonJS.create(modules); var first = loader.require('features/main.js');" +
          "return {answer:first.answer, runs:first.runs}; })()");
        if (loaderResult.error) {
          var loaderErrorText = context.dump(loaderResult.error);
          throw new Error(typeof loaderErrorText === "string" ? loaderErrorText : JSON.stringify(loaderErrorText));
        }
        var commonJsValue = context.dump(loaderResult.value);
        if (!commonJsValue || commonJsValue.answer !== 42 || commonJsValue.runs !== 1) {
          throw new Error("El cargador CommonJS no resolvió dependencias o caché correctamente.");
        }
        diagnostics.phase = "smoke-test-passed";
        return { ok: true, engine: "QuickJS", total: value, commonJs: commonJsValue.answer, moduleCache: commonJsValue.runs };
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

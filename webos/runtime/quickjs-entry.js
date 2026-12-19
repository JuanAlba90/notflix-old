import variant from "@jitl/quickjs-asmjs-mjs-release-sync";
import commonJsLoaderSource from "./commonjs-loader.js";
import { installFetchBridge } from "./fetch-bridge.js";
import { installHtmlBridge } from "./html-bridge.js";
import { urlPolyfillSource } from "./url-polyfill.js";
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

function shortMessage(error) {
  var text = error && error.message ? String(error.message) : String(error || "Error desconocido");
  var line = text.split("\n")[0];
  return line.length > 220 ? line.slice(0, 220) + "\u2026" : line;
}

function installUrlBridge(context) {
  var parse = context.newFunction("__notflix_parse_url", function (inputHandle, baseHandle) {
    var input=context.getString(inputHandle), base=context.getString(baseHandle);
    try { var u=new window.URL(input,base||window.location.href); return context.newString(JSON.stringify({href:u.href,protocol:u.protocol,username:u.username||"",password:u.password||"",host:u.host,hostname:u.hostname,port:u.port,pathname:u.pathname,search:u.search,hash:u.hash,origin:u.origin})); }
    catch(e){return context.newString(JSON.stringify({href:"",error:String(e.message||e)}));}
  });
  context.setProp(context.global,"__notflix_parse_url",parse); parse.dispose();
  var result=context.evalCode(urlPolyfillSource,"notflix-url-polyfill.js");
  if(result.error){var msg=context.dump(result.error);result.error.dispose();throw new Error(String(msg));}
  if(result.value)result.value.dispose();
}

function releaseEval(evalResult) {
  try {
    if (evalResult && evalResult.alive) { evalResult.dispose(); }
  } catch (error) {
    return shortMessage(error);
  }
  return null;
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
  networkTest: function () {
    return modulePromise.then(function (QuickJS) {
      return new Promise(function (resolve) {
        var runtime = null;
        var context = null;
        var bridge = null;
        var htmlBridge = null;
        var callback = null;
        var timeout = null;
        var finished = false;
        var callbackReceived = false;
        function finish(ok, detail) {
          if (finished) return;
          finished = true;
          if (timeout) window.clearTimeout(timeout);
          if (bridge) { try { bridge.dispose(); } catch (ignore) {} }
          if (htmlBridge) { try { htmlBridge.dispose(); } catch (ignore) {} }
          if (context && context.alive) { try { context.dispose(); } catch (ignore) {} }
          if (runtime && runtime.alive) { try { runtime.dispose(); } catch (ignore) {} }
          resolve({ ok: !!ok, detail: String(detail || "") });
        }
        try {
          runtime = QuickJS.newRuntime();
          runtime.setMemoryLimit(8 * 1024 * 1024);
          runtime.setMaxStackSize(256 * 1024);
          context = runtime.newContext();
          bridge = installFetchBridge(context, runtime);
          installUrlBridge(context);
          htmlBridge = installHtmlBridge(context);
          callback = context.newFunction("__notflix_fetch_test_done", function (okHandle, detailHandle) {
            if (callbackReceived) return context.undefined;
            callbackReceived = true;
            var success = context.dump(okHandle) === true;
            var detail = context.getString(detailHandle);
            window.setTimeout(function () { finish(success, detail); }, 0);
            return context.undefined;
          });
          context.setProp(context.global, "__notflix_fetch_test_done", callback);
          callback.dispose();
          callback = null;
          timeout = window.setTimeout(function () {
            finish(false, "Timeout del diagnóstico: no se recibió respuesta en 35 segundos.");
          }, 35000);
          var test = context.evalCode(
            "fetch('https://api.github.com/repos/JuanAlba90/notflix')" +
            ".then(function(r){if(!r.ok)throw new Error('HTTP '+r.status);return r.json();})" +
            ".then(function(data){__notflix_fetch_test_done(true,data.full_name||'JSON recibido sin full_name');}," +
            "function(e){__notflix_fetch_test_done(false,(e&&e.name?e.name+': ':'')+String(e&&e.message||e));});"
          );
          if (test.error) {
            var message = context.dump(test.error);
            test.error.dispose();
            finish(false, String(message));
          } else if (test.value) {
            test.value.dispose();
          }
        } catch (error) {
          finish(false, shortMessage(error));
        }
      });
    });
  },
  smokeTest: function () {
    diagnostics.phase = "smoke-test-start";
    return modulePromise.then(function (QuickJS) {
      var lines = ["Notflix webOS 0.6.0"];
      var runtime = null;
      var context = null;
      var sumResult = null;
      var loaderResult = null;
      var total = null;
      var commonJs = null;
      var moduleCache = null;
      var fetchBridge = null;
      var htmlBridge = null;
      var fetchAvailable = false;
      var ok = false;
      try {
        diagnostics.phase = "creating-runtime";
        runtime = QuickJS.newRuntime();
        runtime.setMemoryLimit(8 * 1024 * 1024);
        runtime.setMaxStackSize(256 * 1024);
        diagnostics.phase = "creating-context";
        context = runtime.newContext();
        fetchBridge = installFetchBridge(context, runtime);
        installUrlBridge(context);
        htmlBridge = installHtmlBridge(context);
        var fetchCheck = context.evalCode("typeof fetch === \'function\' && typeof Headers === \'function\' && typeof Response === \'function\'");
        if (fetchCheck.error) { throw new Error(shortMessage(context.dump(fetchCheck.error))); }
        fetchAvailable = context.dump(fetchCheck.value) === true;
        releaseEval(fetchCheck);
        lines.push("Fetch polyfill: " + (fetchAvailable ? "API instalada" : "FALLO"));
        var compatResult = context.evalCode("(function(){var u=new URL('../watch?v=1&v=2','https://example.com/a/b');var p=new URLSearchParams('a=1&a=2');var $=cheerio.load('<html><body><div class=\"item\"><b>Hola</b></div></body></html>');return {href:u.href,all:p.getAll('a').length,text:$('.item').text(),attr:$('.item').attr('class')};})()");
        var compatOk = false;
        if (compatResult.error) { lines.push("URL/HTML: FALLO " + shortMessage(context.dump(compatResult.error))); compatResult.error.dispose(); }
        else { var cv=context.dump(compatResult.value); compatOk=!!cv && cv.href==="https://example.com/watch?v=1&v=2" && cv.all===2 && cv.text==="Hola" && cv.attr==="item"; lines.push("URL/URLSearchParams/Cheerio: "+(compatOk?"OK":"FALLO")+(compatOk?"":" — "+JSON.stringify(cv))); releaseEval(compatResult); }

        diagnostics.phase = "evaluating-smoke-test";
        sumResult = context.evalCode("(function(){ var sum=0; for(var i=1;i<=100;i++){sum+=i;} return sum; })()");
        if (sumResult.error) {
          lines.push("Suma 1..100: FALLO " + shortMessage(context.dump(sumResult.error)));
        } else {
          total = context.dump(sumResult.value);
          lines.push("Suma 1..100: " + total + (total === 5050 ? " OK" : " (esperado 5050)"));
        }

        diagnostics.phase = "testing-commonjs-loader";
        loaderResult = context.evalCode(commonJsLoaderSource +
          "\n(function(){ var modules = {" +
          "'lib/math.js': 'exports.add = function(a,b){ return a+b; };'," +
          "'lib/cached.js': 'global.__notflixModuleRuns = (global.__notflixModuleRuns || 0) + 1; module.exports = {runs: global.__notflixModuleRuns};'," +
          "'features/main.js': \"var math = require('../lib/math'); var cached = require('../lib/cached'); require('../lib/cached'); module.exports = {answer: math.add(19,23), runs: cached.runs};\"" +
          "}; var loader = NotflixCommonJS.create(modules); var first = loader.require('features/main.js');" +
          "return {answer:first.answer, runs:first.runs}; })()");
        if (loaderResult.error) {
          lines.push("CommonJS: FALLO " + shortMessage(context.dump(loaderResult.error)));
          lines.push("Cach\u00e9: \u2014");
        } else {
          var commonJsValue = context.dump(loaderResult.value);
          commonJs = commonJsValue && commonJsValue.answer;
          moduleCache = commonJsValue && commonJsValue.runs;
          lines.push("CommonJS: " + commonJs + (commonJs === 42 ? " OK" : " (esperado 42)"));
          lines.push("Cach\u00e9: " + moduleCache + (moduleCache === 1 ? " OK" : " (esperado 1)"));
        }
        ok = total === 5050 && commonJs === 42 && moduleCache === 1 && fetchAvailable && compatOk;
        diagnostics.phase = ok ? "smoke-test-passed" : "smoke-test-mismatch";
      } catch (error) {
        diagnostics.phase = "smoke-test-failed";
        diagnostics.error = describeError(error);
        lines.push("Excepci\u00f3n: " + shortMessage(error));
      } finally {
        if (fetchBridge) { try { fetchBridge.dispose(); } catch (error) { lines.push("Cierre fetch: " + shortMessage(error)); } }
        if (htmlBridge) { try { htmlBridge.dispose(); } catch (error) { lines.push("Cierre HTML: " + shortMessage(error)); } }
        var releaseA = releaseEval(loaderResult);
        var releaseB = releaseEval(sumResult);
        if (releaseA) { lines.push("Liberar CommonJS: " + releaseA); }
        if (releaseB) { lines.push("Liberar suma: " + releaseB); }
        try {
          if (context && context.alive) { context.dispose(); }
        } catch (error) {
          lines.push("Cierre contexto: " + shortMessage(error));
        }
        try {
          if (runtime && runtime.alive) { runtime.dispose(); }
        } catch (error) {
          lines.push("Cierre runtime: " + shortMessage(error));
          diagnostics.phase = "runtime-dispose-failed";
          diagnostics.error = describeError(error);
        }
      }
      var cleanupFailed = false;
      for (var i = 0; i < lines.length; i++) {
        if (lines[i].indexOf("Cierre") === 0 || lines[i].indexOf("Liberar") === 0) { cleanupFailed = true; }
      }
      if (!cleanupFailed) {
        lines.push(ok ? "Limpieza: OK" : "Limpieza: OK, pero la prueba no coincide");
      }
      return {
        ok: ok && diagnostics.phase !== "runtime-dispose-failed",
        engine: "QuickJS",
        total: total,
        commonJs: commonJs,
        moduleCache: moduleCache,
        report: lines.join("\n")
      };
    });
  }
};

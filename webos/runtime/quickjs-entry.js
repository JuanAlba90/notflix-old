import variant from "@jitl/quickjs-asmjs-mjs-release-sync";
import { newQuickJSWASMModuleFromVariant } from "quickjs-emscripten-core";

var modulePromise = newQuickJSWASMModuleFromVariant(variant);

window.NotflixQuickJSBundle = {
  ready: modulePromise,
  smokeTest: function () {
    return modulePromise.then(function (QuickJS) {
      var runtime = QuickJS.newRuntime();
      runtime.setMemoryLimit(8 * 1024 * 1024);
      runtime.setMaxStackSize(256 * 1024);
      var context = runtime.newContext();
      var result;
      try {
        result = context.evalCode(
          "(function(){ var sum=0; for(var i=1;i<=100;i++){sum+=i;} " +
          "return {engine:'QuickJS', total:sum, commonJs: (function(){var module={exports:{}};" +
          "(function(module,exports){exports.answer=42;})(module,module.exports);" +
          "return module.exports.answer;})()}; })()"
        );
        if (result.error) {
          var errorText = context.dump(result.error);
          result.error.dispose();
          throw new Error(typeof errorText === "string" ? errorText : JSON.stringify(errorText));
        }
        var value = context.dump(result.value);
        result.value.dispose();
        if (!value || value.total !== 5050 || value.commonJs !== 42) {
          throw new Error("El resultado del motor no coincide con lo esperado.");
        }
        return { ok: true, engine: value.engine, total: value.total, commonJs: value.commonJs };
      } finally {
        if (result && result.error && result.error.alive) { result.error.dispose(); }
        if (result && result.value && result.value.alive) { result.value.dispose(); }
        context.dispose();
        runtime.dispose();
      }
    });
  }
};

// Async XMLHttpRequest bridge for the isolated QuickJS context.
// The browser owns network I/O; QuickJS owns Fetch promises and Response objects.
export function installFetchBridge(context, runtime) {
  var disposed = false;
  var active = {};
  var sequence = 0;

  function runJobs() {
    if (disposed) return;
    try {
      var jobs = runtime.executePendingJobs();
      if (jobs && jobs.error) {
        var message = context.dump(jobs.error);
        jobs.error.dispose();
        throw new Error(String(message));
      }
      // Successful executePendingJobs results contain a number, not a QuickJS handle.
      // Only jobs.error is an owned handle and must be disposed.
    } catch (error) {
      // The next host callback/evaluation will surface a guest-side error.
    }
  }

  function complete(id, payload) {
    if (disposed || !context.alive) return;
    var source = "globalThis.__notflix_fetch_complete(" +
      JSON.stringify(String(id)) + "," + JSON.stringify(payload) + ");";
    var result = context.evalCode(source, "notflix-fetch-complete.js");
    if (result.error) {
      result.error.dispose();
    } else if (result.value) {
      result.value.dispose();
    }
    runJobs();
  }

  var start = context.newFunction("__notflix_fetch_start", function (idHandle, urlHandle, methodHandle, headersHandle, bodyHandle) {
    var id = context.getString(idHandle);
    var url = context.getString(urlHandle);
    var method = context.getString(methodHandle) || "GET";
    var headersText = context.getString(headersHandle) || "{}";
    var body = context.getString(bodyHandle);
    var xhr = new XMLHttpRequest();
    active[id] = xhr;
    xhr.open(method, url, true);
    xhr.timeout = 30000;
    try {
      var headers = JSON.parse(headersText);
      Object.keys(headers).forEach(function (name) { xhr.setRequestHeader(name, String(headers[name])); });
    } catch (ignore) {}
    function finish(payload) {
      if (!active[id]) return;
      delete active[id];
      complete(id, payload);
    }
    xhr.onreadystatechange = function () {
      if (xhr.readyState !== 4) return;
      var responseHeaders = {};
      try {
        var raw = xhr.getAllResponseHeaders().split(/\r?\n/);
        for (var i = 0; i < raw.length; i++) {
          var colon = raw[i].indexOf(":");
          if (colon > 0) responseHeaders[raw[i].slice(0, colon).toLowerCase()] = raw[i].slice(colon + 1).replace(/^\s+/, "");
        }
      } catch (ignore) {}
      finish({
        ok: xhr.status >= 200 && xhr.status < 300,
        status: xhr.status,
        statusText: xhr.statusText || "",
        url: xhr.responseURL || url,
        headers: responseHeaders,
        body: xhr.responseText || ""
      });
    };
    xhr.onerror = function () { finish({ error: "NetworkError", message: "Error de red o bloqueo CORS." }); };
    xhr.ontimeout = function () { finish({ error: "TimeoutError", message: "La petición superó 30 segundos." }); };
    xhr.onabort = function () { finish({ error: "AbortError", message: "Petición cancelada." }); };
    try { xhr.send(body === "" ? null : body); }
    catch (error) { finish({ error: "NetworkError", message: String(error.message || error) }); }
    return context.undefined;
  });
  context.setProp(context.global, "__notflix_fetch_start", start);
  start.dispose();

  var cancel = context.newFunction("__notflix_fetch_cancel", function (idHandle) {
    var id = context.getString(idHandle);
    if (active[id]) {
      var xhr = active[id];
      delete active[id];
      try { xhr.abort(); } catch (ignore) {}
    }
    return context.undefined;
  });
  context.setProp(context.global, "__notflix_fetch_cancel", cancel);
  cancel.dispose();

  var polyfill = [
    "(function(g){",
    "var next=0, pending={};",
    "g.__notflix_fetch_complete=function(id,data){var p=pending[id];if(!p)return;delete pending[id];if(data&&data.error){var e=new Error(data.message||data.error);e.name=data.error;p.reject(e);}else{p.resolve(data);}};",
    "function Headers(source){this._map={};var k;if(source){for(k in source){if(Object.prototype.hasOwnProperty.call(source,k))this._map[String(k).toLowerCase()]=String(source[k]);}}}",
    "Headers.prototype.get=function(k){var v=this._map[String(k).toLowerCase()];return v===undefined?null:v;};",
    "Headers.prototype.forEach=function(fn){var k;for(k in this._map)if(Object.prototype.hasOwnProperty.call(this._map,k))fn(this._map[k],k);};",
    "function Response(data){this.ok=!!data.ok;this.status=data.status||0;this.statusText=data.statusText||'';this.url=data.url||'';this.headers=new Headers(data.headers);this._body=data.body||'';this.bodyUsed=false;}",
    "Response.prototype.text=function(){this.bodyUsed=true;return Promise.resolve(this._body);};",
    "Response.prototype.json=function(){this.bodyUsed=true;try{return Promise.resolve(JSON.parse(this._body));}catch(e){return Promise.reject(e);}};",
    "Response.prototype.clone=function(){return new Response({ok:this.ok,status:this.status,statusText:this.statusText,url:this.url,headers:this.headers._map,body:this._body});};",
    "g.Headers=Headers;g.Response=Response;",
    "g.fetch=function(input,init){init=init||{};var url=typeof input==='string'?input:(input&&input.url);if(!url)return Promise.reject(new TypeError('URL de fetch no válida'));",
    "var method=String(init.method||'GET').toUpperCase(),headers=init.headers||{},body=init.body==null?'':String(init.body),id=String(++next);",
    "if(headers instanceof Headers)headers=headers._map;",
    "return new Promise(function(resolve,reject){pending[id]={resolve:function(data){resolve(new Response(data));},reject:reject};",
    "try{g.__notflix_fetch_start(id,String(url),method,JSON.stringify(headers),body);}catch(e){delete pending[id];reject(e);}});};",
    "})(globalThis);"
  ].join("\n");
  var result = context.evalCode(polyfill, "notflix-fetch-polyfill.js");
  if (result.error) {
    var error = context.dump(result.error);
    result.error.dispose();
    throw new Error(String(error));
  }
  if (result.value) result.value.dispose();

  return {
    dispose: function () {
      disposed = true;
      Object.keys(active).forEach(function (id) {
        try { active[id].abort(); } catch (ignore) {}
        delete active[id];
      });
    }
  };
}

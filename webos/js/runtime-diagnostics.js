(function(w,d){"use strict";
function el(id){return d.getElementById(id);}
function row(name,ok,detail){var item=d.createElement("div");var label=d.createElement("span");var value=d.createElement("span");item.className="runtime-row";label.textContent=name;value.className=ok?"runtime-ok":"runtime-no";value.textContent=(ok?"DISPONIBLE":"NO DISPONIBLE")+(detail?" · "+detail:"");item.appendChild(label);item.appendChild(value);return item;}
function testAsync(){try{new Function("return (async function(){ return 1; })");return true;}catch(e){return false;}}
function testStorage(){try{var store=w.localStorage;var key="notflix.runtime.test";store.setItem(key,"1");store.removeItem(key);return true;}catch(e){return false;}}
function run(){var target=el("runtime-results");var video=d.createElement("video");var results=[
["WebAssembly",typeof w.WebAssembly!=="undefined","no necesario para el motor QuickJS asm.js integrado"],
["Funciones async/await",testAsync(),"sintaxis usada por el runtime Nuvio"],
["Fetch API",typeof w.fetch==="function","alternativa a XMLHttpRequest"],
["Promise",typeof w.Promise==="function","operaciones asíncronas"],
["URL",typeof w.URL==="function","resolución y análisis de URL"],
["TextEncoder",typeof w.TextEncoder==="function","codificación UTF-8"],
["Uint8Array",typeof w.Uint8Array==="function","datos binarios"],
["Crypto Subtle",!!(w.crypto&&w.crypto.subtle),"criptografía Web Crypto"],
["XMLHttpRequest",typeof w.XMLHttpRequest==="function","peticiones HTTP"],
["localStorage",testStorage(),"persistencia local"],
["MP4 H.264",!!video.canPlayType&&video.canPlayType('video/mp4; codecs="avc1.42E01E"')!=="","capacidad declarada por el navegador"],
["HLS",!!video.canPlayType&&(video.canPlayType('application/vnd.apple.mpegurl')!==""||video.canPlayType('application/x-mpegURL')!==""),"capacidad declarada por el navegador"]
];var i,ok=0;target.innerHTML="";for(i=0;i<results.length;i++){var yes=!!results[i][1];if(yes){ok++;}target.appendChild(row(results[i][0],yes,results[i][2]));}el("runtime-summary").textContent=ok+" de "+results.length+" comprobaciones disponibles. User-Agent: "+w.navigator.userAgent;el("runtime-summary").className="runtime-summary";w.NotflixRemote.refresh();}
w.NotflixRuntimeDiagnostics={run:run};
}(window,document));
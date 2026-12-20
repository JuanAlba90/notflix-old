(function (w, d) {
  "use strict";
  var SERVICE = "com.juanalba.notflixwebos.torrent.service";
  var active = false;
  var polling = false;
  var timer = null;
  var pending = [];
  function el(id) { return d.getElementById(id); }
  function status(value) { var n=el("mobile-keyboard-status"); if(n)n.textContent=value; }
  function call(method, payload, callback) {
    var bridge, done=false, timeout;
    try { bridge=new w.PalmServiceBridge(); }
    catch(error) { callback(new Error("No se pudo acceder al servicio local: "+error.message)); return; }
    timeout=setTimeout(function(){if(done)return;done=true;try{if(bridge.cancel)bridge.cancel();}catch(ignore){}callback(new Error("El servicio local no responde."));},5000);
    bridge.onservicecallback=function(raw){
      var value;
      if(done)return;done=true;clearTimeout(timeout);
      try{value=typeof raw==="string"?JSON.parse(raw):raw;}catch(error){callback(new Error("Respuesta no válida del servicio local."));return;}
      if(!value||value.returnValue===false){callback(new Error(value&&value.error?value.error:"No se pudo ejecutar la operación."));return;}
      callback(null,value);
      try{if(bridge.cancel)bridge.cancel();}catch(ignore){}
    };
    try{bridge.call("luna://"+SERVICE+"/"+method,JSON.stringify(payload||{}));}
    catch(error){clearTimeout(timeout);if(!done){done=true;callback(error);}}
  }
  function editableTarget() {
    var target=d.activeElement;
    if(!target)return null;
    if(target.tagName==="INPUT" && /^(text|search|url|email|tel|password|number)$/i.test(target.type||"text"))return target;
    if(target.tagName==="TEXTAREA")return target;
    if(target.isContentEditable)return target;
    return null;
  }
  function inject(value) {
    var target=editableTarget(), start, end, current, event;
    if(!target)return false;
    target.focus();
    if(target.isContentEditable){
      try{d.execCommand("insertText",false,value);}catch(ignore){target.textContent+=value;}
    } else {
      current=String(target.value||"");
      start=typeof target.selectionStart==="number"?target.selectionStart:current.length;
      end=typeof target.selectionEnd==="number"?target.selectionEnd:current.length;
      target.value=current.substring(0,start)+value+current.substring(end);
      try{target.setSelectionRange(start+value.length,start+value.length);}catch(ignore2){}
    }
    try{event=d.createEvent("HTMLEvents");event.initEvent("input",true,false);target.dispatchEvent(event);}catch(ignore3){}
    try{event=d.createEvent("HTMLEvents");event.initEvent("change",true,false);target.dispatchEvent(event);}catch(ignore4){}
    return true;
  }
  function flush() {
    while(pending.length){
      if(!inject(pending[0])){status("Conectado. Selecciona un campo de texto en Notflix para recibir lo que escribas.");return;}
      pending.shift();
    }
    status("Móvil conectado. Texto recibido en el televisor.");
  }
  function poll() {
    if(!active||polling)return;
    polling=true;
    call("remotePoll",{},function(error,result){
      polling=false;
      if(!active)return;
      if(error){status(error.message);schedulePoll(1800);return;}
      if(!result.active){active=false;status("La sesión ha caducado. Activa de nuevo el teclado.");return;}
      (result.items||[]).forEach(function(value){pending.push(String(value));});
      if(pending.length)flush();
      schedulePoll(500);
    });
  }
  function schedulePoll(delay){if(timer)clearTimeout(timer);timer=setTimeout(poll,delay);}
  function openPanel(){var p=el("mobile-keyboard-panel");if(p){p.className="mobile-keyboard-panel visible";p.setAttribute("aria-hidden","false");}}
  function closePanel(){var p=el("mobile-keyboard-panel");if(p){p.className="mobile-keyboard-panel";p.setAttribute("aria-hidden","true");}}
  function start() {
    openPanel();status("Activando teclado móvil…");
    call("remoteStart",{},function(error,result){
      if(error){status(error.message);return;}
      active=true;pending=[];
      el("mobile-keyboard-address").textContent=result.address;
      el("mobile-keyboard-pin").textContent=result.pin;
      el("mobile-keyboard-stop").disabled=false;
      el("mobile-keyboard-start").disabled=true;
      status("Abre la dirección desde el móvil e introduce el PIN. Caduca en 10 minutos.");
      poll();
    });
  }
  function stop() {
    active=false;polling=false;pending=[];if(timer)clearTimeout(timer);
    call("remoteStop",{},function(error){status(error?"No se pudo cerrar la sesión: "+error.message:"Teclado móvil desconectado.");});
    el("mobile-keyboard-address").textContent="—";el("mobile-keyboard-pin").textContent="—— ——";
    el("mobile-keyboard-stop").disabled=true;el("mobile-keyboard-start").disabled=false;
  }
  function init(){
    var open=el("mobile-keyboard-open"),startButton=el("mobile-keyboard-start"),stopButton=el("mobile-keyboard-stop"),close=el("mobile-keyboard-close");
    if(open)open.addEventListener("click",start);
    if(startButton)startButton.addEventListener("click",start);
    if(stopButton)stopButton.addEventListener("click",stop);
    if(close)close.addEventListener("click",closePanel);
    d.addEventListener("focusin",function(){if(pending.length)flush();});
  }
  w.NotflixMobileKeyboard={start:start,stop:stop};
  if(d.readyState==="complete"||d.readyState==="interactive")init();else w.addEventListener("load",init);
}(window,document));

// URL and URLSearchParams polyfills for the isolated QuickJS context.
export var urlPolyfillSource = String.raw`
(function(g){
"use strict";
function encode(s){return encodeURIComponent(String(s)).replace(/[!'()*]/g,function(c){return "%"+c.charCodeAt(0).toString(16).toUpperCase();});}
function decode(s){try{return decodeURIComponent(String(s).replace(/\+/g," "));}catch(e){return String(s);}}
function URLSearchParams(init){
 this._pairs=[];
 var self=this;
 if(init instanceof URLSearchParams){init.forEach(function(v,k){self.append(k,v);});}
 else if(typeof init==="string"){
  var q=init.charAt(0)==="?"?init.slice(1):init;
  if(q)q.split("&").forEach(function(part){var i=part.indexOf("=");self.append(decode(i<0?part:part.slice(0,i)),decode(i<0?"":part.slice(i+1)));});
 } else if(init&&typeof init.forEach==="function"){init.forEach(function(v,k){self.append(k,v);});}
 else if(init&&typeof init==="object"){Object.keys(init).forEach(function(k){self.append(k,init[k]);});}
}
URLSearchParams.prototype.append=function(k,v){this._pairs.push([String(k),String(v)]);};
URLSearchParams.prototype.delete=function(k){k=String(k);this._pairs=this._pairs.filter(function(p){return p[0]!==k;});};
URLSearchParams.prototype.get=function(k){k=String(k);for(var i=0;i<this._pairs.length;i++)if(this._pairs[i][0]===k)return this._pairs[i][1];return null;};
URLSearchParams.prototype.getAll=function(k){k=String(k);return this._pairs.filter(function(p){return p[0]===k;}).map(function(p){return p[1];});};
URLSearchParams.prototype.has=function(k){return this.get(k)!==null;};
URLSearchParams.prototype.set=function(k,v){k=String(k);var found=false,out=[];for(var i=0;i<this._pairs.length;i++){if(this._pairs[i][0]===k){if(!found){out.push([k,String(v)]);found=true;}}else out.push(this._pairs[i]);}if(!found)out.push([k,String(v)]);this._pairs=out;};
URLSearchParams.prototype.sort=function(){this._pairs.sort(function(a,b){return a[0]<b[0]?-1:a[0]>b[0]?1:0;});};
URLSearchParams.prototype.forEach=function(fn,thisArg){this._pairs.slice().forEach(function(p){fn.call(thisArg,p[1],p[0],this);},this);};
URLSearchParams.prototype.keys=function(){return this._pairs.map(function(p){return p[0];});};
URLSearchParams.prototype.values=function(){return this._pairs.map(function(p){return p[1];});};
URLSearchParams.prototype.entries=function(){return this._pairs.map(function(p){return [p[0],p[1]];});};
URLSearchParams.prototype.toString=function(){return this._pairs.map(function(p){return encode(p[0])+"="+encode(p[1]);}).join("&");};
function URL(input,base){
 var raw=JSON.parse(g.__notflix_parse_url(String(input),base==null?"":String(base)));
 if(!raw||!raw.href)throw new TypeError("Invalid URL");
 this.href=raw.href;this.protocol=raw.protocol;this.username=raw.username||"";this.password=raw.password||"";
 this.host=raw.host;this.hostname=raw.hostname;this.port=raw.port||"";this.pathname=raw.pathname||"/";
 this.search=raw.search||"";this.hash=raw.hash||"";this.origin=raw.origin;
 this.searchParams=new URLSearchParams(this.search);
}
URL.prototype.toString=function(){return this.href;};
URL.prototype.toJSON=function(){return this.href;};
g.URLSearchParams=URLSearchParams;g.URL=URL;
})(globalThis);
`;
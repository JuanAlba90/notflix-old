// DOMParser-backed Cheerio subset for QuickJS scrapers on webOS.
export function installHtmlBridge(context) {
  var disposed=false, sequence=0, documents={}, nodes={}, functions=[];
  function register(name, fn) {
    var h=context.newFunction(name,fn);
    context.setProp(context.global,name,h);
    h.dispose();
  }
  function parse(html) {
    var id=String(++sequence);
    var doc=new DOMParser().parseFromString(String(html||""),"text/html");
    documents[id]=doc;
    return id;
  }
  register("__notflix_html_load",function(html){return context.newString(parse(context.getString(html)));});
  register("__notflix_html_select",function(docId,selector,rootId){
    var d=documents[context.getString(docId)], root=rootId&&context.getString(rootId)!=="0"?nodes[context.getString(rootId)]:d;
    if(!root)return context.newString("[]");
    var found=root.querySelectorAll(context.getString(selector)), ids=[];
    for(var i=0;i<found.length;i++){var id=String(++sequence);nodes[id]=found[i];ids.push(id);}
    return context.newString(JSON.stringify(ids));
  });
  register("__notflix_html_text",function(id){var n=nodes[context.getString(id)];return context.newString(n?(n.textContent||""):"");});
  register("__notflix_html_html",function(id,inner){var n=nodes[context.getString(id)];return context.newString(n?(context.dump(inner)===true?n.innerHTML:n.outerHTML):"");});
  register("__notflix_html_attr",function(id,name){var n=nodes[context.getString(id)],v=n?n.getAttribute(context.getString(name)):null;return v==null?context.null:context.newString(v);});
  register("__notflix_html_adjacent",function(id,which){var n=nodes[context.getString(id)];if(!n)return context.newString("0");n=context.getString(which)==="next"?n.nextElementSibling:n.previousElementSibling;if(!n)return context.newString("0");var key=String(++sequence);nodes[key]=n;return context.newString(key);});
  var source=String.raw`
(function(g){
function Collection(ids,doc){this._ids=ids||[];this._doc=doc;this.length=this._ids.length;}
Collection.prototype.get=function(i){if(i==null)return this._ids.map(function(id){return id;});i=Number(i);if(i<0)i=this.length+i;return this._ids[i];};
Collection.prototype.toArray=function(){return this.get();};
Collection.prototype.eq=function(i){var id=this.get(i);return new Collection(id==null?[]:[id],this._doc);};
Collection.prototype.first=function(){return this.eq(0);};
Collection.prototype.each=function(fn){for(var i=0;i<this.length;i++)fn.call(this.get(i),i,this.get(i));return this;};
Collection.prototype.find=function(sel){var out=[];for(var i=0;i<this.length;i++){var ids=JSON.parse(g.__notflix_html_select(this._doc,String(sel),this.get(i)));out=out.concat(ids);}return new Collection(out,this._doc);};
Collection.prototype.text=function(){var out="";for(var i=0;i<this.length;i++)out+=g.__notflix_html_text(this.get(i));return out;};
Collection.prototype.html=function(){return this.length?g.__notflix_html_html(this.get(0),true):null;};
Collection.prototype.attr=function(name){return this.length?g.__notflix_html_attr(this.get(0),String(name)):null;};
Collection.prototype.next=function(){var out=[];for(var i=0;i<this.length;i++){var id=g.__notflix_html_adjacent(this.get(i),"next");if(id!=="0")out.push(id);}return new Collection(out,this._doc);};
Collection.prototype.prev=function(){var out=[];for(var i=0;i<this.length;i++){var id=g.__notflix_html_adjacent(this.get(i),"prev");if(id!=="0")out.push(id);}return new Collection(out,this._doc);};
function load(html){var doc=String(g.__notflix_html_load(String(html||"")));function $(selector){if(selector instanceof Collection)return selector;return new Collection(JSON.parse(g.__notflix_html_select(doc,String(selector),0)),doc);}$.root=function(){return $("html");};$.html=function(){return $("html").html();};$.text=function(){return $("body").text();};return $;}
g.cheerio={load:load};g.load=load;
})(globalThis);
`;
  var result=context.evalCode(source,"notflix-cheerio-subset.js");
  if(result.error){var msg=context.dump(result.error);result.error.dispose();throw new Error(String(msg));}
  if(result.value)result.value.dispose();
  return {dispose:function(){disposed=true;documents={};nodes={};}};
}
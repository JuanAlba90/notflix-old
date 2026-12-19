// DOMParser-backed Cheerio compatibility subset for the QuickJS scraper runtime.
export function installHtmlBridge(context) {
  var sequence=0, documents={}, nodes={};
  function register(name,fn){
    var handle=context.newFunction(name,fn);
    context.setProp(context.global,name,handle);
    handle.dispose();
  }
  function parse(html){
    var id=String(++sequence);
    documents[id]=new DOMParser().parseFromString(String(html||""),"text/html");
    return id;
  }
  function nodeId(node){
    if(!node)return "0";
    var id=String(++sequence);nodes[id]=node;return id;
  }
  register("__notflix_html_load",function(html){return context.newString(parse(context.getString(html)));});
  register("__notflix_html_select",function(docId,selector,rootId){
    var id=context.getString(docId), doc=documents[id];
    var root=context.getString(rootId)!=="0"?nodes[context.getString(rootId)]:doc;
    if(!root)return context.newString("[]");
    try{
      var found=root.querySelectorAll(context.getString(selector)),ids=[];
      for(var i=0;i<found.length;i++)ids.push(nodeId(found[i]));
      return context.newString(JSON.stringify(ids));
    }catch(error){return context.newString("[]");}
  });
  register("__notflix_html_text",function(id){
    var n=nodes[context.getString(id)];return context.newString(n?(n.textContent||""):"");
  });
  register("__notflix_html_html",function(id,inner){
    var n=nodes[context.getString(id)];
    if(!n)return context.newString("");
    return context.newString(context.dump(inner)===true?n.innerHTML:n.outerHTML);
  });
  register("__notflix_html_attr",function(id,name){
    var n=nodes[context.getString(id)],v=n?n.getAttribute(context.getString(name)):null;
    return v==null?context.newString("__UNDEFINED__"):context.newString(v);
  });
  register("__notflix_html_adjacent",function(id,which){
    var n=nodes[context.getString(id)];if(!n)return context.newString("__NONE__");
    n=context.getString(which)==="next"?n.nextElementSibling:n.previousElementSibling;
    return context.newString(n?nodeId(n):"__NONE__");
  });
  register("__notflix_html_parent",function(id){
    var n=nodes[context.getString(id)];
    return context.newString(n&&n.parentElement?nodeId(n.parentElement):"__NONE__");
  });
  register("__notflix_html_children",function(id,selector){
    var n=nodes[context.getString(id)], out=[], filter=context.getString(selector)||"";
    if(!n)return context.newString("[]");
    var children=n.children||[];
    for(var i=0;i<children.length;i++){
      var child=children[i], matched=!filter;
      if(filter){
        try{
          var fn=child.matches||child.msMatchesSelector||child.webkitMatchesSelector;
          if(fn)matched=fn.call(child,filter);
          else{
            var candidates=n.querySelectorAll(filter);
            for(var j=0;j<candidates.length;j++)if(candidates[j]===child){matched=true;break;}
          }
        }catch(ignore){matched=false;}
      }
      if(matched)out.push(nodeId(child));
    }
    return context.newString(JSON.stringify(out));
  });
  register("__notflix_html_matches",function(id,selector){
    var n=nodes[context.getString(id)], filter=context.getString(selector);
    if(!n||!filter)return context.newString("0");
    try{
      var fn=n.matches||n.msMatchesSelector||n.webkitMatchesSelector;
      if(fn)return context.newString(fn.call(n,filter)?"1":"0");
      var parent=n.parentElement||n.ownerDocument, candidates=parent.querySelectorAll(filter);
      for(var i=0;i<candidates.length;i++)if(candidates[i]===n)return context.newString("1");
    }catch(ignore){}
    return context.newString("0");
  });
  var source=String.raw`
(function(g){
function Wrapper(doc,ids){this._docId=doc;this._elementIds=ids||[];this.length=this._elementIds.length;}
function from(doc,ids){return new Wrapper(doc,ids);}
Wrapper.prototype.each=function(fn){for(var i=0;i<this._elementIds.length;i++){var item=from(this._docId,[this._elementIds[i]]);fn.call(item,i,item);}return this;};
Wrapper.prototype.find=function(selector){var out=[];for(var i=0;i<this._elementIds.length;i++){out=out.concat(JSON.parse(g.__notflix_html_select(this._docId,String(selector),this._elementIds[i])));}return from(this._docId,out);};
Wrapper.prototype.text=function(){var out=[];for(var i=0;i<this._elementIds.length;i++)out.push(g.__notflix_html_text(this._elementIds[i]));return out.join(" ");};
Wrapper.prototype.html=function(){return this._elementIds.length?g.__notflix_html_html(this._elementIds[0],true):"";};
Wrapper.prototype.attr=function(name){if(!this._elementIds.length)return undefined;var v=g.__notflix_html_attr(this._elementIds[0],String(name));return v==="__UNDEFINED__"?undefined:v;};
Wrapper.prototype.first=function(){return from(this._docId,this._elementIds.length?[this._elementIds[0]]:[]);};
Wrapper.prototype.last=function(){return from(this._docId,this._elementIds.length?[this._elementIds[this._elementIds.length-1]]:[]);};
Wrapper.prototype.next=function(){var out=[];for(var i=0;i<this._elementIds.length;i++){var id=g.__notflix_html_adjacent(this._elementIds[i],"next");if(id!=="__NONE__")out.push(id);}return from(this._docId,out);};
Wrapper.prototype.prev=function(){var out=[];for(var i=0;i<this._elementIds.length;i++){var id=g.__notflix_html_adjacent(this._elementIds[i],"prev");if(id!=="__NONE__")out.push(id);}return from(this._docId,out);};
Wrapper.prototype.eq=function(index){index=Number(index);if(index<0)index=this._elementIds.length+index;return from(this._docId,index>=0&&index<this._elementIds.length?[this._elementIds[index]]:[]);};
Wrapper.prototype.get=function(index){if(typeof index==="number")return index>=0&&index<this._elementIds.length?from(this._docId,[this._elementIds[index]]):undefined;var out=[];for(var i=0;i<this._elementIds.length;i++)out.push(from(this._docId,[this._elementIds[i]]));return out;};
Wrapper.prototype.toArray=function(){return this.get();};
Wrapper.prototype.map=function(fn){var out=[];for(var i=0;i<this._elementIds.length;i++){var item=from(this._docId,[this._elementIds[i]]);var value=fn.call(item,i,item);if(value!==undefined&&value!==null)out.push(value);}return {length:out.length,get:function(index){return typeof index==="number"?out[index]:out;},toArray:function(){return out;}};};
Wrapper.prototype.filter=function(value){var out=[];for(var i=0;i<this._elementIds.length;i++){var item=from(this._docId,[this._elementIds[i]]);if(typeof value==="function"?!!value.call(item,i,item):g.__notflix_html_matches(this._elementIds[i],String(value))==="1")out.push(this._elementIds[i]);}return from(this._docId,out);};
Wrapper.prototype.children=function(selector){var out=[];for(var i=0;i<this._elementIds.length;i++)out=out.concat(JSON.parse(g.__notflix_html_children(this._elementIds[i],selector||"")));return from(this._docId,out);};
Wrapper.prototype.is=function(selector){return this._elementIds.length?g.__notflix_html_matches(this._elementIds[0],String(selector))==="1":false;};
Wrapper.prototype.has=function(selector){for(var i=0;i<this._elementIds.length;i++){if(JSON.parse(g.__notflix_html_select(this._docId,String(selector),this._elementIds[i])).length)return true;}return false;};
Wrapper.prototype.closest=function(selector){var out=[];for(var i=0;i<this._elementIds.length;i++){var id=this._elementIds[i],guard=0;while(id!=="__NONE__"&&guard++<100){if(g.__notflix_html_matches(id,String(selector))==="1"){if(out.indexOf(id)<0)out.push(id);break;}id=g.__notflix_html_parent(id);}}return from(this._docId,out);};
Wrapper.prototype.parent=function(selector){var out=[];for(var i=0;i<this._elementIds.length;i++){var id=g.__notflix_html_parent(this._elementIds[i]);if(id!=="__NONE__"&&(!selector||g.__notflix_html_matches(id,String(selector))==="1")&&out.indexOf(id)<0)out.push(id);}return from(this._docId,out);};
function load(html){
 var doc=String(g.__notflix_html_load(String(html||"")));
 function $(selector,context){
  if(selector&&selector._elementIds)return selector;
  if(context&&context._elementIds&&context._elementIds.length)return context.find(selector);
  return from(doc,JSON.parse(g.__notflix_html_select(doc,String(selector||""),"0")));
 }
 $.html=function(el){if(el&&el._elementIds&&el._elementIds.length)return g.__notflix_html_html(el._elementIds[0],false);var root=$( "html");return root.length?g.__notflix_html_html(root._elementIds[0],false):"";};
 $.root=function(){return $("html");};
 $.text=function(){return $("body").text();};
 return $;
}
g.cheerio={load:load};g.load=load;
})(globalThis);
`;
  var result=context.evalCode(source,"notflix-cheerio-compat.js");
  if(result.error){var message=context.dump(result.error);result.error.dispose();throw new Error(String(message));}
  if(result.value)result.value.dispose();
  return {dispose:function(){documents={};nodes={};}};
}

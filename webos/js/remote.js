(function (window, document) {
  "use strict";
  // Spatial focus movement for the four-way LG Magic Remote / IR navigation keys.
  function RemoteNavigation(){this.items=[];this.index=0;}
  RemoteNavigation.prototype.refresh=function(){
    var nodes=document.querySelectorAll(".view.active button,.view.active input,.view.active select,.view.active textarea,#main-nav button,#mobile-keyboard-open,.mobile-keyboard-panel.visible button");
    var next=[],active=document.activeElement,i;
    for(i=0;i<nodes.length;i++){if(!nodes[i].disabled&&nodes[i].offsetParent!==null){next.push(nodes[i]);}}
    this.items=next;
    for(i=0;i<next.length;i++){if(next[i]===active){this.index=i;return;}}
    if(this.index>=next.length){this.index=0;}
  };
  RemoteNavigation.prototype.focusCurrent=function(){
    var el=this.items[this.index];
    if(el){el.focus();el.scrollIntoView(false);}
  };
  RemoteNavigation.prototype.move=function(direction){
    this.refresh();if(!this.items.length){return;}
    var current=this.items[this.index],rect=current&&current.getBoundingClientRect(),best=-1,bestScore=Infinity,i,r,primary,cross,score;
    if(rect){
      for(i=0;i<this.items.length;i++){
        if(i===this.index){continue;}
        r=this.items[i].getBoundingClientRect();
        if(direction==="right"&&r.left<rect.right-2){continue;}
        if(direction==="left"&&r.right>rect.left+2){continue;}
        if(direction==="down"&&r.top<rect.bottom-2){continue;}
        if(direction==="up"&&r.bottom>rect.top+2){continue;}
        if(direction==="right"||direction==="left"){primary=Math.abs((r.left+r.right-rect.left-rect.right)/2);cross=Math.max(0,Math.max(rect.top-r.bottom,r.top-rect.bottom));}
        else{primary=Math.abs((r.top+r.bottom-rect.top-rect.bottom)/2);cross=Math.max(0,Math.max(rect.left-r.right,r.left-rect.right));}
        score=primary+cross*2.5;
        if(score<bestScore){bestScore=score;best=i;}
      }
    }
    if(best<0){best=direction==="left"||direction==="up"?(this.index-1+this.items.length)%this.items.length:(this.index+1)%this.items.length;}
    this.index=best;this.focusCurrent();
  };
  RemoteNavigation.prototype.handleKey=function(event){
    var key=event.keyCode||event.which,target=event.target||document.activeElement;
    var edit=target&&(target.tagName==="INPUT"||target.tagName==="TEXTAREA"||target.isContentEditable);
    if(edit&&(key===37||key===39)){return false;}
    if(key===37||key===38||key===39||key===40){
      this.move(key===37?"left":key===38?"up":key===39?"right":"down");event.preventDefault();return true;
    }
    if(key===13&&document.activeElement&&document.activeElement.tagName==="BUTTON"){
      document.activeElement.click();event.preventDefault();return true;
    }
    return false;
  };
  window.NotflixRemote=new RemoteNavigation();
  document.addEventListener("focusin",function(event){
    var i;for(i=0;i<window.NotflixRemote.items.length;i++){if(window.NotflixRemote.items[i]===event.target){window.NotflixRemote.index=i;return;}}
  });
}(window,document));
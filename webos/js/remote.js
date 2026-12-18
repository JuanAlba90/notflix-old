(function (window, document) {
  "use strict";
  function RemoteNavigation() {
    this.items = [];
    this.index = 0;
  }
  RemoteNavigation.prototype.refresh = function () {
    var nodes = document.querySelectorAll(".view.active button, .view.active input, #main-nav button");
    var next = [];
    var i;
    for (i = 0; i < nodes.length; i += 1) {
      if (!nodes[i].disabled && nodes[i].offsetParent !== null) { next.push(nodes[i]); }
    }
    this.items = next;
    if (this.index >= this.items.length) { this.index = 0; }
    this.focusCurrent();
  };
  RemoteNavigation.prototype.focusCurrent = function () {
    if (this.items.length && this.items[this.index]) { this.items[this.index].focus(); }
  };
  RemoteNavigation.prototype.move = function (direction) {
    if (!this.items.length) { this.refresh(); }
    if (!this.items.length) { return; }
    this.index = direction === "next" ?
      (this.index + 1) % this.items.length :
      (this.index - 1 + this.items.length) % this.items.length;
    this.focusCurrent();
  };
  RemoteNavigation.prototype.handleKey = function (event) {
    var key = event.keyCode || event.which;
    var target = event.target || document.activeElement;
    var isTextEntry = target && (target.tagName === "INPUT" || target.tagName === "TEXTAREA");
    if (isTextEntry) { return false; }
    if (key === 40 || key === 39) {
      this.move("next");
      event.preventDefault();
      return true;
    }
    if (key === 38 || key === 37) {
      this.move("previous");
      event.preventDefault();
      return true;
    }
    if (key === 13 && document.activeElement && document.activeElement.tagName === "BUTTON") {
      document.activeElement.click();
      event.preventDefault();
      return true;
    }
    return false;
  };
  window.NotflixRemote = new RemoteNavigation();
}(window, document));
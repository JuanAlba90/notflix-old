(function (window, document) {
  "use strict";

  function RemoteNavigation() {
    this.items = [];
    this.index = 0;
  }

  RemoteNavigation.prototype.refresh = function () {
    var nodes = document.querySelectorAll(".view.active button, .view.active input, .view.active textarea, #main-nav button");
    var next = [];
    var active = document.activeElement;
    var i;

    for (i = 0; i < nodes.length; i += 1) {
      if (!nodes[i].disabled && nodes[i].offsetParent !== null) {
        next.push(nodes[i]);
      }
    }

    this.items = next;
    if (active) {
      for (i = 0; i < this.items.length; i += 1) {
        if (this.items[i] === active) {
          this.index = i;
          return;
        }
      }
    }
    if (this.index >= this.items.length) { this.index = 0; }
  };

  RemoteNavigation.prototype.focusCurrent = function () {
    if (this.items.length && this.items[this.index]) {
      this.items[this.index].focus();
    }
  };

  RemoteNavigation.prototype.move = function (direction) {
    this.refresh();
    if (!this.items.length) { return; }

    this.index = direction === "next" ?
      (this.index + 1) % this.items.length :
      (this.index - 1 + this.items.length) % this.items.length;

    this.focusCurrent();
  };

  RemoteNavigation.prototype.handleKey = function (event) {
    var key = event.keyCode || event.which;
    var target = event.target || document.activeElement;
    var isTextEntry = target && (
      target.tagName === "INPUT" ||
      target.tagName === "TEXTAREA" ||
      target.isContentEditable
    );

    // Keep left/right for caret movement while editing text.
    // Up/down always allow the user to leave a text field with the remote.
    if (isTextEntry && (key === 37 || key === 39)) {
      return false;
    }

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

    if (key === 13 && document.activeElement) {
      if (document.activeElement.tagName === "BUTTON") {
        document.activeElement.click();
        event.preventDefault();
        return true;
      }
    }

    return false;
  };

  window.NotflixRemote = new RemoteNavigation();

  // Keep the navigation index synchronized when the pointer or a script
  // changes focus, so the next remote-key press starts from the right item.
  document.addEventListener("focusin", function (event) {
    var target = event.target;
    var i;
    for (i = 0; i < window.NotflixRemote.items.length; i += 1) {
      if (window.NotflixRemote.items[i] === target) {
        window.NotflixRemote.index = i;
        return;
      }
    }
  });
}(window, document));

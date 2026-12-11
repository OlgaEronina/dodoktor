(function () {
  "use strict";

  var bar = document.querySelector("[data-fixed-menu]");
  if (!bar) return;

  var header = document.querySelector(".doctor-top, .header");
  var menuDialog = document.getElementById("menu-dialog");
  var menuTriggers = Array.prototype.slice.call(document.querySelectorAll("[data-open='menu']"));
  var frame = 0;

  function update() {
    var show = header
      ? header.getBoundingClientRect().bottom <= 0
      : window.scrollY > 120;

    bar.classList.toggle("is-visible", show);
    bar.setAttribute("aria-hidden", String(!show));

    if ("inert" in bar) {
      bar.inert = !show;
    }
  }

  function requestUpdate() {
    if (frame) return;
    frame = window.requestAnimationFrame(function () {
      frame = 0;
      update();
    });
  }

  window.addEventListener("scroll", requestUpdate, { passive: true });
  window.addEventListener("resize", requestUpdate);
  window.addEventListener("load", update);

  update();

  if (menuDialog) {
    menuTriggers.forEach(function (trigger) {
      trigger.addEventListener("click", function () {
        menuTriggers.forEach(function (item) {
          item.setAttribute("aria-expanded", "true");
        });
      });
    });

    menuDialog.addEventListener("close", function () {
      menuTriggers.forEach(function (item) {
        item.setAttribute("aria-expanded", "false");
      });
    });
  }
})();

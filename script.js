(function () {
  "use strict";

  var dialogs = Array.prototype.slice.call(document.querySelectorAll("dialog"));
  var menuDialog = document.getElementById("menu-dialog");
  var burger = document.querySelector("[data-open='menu']");

  /* ---------- Поиск в шапке ---------- */

  var header = document.querySelector(".header");
  var searchToggle = document.querySelector(".header__search--desktop");
  var searchForm = document.getElementById("header-search");
  var searchInput = searchForm ? searchForm.querySelector("input[type='search']") : null;
  var searchClose = searchForm ? searchForm.querySelector("[data-search-close]") : null;
  var searchBreakpoint = window.matchMedia("(min-width: 1400px)");

  function openSearch() {
    if (!header || !searchForm) return;

    header.classList.add("is-search-open");
    searchForm.hidden = false;

    if (searchToggle) searchToggle.setAttribute("aria-expanded", "true");

    if (searchInput) {
      searchInput.focus();
      searchInput.select();
    }
  }

  function closeSearch(restoreFocus) {
    if (!header || !searchForm) return;

    var wasOpen = header.classList.contains("is-search-open");
    header.classList.remove("is-search-open");
    searchForm.hidden = true;

    if (searchToggle) searchToggle.setAttribute("aria-expanded", "false");
    if (wasOpen && restoreFocus && searchToggle) searchToggle.focus();
  }

  if (searchToggle) {
    searchToggle.addEventListener("click", function () {
      if (!searchBreakpoint.matches) return;
      openSearch();
    });
  }

  if (searchClose) {
    searchClose.addEventListener("click", function () {
      closeSearch(true);
    });
  }

  if (searchInput) {
    searchInput.addEventListener("keydown", function (event) {
      if (event.key === "Escape") {
        event.preventDefault();
        closeSearch(true);
      }
    });
  }

  if (searchForm) {
    searchForm.addEventListener("submit", function (event) {
      event.preventDefault();

      var query = searchInput ? searchInput.value.trim() : "";
      if (!query) {
        if (searchInput) searchInput.focus();
        return;
      }

      // Ссылка вместо перехода формы: так презентация может перехватить
      // внешний адрес и показать предупреждение, не уводя со страницы.
      var link = document.createElement("a");
      link.href = "https://dodoktor.com/?s=" + encodeURIComponent(query);
      link.rel = "noopener";
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
    });
  }

  searchBreakpoint.addEventListener("change", function (event) {
    if (!event.matches) closeSearch(false);
  });

  /* ---------- Видео зуба ---------- */

  var toothBox = document.querySelector(".hero__tooth");
  var toothVideo = document.querySelector(".hero__tooth-video");
  var toothBreakpoint = window.matchMedia("(min-width: 900px)");
  var reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
  var toothVideoLoaded = false;

  function syncToothVideo() {
    if (!toothVideo) return;

    var enabled = toothBreakpoint.matches && !reducedMotion.matches;

    if (enabled) {
      if (!toothVideoLoaded) {
        var source = document.createElement("source");
        source.src = toothVideo.getAttribute("data-src");
        source.type = "video/mp4";
        source.addEventListener("error", function () {
          toothVideo.hidden = true;
          if (toothBox) toothBox.classList.remove("is-video-ready");
        });
        toothVideo.appendChild(source);
        toothVideo.load();
        toothVideoLoaded = true;
      }

      toothVideo.hidden = false;
      var playback = toothVideo.play();
      if (playback && typeof playback.catch === "function") playback.catch(function () {});
    } else {
      toothVideo.pause();
      toothVideo.hidden = true;
      if (toothBox) toothBox.classList.remove("is-video-ready");
    }
  }

  if (toothVideo) {
    toothVideo.addEventListener("playing", function () {
      if (toothBox) toothBox.classList.add("is-video-ready");
    });

    toothVideo.addEventListener("error", function () {
      toothVideo.hidden = true;
      if (toothBox) toothBox.classList.remove("is-video-ready");
    });

    syncToothVideo();
    toothBreakpoint.addEventListener("change", syncToothVideo);
    reducedMotion.addEventListener("change", syncToothVideo);
  }

  /* ---------- Диалоги ---------- */

  function syncScrollLock() {
    document.body.classList.toggle("is-locked", Boolean(document.querySelector("dialog[open]")));
  }

  function openDialog(name) {
    var dialog = document.getElementById(name + "-dialog");
    if (!dialog) return;

    closeSearch(false);

    // Не наслаиваем модальные окна друг на друга
    dialogs.forEach(function (item) {
      if (item.open) item.close();
    });

    if (typeof dialog.showModal === "function") {
      dialog.showModal();
    } else {
      dialog.setAttribute("open", "");
    }

    if (name === "menu" && burger) {
      burger.setAttribute("aria-expanded", "true");
    }

    syncScrollLock();
  }

  function closeDialog(dialog) {
    if (!dialog || !dialog.open) return;
    dialog.close();
  }

  document.addEventListener("click", function (event) {
    var opener = event.target.closest("[data-open]");
    if (opener) {
      event.preventDefault();
      openDialog(opener.getAttribute("data-open"));
      return;
    }

    var closer = event.target.closest("[data-close]");
    if (closer) {
      event.preventDefault();
      closeDialog(closer.closest("dialog"));
    }
  });

  dialogs.forEach(function (dialog) {
    dialog.addEventListener("click", function (event) {
      // Клик по подложке (сам <dialog>), а не по контенту
      if (event.target === dialog) {
        closeDialog(dialog);
      }
    });

    dialog.addEventListener("close", function () {
      syncScrollLock();

      if (dialog === menuDialog && burger) {
        burger.setAttribute("aria-expanded", "false");
      }

      resetDialog(dialog);
    });
  });

  menuDialog.querySelectorAll("a").forEach(function (link) {
    link.addEventListener("click", function () {
      menuDialog.close();
    });
  });

  /* ---------- Формы ---------- */

  function resetDialog(dialog) {
    var form = dialog.querySelector("form");
    var success = dialog.querySelector(".dialog__success");
    if (!form || !success) return;

    form.reset();
    form.hidden = false;
    success.hidden = true;

    var lead = dialog.querySelector(".dialog__lead");
    if (lead) lead.hidden = false;

    var phone = form.querySelector("input[type='tel']");
    if (phone) phone.setCustomValidity("");
  }

  function normalizePhone(value) {
    return value.replace(/[^\d]/g, "");
  }

  ["booking-form", "callback-form"].forEach(function (id) {
    var form = document.getElementById(id);
    if (!form) return;

    var phone = form.querySelector("input[type='tel']");
    var success = form.parentElement.querySelector(".dialog__success");

    if (phone) {
      phone.addEventListener("input", function () {
        phone.setCustomValidity("");
      });
    }

    form.addEventListener("submit", function (event) {
      event.preventDefault();

      if (phone) {
        var digits = normalizePhone(phone.value);
        phone.setCustomValidity(
          digits.length < 10 || digits.length > 15 ? "Введите телефон в формате +7 (___) ___-__-__" : ""
        );
      }

      if (!form.reportValidity()) return;

      form.hidden = true;
      if (success) success.hidden = false;
      var lead = form.parentElement.querySelector(".dialog__lead");
      if (lead) lead.hidden = true;

      var firstAction = success && success.querySelector("button");
      if (firstAction) firstAction.focus();
    });
  });

  /* ---------- Меню на десктопе ---------- */

  var desktop = window.matchMedia("(min-width: 1800px)");
  desktop.addEventListener("change", function (event) {
    if (event.matches && menuDialog.open) menuDialog.close();
  });
})();

(function () {
  "use strict";

  var config = window.PRESENTATION_CONFIG || {};
  var projectTitle = config.title || "Презентация";
  var projectSubtitle = config.subtitle || "Дизайн-концепция";
  var projectYear = config.year || new Date().getFullYear();
  var pages = normalizePages(config.pages);
  var storeKey = "presentation:" + projectTitle + ":state";

  var catalogList = document.getElementById("catalog-list");
  var catalogCount = document.getElementById("catalog-count");
  var pageTitleEl = document.getElementById("page-title");
  var frame = document.getElementById("frame");
  var frameWrap = document.getElementById("frame-wrap");
  var loadingEl = document.getElementById("state-loading");
  var errorEl = document.getElementById("state-error");
  var unavailableEl = document.getElementById("state-unavailable");
  var toastEl = document.getElementById("toast");
  var retryBtn = document.getElementById("retry-btn");
  var desktopBtn = document.getElementById("desktop-btn");
  var reloadBtn = document.getElementById("reload-btn");
  var modeButtons = Array.prototype.slice.call(document.querySelectorAll("[data-mode]"));

  var currentPage = null;
  var mode = "desktop";
  var loadedSrc = null;
  var pending = null;
  var loaderTimer = null;
  var timeoutTimer = null;
  var toastTimer = null;
  var catalogButtons = [];

  document.getElementById("project-title").textContent = projectTitle;
  document.getElementById("project-subtitle").textContent = projectSubtitle;
  document.getElementById("project-year").textContent = projectYear;
  document.title = projectTitle + " — презентация";

  renderCatalog();

  if (!pages.length) {
    catalogCount.textContent = "0 страниц";
    pageTitleEl.textContent = "Нет страниц";
    errorEl.querySelector(".state__title").textContent = "В каталоге пока нет страниц";
    errorEl.querySelector(".state__text").textContent =
      "Добавьте готовые страницы в presentation.config.js.";
    retryBtn.hidden = true;
    modeButtons.forEach(function (button) {
      button.disabled = true;
    });
    reloadBtn.disabled = true;
    showOnly("error");
    return;
  }

  var stored = readState();
  var fromHash = parseHash();
  var initialPage = fromHash ? pageById(fromHash.page) : null;

  if (!initialPage && stored.page) {
    initialPage = pageById(stored.page);
  }
  if (!initialPage) {
    initialPage = pages[0];
  }

  mode = fromHash && pageById(fromHash.page)
    ? fromHash.mode
    : stored.mode === "mobile"
      ? "mobile"
      : "desktop";

  currentPage = initialPage;
  applyModeUI();
  updateHeader();
  updateActiveItem();
  persist();
  updateHash();

  frame.addEventListener("load", onFrameLoad);

  openCurrent(true);

  modeButtons.forEach(function (button) {
    button.addEventListener("click", function () {
      setMode(button.getAttribute("data-mode"));
    });
  });

  reloadBtn.addEventListener("click", function () {
    openCurrent(true);
  });

  retryBtn.addEventListener("click", function () {
    openCurrent(true);
  });

  desktopBtn.addEventListener("click", function () {
    setMode("desktop");
  });

  catalogList.addEventListener("keydown", function (event) {
    var keys = ["ArrowDown", "ArrowUp", "ArrowRight", "ArrowLeft", "Home", "End"];
    if (keys.indexOf(event.key) === -1) return;

    var index = catalogButtons.indexOf(document.activeElement);
    if (index === -1) return;

    event.preventDefault();

    if (event.key === "Home") {
      index = 0;
    } else if (event.key === "End") {
      index = catalogButtons.length - 1;
    } else if (event.key === "ArrowDown" || event.key === "ArrowRight") {
      index = (index + 1) % catalogButtons.length;
    } else {
      index = (index - 1 + catalogButtons.length) % catalogButtons.length;
    }

    catalogButtons[index].focus();
  });

  window.addEventListener("hashchange", function () {
    var state = parseHash();
    if (!state) return;

    var page = pageById(state.page);
    if (!page) return;

    if (page !== currentPage) {
      selectPage(page.id);
    }
    if (state.mode !== mode) {
      setMode(state.mode);
    }
  });

  /* Pages */

  function normalizePages(rawPages) {
    if (!Array.isArray(rawPages)) return [];

    var seen = {};

    return rawPages
      .filter(function (page) {
        if (!page || typeof page !== "object") return false;
        if (!page.id || !page.title || !page.desktopPath) return false;
        if (seen[page.id]) return false;
        seen[page.id] = true;
        return true;
      })
      .map(function (page) {
        var mobileMode = page.mobileMode;

        if (mobileMode !== "responsive" && mobileMode !== "separate" && mobileMode !== "unavailable") {
          mobileMode = "responsive";
        }

        var mobilePath = page.mobilePath ? String(page.mobilePath) : null;

        if (mobileMode === "separate" && !mobilePath) {
          mobileMode = "responsive";
        }

        return {
          id: String(page.id),
          title: String(page.title),
          desktopPath: String(page.desktopPath),
          mobilePath: mobilePath,
          mobileMode: mobileMode,
        };
      });
  }

  function pageById(id) {
    for (var i = 0; i < pages.length; i++) {
      if (pages[i].id === id) return pages[i];
    }
    return null;
  }

  function resolveSrc(page, viewMode) {
    if (viewMode === "mobile") {
      if (page.mobileMode === "unavailable") return null;
      if (page.mobileMode === "separate" && page.mobilePath) return page.mobilePath;
    }
    return page.desktopPath;
  }

  function findPageByUrl(href, preferredPage) {
    var url;

    try {
      url = new URL(href);
    } catch (error) {
      return null;
    }

    if (preferredPage && pageMatchesUrl(preferredPage, url)) {
      return preferredPage;
    }

    for (var i = 0; i < pages.length; i++) {
      if (pageMatchesUrl(pages[i], url)) {
        return pages[i];
      }
    }

    return null;
  }

  function pageMatchesUrl(page, url) {
    var candidates = [page.desktopPath, page.mobilePath];

    for (var i = 0; i < candidates.length; i++) {
      if (!candidates[i]) continue;

      try {
        var candidate = new URL(candidates[i], window.location.href);

        if (candidate.origin !== url.origin) continue;
        if (candidate.pathname !== url.pathname) continue;
        if (candidate.search && url.search.indexOf(candidate.search) === -1) continue;

        return true;
      } catch (error) {
        /* ignore malformed paths */
      }
    }

    return false;
  }

  /* Catalog */

  function renderCatalog() {
    catalogList.innerHTML = "";
    catalogButtons = [];

    pages.forEach(function (page) {
      var item = document.createElement("li");
      var button = document.createElement("button");

      button.type = "button";
      button.className = "catalog__item";
      button.setAttribute("data-page-id", page.id);
      button.textContent = page.title;
      button.addEventListener("click", function () {
        selectPage(page.id);
      });

      item.appendChild(button);
      catalogList.appendChild(item);
      catalogButtons.push(button);
    });

    catalogCount.textContent = pages.length + " " + plural(pages.length, "страница", "страницы", "страниц");
  }

  function plural(number, one, few, many) {
    var lastTwo = number % 100;
    var last = number % 10;

    if (last === 1 && lastTwo !== 11) return one;
    if (last >= 2 && last <= 4 && (lastTwo < 12 || lastTwo > 14)) return few;
    return many;
  }

  function selectPage(id, options) {
    var page = pageById(id);
    if (!page) return;

    options = options || {};
    var changed = page !== currentPage;

    currentPage = page;
    updateHeader();
    updateActiveItem();
    persist();
    updateHash();

    if (changed || options.force) {
      resetFrameScroll();
      openCurrent(Boolean(options.force));
    }
  }

  function updateActiveItem() {
    if (!currentPage) return;

    catalogButtons.forEach(function (button) {
      if (button.getAttribute("data-page-id") === currentPage.id) {
        button.setAttribute("aria-current", "page");
      } else {
        button.removeAttribute("aria-current");
      }
    });
  }

  function updateHeader() {
    if (!currentPage) return;

    pageTitleEl.textContent = currentPage.title;
    frame.title = "Просмотр страницы «" + currentPage.title + "» — " + projectTitle;
    document.title = currentPage.title + " — " + projectTitle;
  }

  /* View mode */

  function setMode(nextMode) {
    if (nextMode !== "desktop" && nextMode !== "mobile") return;
    if (nextMode === mode) return;

    mode = nextMode;
    applyModeUI();
    resetFrameScroll();
    persist();
    updateHash();
    openCurrent(false);
  }

  function applyModeUI() {
    modeButtons.forEach(function (button) {
      var active = button.getAttribute("data-mode") === mode;
      button.setAttribute("aria-pressed", String(active));
    });

    frameWrap.classList.toggle("is-mobile", mode === "mobile");
  }

  /* Frame loading */

  function openCurrent(force) {
    if (!currentPage) return;

    var src = resolveSrc(currentPage, mode);

    if (src === null) {
      cancelPending();
      showOnly("unavailable");
      return;
    }

    showOnly(null);
    loadFrame(src, Boolean(force));
  }

  function loadFrame(src, force) {
    if (!force && loadedSrc === src) {
      showOnly(null);
      return;
    }

    pending = { src: src };
    loadedSrc = null;
    clearLoadTimers();

    loaderTimer = window.setTimeout(function () {
      if (pending) showOnly("loading");
    }, 180);

    timeoutTimer = window.setTimeout(function () {
      if (pending) showOnly("error");
    }, 15000);

    frame.src = force ? withCacheBust(src) : src;
  }

  function onFrameLoad() {
    if (!pending) return;

    loadedSrc = pending.src;
    pending = null;
    clearLoadTimers();
    showOnly(null);
    attachFrameHooks();
    preloadFrameImages();
    syncFromFrame();
  }

  /* The presentation is scrolled as one long page, so load every image at
     once and avoid empty frames below the fold waiting for lazy loading. */
  function preloadFrameImages() {
    var doc;

    try {
      doc = frame.contentDocument;
    } catch (error) {
      return;
    }

    if (!doc) return;

    Array.prototype.forEach.call(doc.images, function (img) {
      if (img.loading === "lazy") img.loading = "eager";
    });
  }

  function withCacheBust(src) {
    var hashIndex = src.indexOf("#");
    var path = hashIndex === -1 ? src : src.slice(0, hashIndex);
    var hash = hashIndex === -1 ? "" : src.slice(hashIndex);
    var separator = path.indexOf("?") === -1 ? "?" : "&";

    return path + separator + "reload=" + Date.now() + hash;
  }

  function clearLoadTimers() {
    window.clearTimeout(loaderTimer);
    window.clearTimeout(timeoutTimer);
    loaderTimer = null;
    timeoutTimer = null;
  }

  function cancelPending() {
    pending = null;
    clearLoadTimers();
  }

  function showOnly(state) {
    loadingEl.hidden = state !== "loading";
    errorEl.hidden = state !== "error";
    unavailableEl.hidden = state !== "unavailable";

    frameWrap.classList.toggle(
      "is-hidden",
      state === "error" || state === "unavailable"
    );
  }

  /* Frame interactions */

  function attachFrameHooks() {
    var doc;

    try {
      doc = frame.contentDocument;
    } catch (error) {
      return;
    }

    if (!doc) return;

    doc.addEventListener("click", onFrameClick, true);
  }

  function resetFrameScroll() {
    try {
      if (frame.contentWindow) frame.contentWindow.scrollTo(0, 0);
    } catch (error) {
      /* cross-origin document */
    }
  }

  function onFrameClick(event) {
    if (event.defaultPrevented || event.button !== 0) return;
    if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;

    var target = event.target;
    var link = target && target.closest ? target.closest("a[href]") : null;
    if (!link) return;

    if (link.target === "_blank") return;
    if (link.hasAttribute("download")) return;

    var href = link.getAttribute("href");
    if (!href) return;
    if (href.charAt(0) === "#") return;
    if (/^(tel:|mailto:|sms:)/i.test(href)) return;

    var url;

    try {
      url = new URL(href, frame.contentWindow.location.href);
    } catch (error) {
      return;
    }

    if (url.protocol !== "http:" && url.protocol !== "https:" && url.protocol !== "file:") {
      return;
    }

    var page = findPageByUrl(url.href, currentPage);

    if (page) {
      event.preventDefault();
      if (page !== currentPage) selectPage(page.id);
      return;
    }

    event.preventDefault();
    showToast("Это ссылка на действующий сайт — в концепте она не открывается.");
  }

  function syncFromFrame() {
    var href;

    try {
      href = frame.contentWindow.location.href;
    } catch (error) {
      return;
    }

    if (!href || href.indexOf("about:blank") === 0) return;

    var page = findPageByUrl(href, currentPage);
    if (!page || page === currentPage) return;

    currentPage = page;
    updateHeader();
    updateActiveItem();
    persist();
    updateHash();
  }

  function showToast(message) {
    toastEl.textContent = message;
    toastEl.hidden = false;

    window.clearTimeout(toastTimer);
    toastTimer = window.setTimeout(function () {
      toastEl.hidden = true;
    }, 3400);
  }

  /* Persistence */

  function readState() {
    try {
      var raw = window.localStorage.getItem(storeKey);
      if (!raw) return {};

      var data = JSON.parse(raw);
      return data && typeof data === "object" ? data : {};
    } catch (error) {
      return {};
    }
  }

  function persist() {
    try {
      window.localStorage.setItem(
        storeKey,
        JSON.stringify({
          page: currentPage ? currentPage.id : null,
          mode: mode,
        })
      );
    } catch (error) {
      /* storage may be unavailable, for example on file:// */
    }
  }

  function parseHash() {
    var raw = window.location.hash.replace(/^#\/?/, "");
    if (!raw) return null;

    var parts = raw.split("/");
    var id;

    try {
      id = decodeURIComponent(parts[0]);
    } catch (error) {
      id = parts[0];
    }

    if (!id) return null;

    return {
      page: id,
      mode: parts[1] === "mobile" ? "mobile" : "desktop",
    };
  }

  function updateHash() {
    if (!currentPage) return;

    var hash = "#" + encodeURIComponent(currentPage.id) + (mode === "mobile" ? "/mobile" : "");
    if (window.location.hash === hash) return;

    try {
      window.history.replaceState(null, "", hash);
    } catch (error) {
      window.location.hash = hash;
    }
  }
})();

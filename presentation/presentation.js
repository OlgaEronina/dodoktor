(function () {
  "use strict";

  var config = window.PRESENTATION_CONFIG || {};
  var projectTitle = config.title || "Презентация";
  var projectSubtitle = config.subtitle || "Дизайн-концепция";
  var projectYear = config.year || new Date().getFullYear();

  var NOTE_TAGS = {
    "new": "Новое",
    "change": "Переделано",
    "why": "Причина",
    "detail": "Деталь"
  };

  var NOTES_STYLE_ID = "dd-notes-style";
  var NOTES_LAYER_ID = "dd-notes-layer";
  var NOTES_WIDTH_DEFAULT = 324;
  var NOTES_WIDTH_MIN = 280;
  var NOTES_WIDTH_MAX = 560;
  var NOTES_WORKSPACE_MIN = 520;
  var ICON_PENCIL = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 20h9"></path><path d="M16.5 3.5a2.12 2.12 0 0 1 3 3L7 19l-4 1 1-4Z"></path></svg>';
  var ICON_X = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M6 6l12 12M18 6 6 18"></path></svg>';
  var ICON_REPLY = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M21 11.5a8.38 8.38 0 0 1-.9 3.8 8.5 8.5 0 0 1-7.6 4.7 8.38 8.38 0 0 1-3.8-.9L3 21l1.9-5.7a8.38 8.38 0 0 1-.9-3.8 8.5 8.5 0 0 1 4.7-7.6 8.38 8.38 0 0 1 3.8-.9h.5a8.48 8.48 0 0 1 8 8v.5Z"></path></svg>';
  var REPLY_AUTHOR = "Заказчик";

  var pages = normalizePages(config.pages);
  var configNoteIds = {};
  var storeKey = "presentation:" + projectTitle + ":state";
  var notesStoreKey = "presentation:" + projectTitle + ":notes";

  pages.forEach(function (page) {
    configNoteIds[page.id] = page.annotations.map(function (note) {
      return note.id;
    });
  });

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

  var notesBtn = document.getElementById("notes-btn");
  var notesCount = document.getElementById("notes-count");
  var notesPanel = document.getElementById("notes-panel");
  var notesSummary = document.getElementById("notes-summary");
  var notesList = document.getElementById("notes-list");
  var notesFoot = document.getElementById("notes-foot");
  var notesClose = document.getElementById("notes-close");
  var notesOpenBtn = document.getElementById("notes-open");
  var notesOpenCount = document.getElementById("notes-open-count");
  var notesTourBtn = document.getElementById("notes-tour-btn");
  var notesTourEl = document.getElementById("notes-tour");
  var notesTourProgress = document.getElementById("notes-tour-progress");
  var notesTourTag = document.getElementById("notes-tour-tag");
  var notesTourTitle = document.getElementById("notes-tour-title");
  var notesTourText = document.getElementById("notes-tour-text");
  var notesTourPrev = document.getElementById("notes-tour-prev");
  var notesTourNext = document.getElementById("notes-tour-next");
  var notesTourExit = document.getElementById("notes-tour-exit");
  var notesAddBtn = document.getElementById("notes-add-btn");
  var notesResize = document.getElementById("notes-resize");
  var notesPickerEl = document.getElementById("notes-picker");
  var notesPickerCancel = document.getElementById("notes-picker-cancel");
  var notesEditorEl = document.getElementById("notes-editor");
  var notesEditorEyebrow = document.getElementById("notes-editor-eyebrow");
  var notesEditorHeading = document.getElementById("notes-editor-heading");
  var notesEditorTag = document.getElementById("notes-editor-tag");
  var notesEditorTitleInput = document.getElementById("notes-editor-title");
  var notesEditorTextInput = document.getElementById("notes-editor-text");
  var notesEditorError = document.getElementById("notes-editor-error");
  var notesEditorCancel = document.getElementById("notes-editor-cancel");
  var notesEditorDelete = document.getElementById("notes-editor-delete");
  var appEl = document.querySelector(".app");

  var currentPage = null;
  var mode = "desktop";
  var loadedSrc = null;
  var pending = null;
  var loaderTimer = null;
  var timeoutTimer = null;
  var toastTimer = null;
  var catalogButtons = [];

  var notesOpen = false;
  var notesPanelOpen = true;
  var notesActiveId = null;
  var notesTourIndex = -1;
  var notesFrame = null;
  var notesRaf = 0;
  var notesScrollRaf = 0;
  var notesRenderedPage = null;
  var noteCards = {};
  var notesPicking = false;
  var notesPickEl = null;
  var pickDoc = null;
  var notesEditor = null;
  var notesPopover = null;
  var notesScrollAnim = null;
  var notesAutoTabSwitch = false;
  var notesPanelWidth = NOTES_WIDTH_DEFAULT;
  var notesResizeDrag = null;
  var notesReplyNoteId = null;
  var replyDeleteConfirmId = null;
  var replyDeleteTimer = null;

  applyStoredAnnotations();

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
  notesPanelWidth = normalizeNotesWidth(stored.notesWidth);
  applyNotesWidth();

  var fromHash = parseHash();
  var initialPage = fromHash ? pageById(fromHash.page) : null;

  notesOpen = stored.notes === true;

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
  syncNotesUI();
  persist();
  updateHash();

  frame.addEventListener("load", onFrameLoad);

  openCurrent(true);

  modeButtons.forEach(function (button) {
    button.addEventListener("click", function () {
      setMode(button.getAttribute("data-mode"));
    });
  });

  if (notesBtn) {
    notesBtn.addEventListener("click", function () {
      setNotesOpen(!notesOpen);
    });
  }

  if (notesClose) {
    notesClose.addEventListener("click", function () {
      setNotesPanelOpen(false, { focus: true });
    });
  }

  if (notesOpenBtn) {
    notesOpenBtn.addEventListener("click", function () {
      setNotesPanelOpen(true, { focus: true });
    });
  }

  if (notesTourBtn) {
    notesTourBtn.addEventListener("click", startTour);
  }

  if (notesTourPrev) {
    notesTourPrev.addEventListener("click", function () {
      tourStep(-1);
    });
  }

  if (notesTourNext) {
    notesTourNext.addEventListener("click", function () {
      tourStep(1);
    });
  }

  if (notesTourExit) {
    notesTourExit.addEventListener("click", endTour);
  }

  if (notesAddBtn) {
    notesAddBtn.addEventListener("click", startPick);
  }

  if (notesPickerCancel) {
    notesPickerCancel.addEventListener("click", cancelPick);
  }

  if (notesEditorTag) {
    Object.keys(NOTE_TAGS).forEach(function (tagKey) {
      var option = document.createElement("option");
      option.value = tagKey;
      option.textContent = NOTE_TAGS[tagKey];
      notesEditorTag.appendChild(option);
    });
  }

  if (notesEditorEl) {
    notesEditorEl.addEventListener("submit", onEditorSubmit);
  }

  if (notesEditorCancel) {
    notesEditorCancel.addEventListener("click", function () {
      closeNoteEditor({ focus: true });
    });
  }

  if (notesEditorDelete) {
    notesEditorDelete.addEventListener("click", onEditorDeleteClick);
  }

  if (notesEditorTitleInput) {
    notesEditorTitleInput.addEventListener("input", hideEditorError);
  }

  if (notesEditorTextInput) {
    notesEditorTextInput.addEventListener("input", hideEditorError);
  }

  if (notesResize) {
    notesResize.addEventListener("pointerdown", onNotesResizePointerDown);
    notesResize.addEventListener("keydown", onNotesResizeKeydown);
    notesResize.addEventListener("dblclick", function () {
      setNotesPanelWidth(NOTES_WIDTH_DEFAULT, true);
    });

    window.addEventListener("pointermove", onNotesResizePointerMove);
    window.addEventListener("pointerup", endNotesResize);
    window.addEventListener("pointercancel", endNotesResize);
  }

  window.addEventListener("resize", applyNotesWidth);
  document.addEventListener("keydown", onNotesKeydown);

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
          annotations: normalizeAnnotations(page.annotations),
        };
      });
  }

  function normalizeAnnotations(rawAnnotations) {
    if (!Array.isArray(rawAnnotations)) return [];

    var seen = {};

    return rawAnnotations
      .filter(function (note) {
        if (!note || typeof note !== "object") return false;
        if (!note.id || !note.selector || !note.title || !note.text) return false;
        if (seen[note.id]) return false;
        seen[note.id] = true;
        return true;
      })
      .map(function (note) {
        var title = String(note.title);
        var text = String(note.text);
        var tag = NOTE_TAGS[note.tag] ? String(note.tag) : "change";

        return {
          id: String(note.id),
          selector: String(note.selector),
          title: title,
          text: text,
          tag: tag,
          tab: note.tab ? String(note.tab) : null,
          tabLabel: note.tabLabel ? String(note.tabLabel) : null,
          custom: false,
          origin: { title: title, text: text, tag: tag },
          replies: [],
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
      var label = document.createElement("span");

      button.type = "button";
      button.className = "catalog__item";
      button.setAttribute("data-page-id", page.id);
      label.className = "catalog__label";
      label.textContent = page.title;
      button.appendChild(label);

      var badge = document.createElement("span");
      badge.className = "catalog__badge";
      badge.textContent = String(page.annotations.length);
      badge.title = "Комментариев: " + page.annotations.length;
      badge.hidden = !page.annotations.length;
      button.appendChild(badge);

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

    if (changed) {
      notesActiveId = null;
      notesTourIndex = -1;
      cancelFrameScroll();
      abortNotesDrafts();
      resetTourView();
    }

    currentPage = page;
    updateHeader();
    updateActiveItem();
    syncNotesUI();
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
    notesActiveId = null;
    notesTourIndex = -1;
    cancelFrameScroll();
    abortNotesDrafts();
    resetTourView();
    applyModeUI();
    syncNotesUI();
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
    syncAnnotationsToFrame();
    maybeShowNotesHint();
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
    cancelFrameScroll();

    try {
      if (frame.contentWindow) frame.contentWindow.scrollTo(0, 0);
    } catch (error) {
      /* cross-origin document */
    }
  }

  function onFrameClick(event) {
    if (event.defaultPrevented || event.button !== 0) return;
    if (notesPicking) return;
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
    syncNotesUI();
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

  /* Annotations */

  var NOTES_CSS = [
    "#" + NOTES_LAYER_ID + "{position:absolute;left:0;top:0;width:0;height:0;z-index:2147481000;pointer-events:none;}",
    "#" + NOTES_LAYER_ID + "[hidden]{display:none;}",
    "html.dd-notes-active,html.dd-notes-active body{overflow-x:hidden;overflow-x:clip;}",
    "html.dd-notes-picking,html.dd-notes-picking *{cursor:crosshair !important;}",
    ".dd-notes-box{position:absolute;z-index:1;border:1.5px dashed rgba(47,111,237,0.72);box-shadow:0 0 0 1px rgba(255,255,255,0.55);pointer-events:none;transition:box-shadow 0.18s ease,border-color 0.18s ease;}",
    ".dd-notes-box.is-active{z-index:1;border-style:solid;border-color:#2f6fed;box-shadow:0 0 0 4px rgba(47,111,237,0.18),0 0 0 9999px rgba(10,16,28,0.45);}",
    ".dd-notes-box.dd-notes-pickbox{z-index:5;border:2px solid #2f6fed;background:rgba(47,111,237,0.08);box-shadow:0 0 0 4px rgba(47,111,237,0.2);}",
    ".dd-notes-marker{position:absolute;z-index:3;display:grid;place-items:center;width:24px;height:24px;margin:0;padding:0;border:0;border-radius:50%;background:#2f6fed;color:#ffffff;font:600 11px/1 'Segoe UI',system-ui,-apple-system,sans-serif;box-shadow:0 2px 8px rgba(10,20,40,0.35),0 0 0 2px #ffffff;cursor:pointer;pointer-events:auto;transform:translate(-50%,-50%);transition:transform 0.15s ease,background-color 0.15s ease;}",
    ".dd-notes-marker:hover{background:#1b4bc4;transform:translate(-50%,-50%) scale(1.12);}",
    ".dd-notes-marker.is-active{background:#0f3ba8;transform:translate(-50%,-50%) scale(1.18);box-shadow:0 0 0 4px rgba(47,111,237,0.28),0 3px 10px rgba(10,20,40,0.4);}",
    ".dd-notes-marker.is-offscreen{display:none;}",
    ".dd-notes-pop{position:absolute;z-index:6;box-sizing:border-box;width:300px;max-width:calc(100vw - 24px);padding:14px 14px 13px;border:1px solid rgba(16,24,40,0.1);border-radius:12px;background:#ffffff;color:#17191f;font:400 13px/1.45 'Segoe UI',system-ui,-apple-system,BlinkMacSystemFont,Arial,sans-serif;font-style:normal;letter-spacing:normal;text-align:left;text-transform:none;box-shadow:0 18px 44px -16px rgba(10,16,40,0.45),0 2px 6px rgba(10,16,40,0.12);pointer-events:auto;max-height:calc(100vh - 24px);overflow-y:auto;}",
    ".dd-notes-pop *{box-sizing:border-box;}",
    ".dd-notes-pop.is-editing{border-color:rgba(47,111,237,0.35);}",
    ".dd-notes-pop__head{display:flex;align-items:center;flex-wrap:wrap;gap:6px;margin:0 0 8px;padding:0;}",
    ".dd-notes-pop__num{display:inline-grid;place-items:center;flex:none;width:22px;height:22px;border-radius:50%;background:#2f6fed;color:#ffffff;font-size:11px;font-weight:600;line-height:1;}",
    ".dd-notes-pop.is-editing .dd-notes-pop__num{background:#0f3ba8;}",
    ".dd-notes-pop__tag{display:inline-flex;align-items:center;height:19px;padding:0 7px;border-radius:5px;background:#f1f3f7;color:#59606c;font-size:10.5px;font-weight:600;line-height:1;white-space:nowrap;}",
    ".dd-notes-pop__tag--new{background:#e9f7ef;color:#1e7a46;}",
    ".dd-notes-pop__tag--change{background:#eef3ff;color:#1b4bc4;}",
    ".dd-notes-pop__tag--why{background:#fdf0f8;color:#9c2b74;}",
    ".dd-notes-pop__tag--detail{background:#f3f1fb;color:#5b4aa8;}",
    ".dd-notes-pop__tab{display:inline-flex;align-items:center;height:19px;padding:0 6px;border:1px solid #e3e5ea;border-radius:5px;color:#6b7280;font-size:10.5px;line-height:1;white-space:nowrap;}",
    ".dd-notes-pop__tools{display:inline-flex;align-items:center;gap:2px;margin-left:auto;}",
    ".dd-notes-pop__tool{display:grid;place-items:center;width:24px;height:24px;min-width:0;min-height:0;margin:0;padding:0;border:0;border-radius:6px;background:transparent;color:#6b7280;cursor:pointer;box-shadow:none;font:inherit;-webkit-appearance:none;appearance:none;}",
    ".dd-notes-pop__tool:hover{background:#eef1f6;color:#17191f;}",
    ".dd-notes-pop__tool:focus-visible{outline:2px solid #2f6fed;outline-offset:1px;}",
    ".dd-notes-pop__tool svg{display:block;width:14px;height:14px;}",
    ".dd-notes-pop__title{margin:0 0 4px;padding:0;color:#17191f;font-family:inherit;font-size:14px;font-weight:600;line-height:1.3;letter-spacing:-0.01em;}",
    ".dd-notes-pop__text{margin:0;padding:0;color:#4c535f;font-family:inherit;font-size:12.5px;line-height:1.5;white-space:pre-line;}",
    ".dd-notes-pop__title.is-placeholder,.dd-notes-pop__text.is-placeholder{color:#8a919c;font-weight:400;font-style:italic;}",
    ".dd-notes-pop__hint{margin:9px 0 0;padding:8px 0 0;border-top:1px solid #eef0f4;color:#6b7280;font-family:inherit;font-size:11px;line-height:1.4;}",
    ".dd-notes-pop__replies{display:flex;flex-direction:column;gap:7px;margin:10px 0 0;padding:9px 0 0;border-top:1px solid #eef0f4;}",
    ".dd-notes-pop__replies-title{margin:0;padding:0;color:#6b7280;font-family:inherit;font-size:10px;font-weight:600;letter-spacing:0.07em;line-height:1.3;text-transform:uppercase;}",
    ".dd-notes-pop__reply{margin:0;padding:7px 9px;border-left:2px solid #b9c9f5;border-radius:0 7px 7px 0;background:#f7f9fc;}",
    ".dd-notes-pop__reply-author{display:block;margin:0 0 2px;padding:0;color:#6b7280;font-family:inherit;font-size:10px;font-weight:600;letter-spacing:0.04em;line-height:1.3;}",
    ".dd-notes-pop__reply-text{margin:0;padding:0;color:#343a45;font-family:inherit;font-size:12px;line-height:1.45;white-space:pre-line;overflow-wrap:anywhere;}",
    "@media (prefers-reduced-motion: reduce){.dd-notes-box,.dd-notes-marker{transition:none;}}",
  ].join("\n");

  function currentNotes() {
    return currentPage && currentPage.annotations ? currentPage.annotations : [];
  }

  function notesAvailable() {
    if (!currentPage) return false;
    return resolveSrc(currentPage, mode) !== null;
  }

  function findNote(id) {
    var notes = currentNotes();

    for (var i = 0; i < notes.length; i++) {
      if (notes[i].id === id) return notes[i];
    }

    return null;
  }

  function notesDoc() {
    var doc;

    try {
      doc = frame.contentDocument;
    } catch (error) {
      return null;
    }

    if (!doc || !doc.body) return null;
    if (!doc.URL || doc.URL === "about:blank") return null;

    return doc;
  }

  function isElementVisible(el) {
    if (!el || !el.getClientRects) return false;
    if (!el.getClientRects().length) return false;

    var rect = el.getBoundingClientRect();
    if (rect.width < 1 && rect.height < 1) return false;

    var view = el.ownerDocument.defaultView;
    var style = view ? view.getComputedStyle(el) : null;

    if (style && (style.display === "none" || style.visibility === "hidden")) return false;

    return true;
  }

  function prefersReducedMotion() {
    try {
      return window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    } catch (error) {
      return false;
    }
  }

  function buildSummary(notes) {
    var counts = {};

    notes.forEach(function (note) {
      counts[note.tag] = (counts[note.tag] || 0) + 1;
    });

    var bits = [];

    if (counts["new"]) {
      bits.push(counts["new"] + " " + plural(counts["new"], "новое", "новых", "новых"));
    }
    if (counts.change) {
      bits.push(counts.change + " " + plural(counts.change, "переделанное", "переделанных", "переделанных"));
    }
    if (counts.why) {
      bits.push(counts.why + " " + plural(counts.why, "причина", "причины", "причин"));
    }
    if (counts.detail) {
      bits.push(counts.detail + " " + plural(counts.detail, "деталь", "детали", "деталей"));
    }

    return "Комментариев: " + notes.length + (bits.length ? ". " + bits.join(", ") + "." : ".");
  }

  function syncNotesUI() {
    var notes = currentNotes();
    var available = notesAvailable();
    var on = available && notesOpen;

    if (!on) {
      abortNotesDrafts();
      notesActiveId = null;
      notesTourIndex = -1;
      resetTourView();
    }

    if (notesBtn) {
      notesBtn.hidden = !available;
      notesBtn.disabled = !available;
      notesBtn.setAttribute("aria-pressed", String(on));
      notesBtn.title = on ? "Скрыть пояснения" : "Показать пояснения";
    }

    if (on && toastEl && !toastEl.hidden && toastEl.textContent.indexOf("режим «Пояснения»") !== -1) {
      window.clearTimeout(toastTimer);
      toastEl.hidden = true;
    }

    refreshNoteCounts();

    if (notesPanel) notesPanel.hidden = !(on && notesPanelOpen);
    if (notesOpenBtn) notesOpenBtn.hidden = !(on && !notesPanelOpen);
    if (appEl) appEl.classList.toggle("is-notes-open", Boolean(on && notesPanelOpen));

    if (!on) {
      hideFrameNotes();
      if (notesEditorEl) notesEditorEl.hidden = true;
      if (notesPickerEl) notesPickerEl.hidden = true;
      return;
    }

    if (notesRenderedPage !== currentPage) {
      renderNotesList();
      notesRenderedPage = currentPage;
    }

    var touring = notesTourIndex >= 0;
    var editing = Boolean(notesEditor);
    var picking = notesPicking;
    var aside = touring || editing || picking;

    if (notesEditorEl) notesEditorEl.hidden = !editing;
    if (notesPickerEl) notesPickerEl.hidden = !picking;
    if (notesTourEl) notesTourEl.hidden = !touring;
    if (notesSummary) {
      notesSummary.hidden = aside || !notes.length;
      notesSummary.textContent = buildSummary(notes);
    }
    if (notesList) notesList.hidden = aside;
    if (notesFoot) notesFoot.hidden = aside;
    if (notesTourBtn) notesTourBtn.hidden = !notes.length;

    updateNoteCards();
    showFrameNotes();
  }

  function refreshNoteCounts() {
    var notes = currentNotes();

    pages.forEach(function (page) {
      catalogButtons.forEach(function (button) {
        if (button.getAttribute("data-page-id") !== page.id) return;

        var badge = button.querySelector(".catalog__badge");
        if (!badge) return;

        badge.textContent = String(page.annotations.length);
        badge.title = "Комментариев: " + page.annotations.length;
        badge.hidden = !page.annotations.length;
      });
    });

    if (notesCount) notesCount.textContent = String(notes.length);
    if (notesOpenCount) notesOpenCount.textContent = String(notes.length);
    if (notesSummary) notesSummary.textContent = buildSummary(notes);
    if (notesTourBtn) notesTourBtn.hidden = !notes.length;
  }

  function renderNotesList() {
    if (!notesList) return;

    notesList.innerHTML = "";
    noteCards = {};

    var notes = currentNotes();

    if (!notes.length) {
      var empty = document.createElement("div");
      var emptyTitle = document.createElement("p");
      var emptyText = document.createElement("p");

      empty.className = "notes-empty";
      emptyTitle.className = "notes-empty__title";
      emptyTitle.textContent = "Пока нет комментариев";
      emptyText.className = "notes-empty__text";
      emptyText.textContent = "Нажмите «Добавить комментарий» и выберите блок на странице — он появится в списке и рядом с выделенной областью.";
      empty.appendChild(emptyTitle);
      empty.appendChild(emptyText);
      notesList.appendChild(empty);
      return;
    }

    notes.forEach(function (note, index) {
      var card = document.createElement("div");
      var select = document.createElement("button");
      var num = document.createElement("span");
      var body = document.createElement("span");
      var title = document.createElement("span");
      var text = document.createElement("span");
      var meta = document.createElement("span");
      var tag = document.createElement("span");
      var edit = document.createElement("button");

      card.className = "note-card";
      card.setAttribute("data-note-id", note.id);

      select.type = "button";
      select.className = "note-card__select";
      select.setAttribute("aria-label", "Показать комментарий " + (index + 1) + ": " + note.title);

      num.className = "note-card__num";
      num.textContent = String(index + 1);

      body.className = "note-card__body";
      title.className = "note-card__title";
      title.textContent = note.title;
      text.className = "note-card__text";
      text.textContent = note.text;

      meta.className = "note-card__meta";
      tag.className = "note-tag note-tag--" + note.tag;
      tag.textContent = NOTE_TAGS[note.tag];
      meta.appendChild(tag);

      if (note.tab) {
        var tab = document.createElement("span");
        tab.className = "note-tab";
        tab.textContent = note.tabLabel || note.tab;
        meta.appendChild(tab);
      }

      if (note.custom) {
        var own = document.createElement("span");
        own.className = "note-tab";
        own.textContent = "Моё";
        meta.appendChild(own);
      }

      body.appendChild(title);
      body.appendChild(text);
      body.appendChild(meta);

      select.appendChild(num);
      select.appendChild(body);

      select.addEventListener("click", function () {
        activateNote(note.id);
      });

      edit.type = "button";
      edit.className = "note-card__edit";
      edit.setAttribute("aria-label", "Редактировать комментарий " + (index + 1));
      edit.title = "Редактировать";
      edit.innerHTML = ICON_PENCIL;

      edit.addEventListener("click", function () {
        openNoteEditor(note.id);
      });

      var main = document.createElement("div");
      main.className = "note-card__main";
      main.appendChild(select);
      main.appendChild(edit);
      card.appendChild(main);

      var repliesWrap = document.createElement("div");
      var replies = Array.isArray(note.replies) ? note.replies : [];
      repliesWrap.className = "note-card__replies";

      replies.forEach(function (reply) {
        var replyItem = document.createElement("div");
        var replyHead = document.createElement("div");
        var replyAuthor = document.createElement("span");
        var replyText = document.createElement("p");
        var replyDelete = document.createElement("button");

        replyItem.className = "note-card__reply";
        replyItem.setAttribute("data-reply-id", reply.id);

        replyHead.className = "note-card__reply-head";
        replyAuthor.className = "note-card__reply-author";
        replyAuthor.textContent = REPLY_AUTHOR;

        replyDelete.type = "button";
        replyDelete.className = "note-card__reply-delete";
        replyDelete.setAttribute("aria-label", "Удалить ответ");
        replyDelete.title = "Удалить ответ";
        replyDelete.textContent = "×";
        replyDelete.addEventListener("click", function () {
          onReplyDeleteClick(note, reply.id, replyDelete);
        });

        replyHead.appendChild(replyAuthor);
        replyHead.appendChild(replyDelete);

        replyText.className = "note-card__reply-text";
        replyText.textContent = reply.text;

        replyItem.appendChild(replyHead);
        replyItem.appendChild(replyText);
        repliesWrap.appendChild(replyItem);
      });

      if (notesReplyNoteId === note.id) {
        var replyForm = document.createElement("form");
        var replyInput = document.createElement("textarea");
        var replyError = document.createElement("p");
        var replyActions = document.createElement("div");
        var replySubmit = document.createElement("button");
        var replyCancel = document.createElement("button");

        replyForm.className = "note-card__reply-form";
        replyForm.noValidate = true;
        replyForm.setAttribute("novalidate", "");

        replyInput.className = "note-card__reply-input";
        replyInput.rows = 2;
        replyInput.maxLength = 500;
        replyInput.placeholder = "Ответить на комментарий…";
        replyInput.setAttribute("aria-label", "Текст ответа на комментарий " + (index + 1));
        replyInput.addEventListener("input", function () {
          replyError.hidden = true;
          replyError.textContent = "";
        });

        replyError.className = "note-card__reply-error";
        replyError.setAttribute("role", "alert");
        replyError.hidden = true;

        replyActions.className = "note-card__reply-actions";

        replySubmit.type = "submit";
        replySubmit.className = "note-reply__btn";
        replySubmit.textContent = "Отправить";

        replyCancel.type = "button";
        replyCancel.className = "note-reply__btn note-reply__btn--ghost";
        replyCancel.textContent = "Отмена";
        replyCancel.addEventListener("click", function () {
          closeReplyForm({ focus: true });
        });

        replyActions.appendChild(replySubmit);
        replyActions.appendChild(replyCancel);

        replyForm.appendChild(replyInput);
        replyForm.appendChild(replyError);
        replyForm.appendChild(replyActions);
        replyForm.addEventListener("submit", function (event) {
          onReplySubmit(event, note.id);
        });

        repliesWrap.appendChild(replyForm);
      } else {
        var replyOpen = document.createElement("button");
        var replyLabel = document.createElement("span");

        replyOpen.type = "button";
        replyOpen.className = "note-card__reply-btn";
        replyOpen.setAttribute("data-reply-action", "open");
        replyOpen.innerHTML = ICON_REPLY;
        replyLabel.textContent = replies.length ? "Ответить ещё" : "Ответить";
        replyOpen.appendChild(replyLabel);
        replyOpen.addEventListener("click", function () {
          openReplyForm(note.id);
        });

        repliesWrap.appendChild(replyOpen);
      }

      card.appendChild(repliesWrap);

      noteCards[note.id] = card;
      notesList.appendChild(card);
    });
  }

  function focusEl(el) {
    if (!el || !el.focus) return;

    try {
      el.focus({ preventScroll: true });
    } catch (error) {
      try {
        el.focus();
      } catch (ignored) {
        /* ignore */
      }
    }
  }

  function focusCardControl(id, selector) {
    var card = noteCards[id];
    var control = card ? card.querySelector(selector) : null;
    if (control) focusEl(control);
  }

  function updateNoteCards() {
    Object.keys(noteCards).forEach(function (id) {
      var card = noteCards[id];
      var active = id === notesActiveId;

      card.classList.toggle("is-active", active);

      if (active) {
        card.setAttribute("aria-current", "true");
      } else {
        card.removeAttribute("aria-current");
      }
    });
  }

  function scrollCardIntoView(id) {
    var card = noteCards[id];
    if (!card || !card.scrollIntoView) return;

    try {
      card.scrollIntoView({ block: "nearest", behavior: prefersReducedMotion() ? "auto" : "smooth" });
    } catch (error) {
      card.scrollIntoView(false);
    }
  }

  function setNotesOpen(next) {
    if (next === notesOpen) return;

    notesOpen = next;

    if (next) {
      notesPanelOpen = true;
    } else {
      notesActiveId = null;
      notesTourIndex = -1;
      cancelFrameScroll();
      abortNotesDrafts();
      resetTourView();
    }

    syncNotesUI();
    syncAnnotationsToFrame();
    persist();
  }

  function setNotesPanelOpen(next, options) {
    notesPanelOpen = next;
    if (!next) abortNotesDrafts();
    syncNotesUI();

    if (next && options && options.focus && notesClose) {
      notesClose.focus();
    }

    if (!next && options && options.focus && notesOpenBtn) {
      notesOpenBtn.focus();
    }
  }

  function activateNote(id) {
    var note = findNote(id);
    if (!note) return;

    if (!notesOpen) {
      notesOpen = true;
      notesPanelOpen = true;
      syncAnnotationsToFrame();
    }

    if (!notesPanelOpen) notesPanelOpen = true;

    notesActiveId = id;
    syncNotesUI();
    syncAnnotationsToFrame();

    function focus() {
      focusNoteInFrame(note);
      scrollCardIntoView(id);
    }

    if (note.tab) {
      switchFrameTab(note.tab, focus);
    } else {
      focus();
    }

    persist();
  }

  function clearActiveNote() {
    cancelFrameScroll();
    if (!notesActiveId) return;

    notesActiveId = null;
    updateNoteCards();
    renderFrameNotes();
  }

  function switchFrameTab(name, done) {
    var doc = notesDoc();
    var tab = doc && doc.querySelector('[data-doctor-tab="' + String(name).replace(/"/g, "") + '"]');

    if (!tab || tab.getAttribute("aria-selected") === "true") {
      done();
      return;
    }

    notesAutoTabSwitch = true;

    try {
      tab.click();
    } finally {
      notesAutoTabSwitch = false;
    }

    window.setTimeout(done, 90);
  }

  function focusNoteInFrame(note) {
    var doc = notesDoc();
    if (!doc) return;

    var el = doc.querySelector(note.selector);

    if (!el || !isElementVisible(el)) {
      renderFrameNotes();
      return;
    }

    scrollElementIntoFrameView(el);
    renderFrameNotes();
  }

  function cancelFrameScroll() {
    if (!notesScrollAnim) return;

    var anim = notesScrollAnim;
    notesScrollAnim = null;

    try {
      anim.win.clearTimeout(anim.timer);
    } catch (error) {
      /* ignore */
    }
  }

  /* Manual animation instead of scrollTo({behavior:"smooth"}) because some
     embedded/headless browsers do not animate programmatic smooth scrolls. */
  function scrollElementIntoFrameView(el) {
    var doc = el.ownerDocument;
    var win = doc && doc.defaultView;
    if (!win) return;

    cancelFrameScroll();

    var rect = el.getBoundingClientRect();
    var start = win.pageYOffset || 0;
    var maxScroll = Math.max(0, doc.documentElement.scrollHeight - (win.innerHeight || 0));
    var top = Math.max(0, Math.min(rect.top + start - 120, maxScroll));
    var delta = top - start;

    if (prefersReducedMotion() || Math.abs(delta) < 2) {
      try {
        win.scrollTo(0, top);
      } catch (error) {
        /* ignore */
      }
      return;
    }

    var duration = Math.min(520, Math.max(260, Math.abs(delta) * 0.35));
    var startTime = Date.now();
    var anim = { win: win, timer: 0 };

    function step() {
      if (notesScrollAnim !== anim) return;

      var progress = Math.min(1, (Date.now() - startTime) / duration);
      var eased = 1 - Math.pow(1 - progress, 3);

      try {
        win.scrollTo(0, Math.round(start + delta * eased));
      } catch (error) {
        /* ignore */
      }

      if (progress < 1) {
        anim.timer = win.setTimeout(step, 16);
      } else {
        notesScrollAnim = null;
        updateMarkerVisibility();
      }
    }

    notesScrollAnim = anim;
    anim.timer = win.setTimeout(step, 16);
  }

  function ensureFrameNotes(doc) {
    var layer = doc.getElementById(NOTES_LAYER_ID);

    if (!doc.getElementById(NOTES_STYLE_ID)) {
      var style = doc.createElement("style");
      style.id = NOTES_STYLE_ID;
      style.textContent = NOTES_CSS;
      (doc.head || doc.documentElement).appendChild(style);
    }

    if (!layer) {
      layer = doc.createElement("div");
      layer.id = NOTES_LAYER_ID;
      layer.hidden = true;
      doc.documentElement.appendChild(layer);
    }

    if (!layer.__ddNotesBound) {
      layer.__ddNotesBound = true;

      layer.addEventListener("click", function (event) {
        var target = event.target;

        if (notesPicking || !target || !target.closest) return;

        var pop = target.closest(".dd-notes-pop");

        if (pop) {
          event.stopPropagation();

          var tool = target.closest("[data-pop-action]");
          if (!tool || notesEditor || notesTourIndex >= 0) return;

          var action = tool.getAttribute("data-pop-action");
          event.preventDefault();

          if (action === "close") {
            clearActiveNote();
          } else if (action === "edit") {
            openNoteEditor(tool.getAttribute("data-note-id"));
          } else if (action === "reply") {
            openReplyForm(tool.getAttribute("data-note-id"));
          }

          return;
        }

        var marker = target.closest(".dd-notes-marker");
        if (!marker) return;

        event.preventDefault();
        event.stopPropagation();

        if (notesTourIndex >= 0 || notesEditor || notesPicking) return;

        activateNote(marker.getAttribute("data-note-id"));
      });
    }

    return layer;
  }

  function watchFrame(doc) {
    if (doc.__ddNotesWatching) return;
    doc.__ddNotesWatching = true;

    var win = doc.defaultView;
    if (!win) return;

    function schedule() {
      scheduleFrameRender();
    }

    win.addEventListener("resize", schedule);
    win.addEventListener("load", schedule);
    win.addEventListener("scroll", scheduleMarkerVisibility, { passive: true });

    win.addEventListener("wheel", onFrameManualScroll, { passive: true });
    win.addEventListener("touchstart", onFrameManualScroll, { passive: true });

    if (win.ResizeObserver) {
      try {
        var observer = new win.ResizeObserver(schedule);
        observer.observe(doc.body);
        doc.__ddNotesObserver = observer;
      } catch (error) {
        /* ignore */
      }
    }

    Array.prototype.forEach.call(doc.images || [], function (img) {
      img.addEventListener("load", schedule);
      img.addEventListener("error", schedule);
    });

    if (doc.fonts && doc.fonts.ready && doc.fonts.ready.then) {
      doc.fonts.ready.then(schedule).catch(function () {
        /* ignore */
      });
    }

    doc.addEventListener("click", function (event) {
      var target = event.target;

      if (!notesOpen || notesPicking) return;

      var tab = target && target.closest ? target.closest("[data-doctor-tab]") : null;

      if (tab) {
        if (!notesAutoTabSwitch) {
          if (notesEditor) closeNoteEditor({ focus: false });

          if (notesActiveId && notesTourIndex < 0) {
            var activeNote = findNote(notesActiveId);

            if (activeNote && activeNote.tab && activeNote.tab !== tab.getAttribute("data-doctor-tab")) {
              notesActiveId = null;
              updateNoteCards();
            }
          }
        }

        window.setTimeout(scheduleFrameRender, 40);
        return;
      }

      if (!notesActiveId || notesTourIndex >= 0 || notesEditor) return;

      if (target && target.closest && target.closest("#" + NOTES_LAYER_ID + ",#" + NOTES_STYLE_ID)) return;

      var marker = target && target.closest ? target.closest(".dd-notes-marker") : null;
      if (marker) return;

      clearActiveNote();
    }, false);

    doc.addEventListener("keydown", function (event) {
      onNotesKeydown(event, true);
    }, true);
  }

  function scheduleFrameRender() {
    if (!notesOpen || notesRaf) return;

    notesRaf = window.requestAnimationFrame(function () {
      notesRaf = 0;
      if (notesOpen) renderFrameNotes();
    });
  }

  function scheduleMarkerVisibility() {
    if (!notesOpen || notesScrollRaf) return;

    notesScrollRaf = window.requestAnimationFrame(function () {
      notesScrollRaf = 0;
      updateMarkerVisibility();
    });
  }

  function updateMarkerVisibility() {
    var doc = notesFrame || notesDoc();
    if (!doc) return;

    var layer = doc.getElementById(NOTES_LAYER_ID);
    var win = doc.defaultView;

    if (!layer || !win) return;

    var top = win.pageYOffset || 0;
    var bottom = top + (win.innerHeight || 0);

    Array.prototype.forEach.call(layer.querySelectorAll(".dd-notes-marker"), function (marker) {
      var y = marker.__ddY;

      if (typeof y !== "number") return;

      marker.classList.toggle("is-offscreen", y < top + 12 || y > bottom - 12);
    });

    updateNotesPopoverPosition();
  }

  function onFrameManualScroll() {
    if (!notesOpen || notesPicking) return;

    if (notesScrollAnim) cancelFrameScroll();

    if (notesTourIndex >= 0) {
      endTour();
      return;
    }

    if (notesEditor) return;

    if (notesActiveId) clearActiveNote();
  }

  function syncAnnotationsToFrame() {
    var doc = notesDoc();
    if (!doc) return;

    notesFrame = doc;

    if (!notesOpen || !notesAvailable()) {
      hideFrameNotes();
      return;
    }

    ensureFrameNotes(doc);
    watchFrame(doc);
    renderFrameNotes();
  }

  function showFrameNotes() {
    var doc = notesFrame || notesDoc();
    var layer = doc ? doc.getElementById(NOTES_LAYER_ID) : null;

    if (layer && notesOpen && notesAvailable()) {
      layer.hidden = false;
      if (doc.documentElement) doc.documentElement.classList.add("dd-notes-active");
      scheduleFrameRender();
    }
  }

  function hideFrameNotes() {
    var doc = notesFrame || notesDoc();
    var layer = doc ? doc.getElementById(NOTES_LAYER_ID) : null;

    if (layer) layer.hidden = true;
    if (doc && doc.documentElement) doc.documentElement.classList.remove("dd-notes-active");
  }

  function createNotesBox(doc, win, el, rect, sx, sy, className) {
    var box = doc.createElement("div");
    var radius = "10px";

    try {
      radius = win.getComputedStyle(el).borderRadius || radius;
    } catch (error) {
      /* ignore */
    }

    if (!radius || radius === "0px") radius = "10px";

    box.className = className;
    box.style.borderRadius = radius;
    box.style.left = Math.round(rect.left + sx - 2) + "px";
    box.style.top = Math.round(rect.top + sy - 2) + "px";
    box.style.width = Math.round(rect.width + 4) + "px";
    box.style.height = Math.round(rect.height + 4) + "px";

    return box;
  }

  function buildNotesPopover(doc, note, index) {
    var pop = doc.createElement("div");
    var editingThis = Boolean(
      notesEditor && notesEditor.mode === "edit" && notesEditor.noteId === note.id
    );
    var head = doc.createElement("div");
    var num = doc.createElement("span");
    var tag = doc.createElement("span");
    var title = doc.createElement("p");
    var text = doc.createElement("p");

    pop.className = "dd-notes-pop" + (editingThis ? " is-editing" : "");
    pop.setAttribute("data-note-id", note.id);

    head.className = "dd-notes-pop__head";

    num.className = "dd-notes-pop__num";
    num.textContent = String(index + 1);
    head.appendChild(num);

    tag.className = "dd-notes-pop__tag dd-notes-pop__tag--" + note.tag;
    tag.textContent = NOTE_TAGS[note.tag] || NOTE_TAGS.change;
    head.appendChild(tag);

    if (note.tab) {
      var tab = doc.createElement("span");
      tab.className = "dd-notes-pop__tab";
      tab.textContent = note.tabLabel || note.tab;
      head.appendChild(tab);
    }

    if (!editingThis && notesTourIndex < 0) {
      var tools = doc.createElement("span");
      var replyBtn = doc.createElement("button");
      var editBtn = doc.createElement("button");
      var closeBtn = doc.createElement("button");

      tools.className = "dd-notes-pop__tools";

      replyBtn.type = "button";
      replyBtn.className = "dd-notes-pop__tool";
      replyBtn.setAttribute("data-pop-action", "reply");
      replyBtn.setAttribute("data-note-id", note.id);
      replyBtn.setAttribute("aria-label", "Ответить на комментарий " + (index + 1));
      replyBtn.title = "Ответить";
      replyBtn.innerHTML = ICON_REPLY;
      tools.appendChild(replyBtn);

      editBtn.type = "button";
      editBtn.className = "dd-notes-pop__tool";
      editBtn.setAttribute("data-pop-action", "edit");
      editBtn.setAttribute("data-note-id", note.id);
      editBtn.setAttribute("aria-label", "Редактировать комментарий " + (index + 1));
      editBtn.title = "Редактировать";
      editBtn.innerHTML = ICON_PENCIL;
      tools.appendChild(editBtn);

      closeBtn.type = "button";
      closeBtn.className = "dd-notes-pop__tool";
      closeBtn.setAttribute("data-pop-action", "close");
      closeBtn.setAttribute("aria-label", "Скрыть комментарий");
      closeBtn.title = "Скрыть";
      closeBtn.innerHTML = ICON_X;
      tools.appendChild(closeBtn);

      head.appendChild(tools);
    }

    pop.appendChild(head);

    title.className = "dd-notes-pop__title";
    title.textContent = note.title;
    pop.appendChild(title);

    text.className = "dd-notes-pop__text";
    text.textContent = note.text;
    pop.appendChild(text);

    var replies = Array.isArray(note.replies) ? note.replies : [];

    if (replies.length) {
      var repliesList = doc.createElement("div");
      var repliesTitle = doc.createElement("p");

      repliesList.className = "dd-notes-pop__replies";
      repliesTitle.className = "dd-notes-pop__replies-title";
      repliesTitle.textContent = replies.length === 1 ? "Ответ" : "Ответы";
      repliesList.appendChild(repliesTitle);

      replies.forEach(function (reply) {
        var replyItem = doc.createElement("div");
        var replyAuthor = doc.createElement("span");
        var replyText = doc.createElement("p");

        replyItem.className = "dd-notes-pop__reply";
        replyItem.setAttribute("data-reply-id", reply.id);
        replyAuthor.className = "dd-notes-pop__reply-author";
        replyAuthor.textContent = REPLY_AUTHOR;
        replyText.className = "dd-notes-pop__reply-text";
        replyText.textContent = reply.text;
        replyItem.appendChild(replyAuthor);
        replyItem.appendChild(replyText);
        repliesList.appendChild(replyItem);
      });

      pop.appendChild(repliesList);
    }

    if (editingThis) {
      var hint = doc.createElement("p");
      hint.className = "dd-notes-pop__hint";
      hint.textContent = "Редактируется в панели справа.";
      pop.appendChild(hint);
    }

    return pop;
  }

  /* On narrow windows the notes panel is a bottom sheet over the preview, so
     keep the inline popover inside the still-visible part of the frame. */
  function popoverBottomInset(win) {
    if (window.innerWidth > 1200 || !notesPanel || notesPanel.hidden) return 0;

    var frameRect = frame.getBoundingClientRect();
    var panelRect = notesPanel.getBoundingClientRect();
    var visibleBottom = panelRect.top - frameRect.top - frame.clientTop;
    var innerHeight = win.innerHeight || 0;

    if (visibleBottom <= 0 || innerHeight <= 0) return 0;

    var inset = innerHeight - visibleBottom;
    var maxInset = Math.max(0, innerHeight - 140);

    return inset > 0 ? Math.min(inset, maxInset) : 0;
  }

  function positionNotesPopover(doc, pop, rect, win, sx, sy) {
    var docEl = doc.documentElement;
    var viewportW = docEl.clientWidth || win.innerWidth || 800;
    var innerHeight = win.innerHeight || 600;
    var bottomInset = popoverBottomInset(win);
    var viewportH = innerHeight - bottomInset;

    pop.style.maxHeight = bottomInset > 0
      ? Math.round(Math.max(96, viewportH - 20)) + "px"
      : "";

    var popW = pop.offsetWidth || 300;
    var popH = pop.offsetHeight || 150;
    var gap = 12;
    var margin = 10;
    var xView;
    var yView;

    if (rect.right + gap + popW <= viewportW - margin) {
      xView = rect.right + gap;
      yView = rect.top + 4;
    } else if (rect.left - gap - popW >= margin) {
      xView = rect.left - gap - popW;
      yView = rect.top + 4;
    } else {
      xView = rect.left + (rect.width - popW) / 2;

      if (rect.bottom + gap + popH <= viewportH - margin) {
        yView = rect.bottom + gap;
      } else if (rect.top - gap - popH >= margin) {
        yView = rect.top - gap - popH;
      } else {
        yView = Math.max(margin, Math.min(viewportH - popH - margin, rect.top + 16));
      }
    }

    xView = Math.max(margin, Math.min(viewportW - popW - margin, xView));
    yView = Math.max(margin, Math.min(viewportH - popH - margin, yView));

    pop.style.left = Math.round(xView + sx) + "px";
    pop.style.top = Math.round(yView + sy) + "px";
  }

  function updateNotesPopoverPosition() {
    var doc = notesDoc();
    var win = doc ? doc.defaultView : null;

    if (!doc || !win || !notesPopover) return;

    var pop = notesPopover.pop;
    var el = notesPopover.el;

    if (!pop || !el || !pop.parentNode) return;

    positionNotesPopover(doc, pop, el.getBoundingClientRect(), win, win.pageXOffset || 0, win.pageYOffset || 0);
  }

  function renderFrameNotes() {
    var doc = notesDoc();

    if (!doc) return;

    notesFrame = doc;

    if (!notesOpen || !notesAvailable()) {
      hideFrameNotes();
      return;
    }

    var layer = ensureFrameNotes(doc);
    var win = doc.defaultView;
    var notes = currentNotes();
    var sx = win.pageXOffset || 0;
    var sy = win.pageYOffset || 0;

    while (layer.firstChild) layer.removeChild(layer.firstChild);

    layer.hidden = false;
    notesPopover = null;
    doc.documentElement.classList.add("dd-notes-active");
    watchFrame(doc);

    if (notesPicking) {
      if (notesPickEl && notesPickEl.ownerDocument === doc && isPickableElement(notesPickEl, doc)) {
        layer.appendChild(
          createNotesBox(doc, win, notesPickEl, notesPickEl.getBoundingClientRect(), sx, sy, "dd-notes-box dd-notes-pickbox")
        );
      }
      return;
    }

    var active = null;

    notes.forEach(function (note, index) {
      var el = doc.querySelector(note.selector);

      if (!el || !isElementVisible(el)) return;

      var rect = el.getBoundingClientRect();

      if (!rect || (!rect.width && !rect.height)) return;

      var isActive = note.id === notesActiveId;

      layer.appendChild(
        createNotesBox(doc, win, el, rect, sx, sy, "dd-notes-box" + (isActive ? " is-active" : ""))
      );

      var marker = doc.createElement("button");
      var x = rect.right + sx - 12;
      var y = rect.top + sy + 12;

      if (!notesEditor) {
        marker.type = "button";
        marker.className = "dd-notes-marker" + (isActive ? " is-active" : "");
        marker.textContent = String(index + 1);
        marker.style.left = Math.round(Math.max(14, x)) + "px";
        marker.style.top = Math.round(Math.max(14, y)) + "px";
        marker.__ddY = Math.max(14, y);
        marker.setAttribute("data-note-id", note.id);
        marker.setAttribute("aria-label", "Комментарий " + (index + 1) + ": " + note.title);
        marker.title = (index + 1) + ". " + note.title;

        layer.appendChild(marker);
      }

      if (isActive) active = { note: note, index: index, el: el, rect: rect };
    });

    if (active) {
      var pop = buildNotesPopover(doc, active.note, active.index);
      layer.appendChild(pop);
      positionNotesPopover(doc, pop, active.rect, win, sx, sy);
      notesPopover = { pop: pop, el: active.el };
    } else if (notesEditor && notesEditor.mode === "new" && notesEditor.selector) {
      var draftEl = doc.querySelector(notesEditor.selector);

      if (draftEl && isElementVisible(draftEl)) {
        var draftRect = draftEl.getBoundingClientRect();
        if (draftRect && (draftRect.width || draftRect.height)) {
          layer.appendChild(createNotesBox(doc, win, draftEl, draftRect, sx, sy, "dd-notes-box is-active"));
        }
      }
    }

    updateMarkerVisibility();
  }

  /* Adding and editing notes */

  function isPickableElement(el, doc) {
    if (!el || el.nodeType !== 1 || !doc) return false;
    if (el === doc.documentElement || el === doc.body) return false;

    var tag = el.tagName ? el.tagName.toUpperCase() : "";
    if (
      tag === "HTML" || tag === "BODY" || tag === "HEAD" || tag === "TITLE" ||
      tag === "META" || tag === "LINK" || tag === "STYLE" || tag === "SCRIPT" || tag === "NOSCRIPT"
    ) {
      return false;
    }

    if (el.closest && el.closest("#" + NOTES_LAYER_ID + ",#" + NOTES_STYLE_ID)) return false;
    if (!isElementVisible(el)) return false;

    return true;
  }

  function pickTargetFromEvent(event, doc) {
    var target = event.target;

    if (!target) return null;
    if (target.nodeType !== 1) target = target.parentElement;
    if (!isPickableElement(target, doc)) return null;

    return target;
  }

  function cssPath(el, doc) {
    function uniqueId(node) {
      if (!node || !node.id) return null;
      if (!/^[A-Za-z][A-Za-z0-9_-]*$/.test(node.id)) return null;

      try {
        return doc.querySelectorAll("#" + node.id).length === 1 ? "#" + node.id : null;
      } catch (error) {
        return null;
      }
    }

    if (!el || el.nodeType !== 1) return "";

    var direct = uniqueId(el);
    if (direct) return direct;

    var parts = [];
    var node = el;

    while (node && node.nodeType === 1 && node !== doc.documentElement) {
      var anchor = uniqueId(node);
      if (anchor) {
        parts.unshift(anchor);
        break;
      }

      var part = node.tagName.toLowerCase();
      var parent = node.parentElement;

      if (parent) {
        var same = [];
        for (var i = 0; i < parent.children.length; i++) {
          if (parent.children[i].tagName === node.tagName) same.push(parent.children[i]);
        }
        if (same.length > 1) part += ":nth-of-type(" + (same.indexOf(node) + 1) + ")";
      }

      parts.unshift(part);
      node = parent;
    }

    return parts.join(" > ");
  }

  function detectTabInfo(el, doc) {
    var panel = el && el.closest ? el.closest("[data-doctor-panel]") : null;
    if (!panel) return { tab: null, tabLabel: null };

    var name = panel.getAttribute("data-doctor-panel");
    if (!name) return { tab: null, tabLabel: null };

    var tabBtn = doc.querySelector('[data-doctor-tab="' + String(name).replace(/"/g, "") + '"]');
    var label = tabBtn ? String(tabBtn.textContent || "").replace(/\s+/g, " ").trim() : "";

    return { tab: name, tabLabel: label || null };
  }

  function bindPickListening(doc) {
    stopPickListening();
    pickDoc = doc;
    doc.addEventListener("mousemove", onPickMove, true);
    doc.addEventListener("click", onPickClick, true);
  }

  function stopPickListening() {
    if (!pickDoc) return;

    try {
      pickDoc.removeEventListener("mousemove", onPickMove, true);
      pickDoc.removeEventListener("click", onPickClick, true);
    } catch (error) {
      /* ignore */
    }

    pickDoc = null;
  }

  function onPickMove(event) {
    if (!notesPicking) return;

    var doc = pickDoc || notesDoc();
    var target = pickTargetFromEvent(event, doc);

    if (target === notesPickEl) return;

    notesPickEl = target;
    renderFrameNotes();
  }

  function onPickClick(event) {
    if (!notesPicking) return;

    event.preventDefault();
    event.stopPropagation();
    if (event.stopImmediatePropagation) event.stopImmediatePropagation();

    var doc = pickDoc || notesDoc();
    var target = pickTargetFromEvent(event, doc);

    if (!target) return;

    selectPickTarget(target, doc);
  }

  function startPick() {
    if (!notesOpen || !notesAvailable() || notesPicking || notesEditor) return;

    var doc = notesDoc();
    if (!doc) return;

    if (notesTourIndex >= 0) endTour();

    resetReplyState();
    notesActiveId = null;
    notesPicking = true;
    notesPickEl = null;
    notesPanelOpen = true;
    doc.documentElement.classList.add("dd-notes-picking");
    bindPickListening(doc);

    syncNotesUI();
    renderFrameNotes();
    focusEl(notesPickerCancel);
  }

  function cancelPick() {
    if (!notesPicking) return;

    stopPickListening();
    notesPicking = false;
    notesPickEl = null;

    var doc = notesFrame || notesDoc();
    if (doc && doc.documentElement) doc.documentElement.classList.remove("dd-notes-picking");

    syncNotesUI();
    renderFrameNotes();
    focusEl(notesAddBtn);
  }

  function selectPickTarget(target, doc) {
    if (!notesPicking) return;

    var selector = cssPath(target, doc);
    var valid = false;

    if (selector) {
      try {
        valid = doc.querySelector(selector) === target;
      } catch (error) {
        valid = false;
      }
    }

    if (!valid) {
      showToast("Не удалось определить элемент. Попробуйте выбрать другой блок.");
      return;
    }

    var info = detectTabInfo(target, doc);

    stopPickListening();
    notesPicking = false;
    notesPickEl = null;
    if (doc && doc.documentElement) doc.documentElement.classList.remove("dd-notes-picking");

    notesEditor = {
      mode: "new",
      selector: selector,
      tab: info.tab || null,
      tabLabel: info.tabLabel || null,
    };

    fillEditorForm({ title: "", text: "", tag: "change" }, "new");
    syncNotesUI();
    scrollElementIntoFrameView(target);
    renderFrameNotes();
    focusEditorField(notesEditorTitleInput);
  }

  function abortNotesDrafts() {
    if (notesPicking) stopPickListening();

    resetReplyState();
    notesPicking = false;
    notesPickEl = null;
    notesEditor = null;
    hideEditorError();

    var doc = notesFrame || notesDoc();
    if (doc && doc.documentElement) doc.documentElement.classList.remove("dd-notes-picking");
  }

  function fillEditorForm(values, editorMode) {
    var isNew = editorMode === "new";
    var note = !isNew && notesEditor && notesEditor.noteId ? findNote(notesEditor.noteId) : null;
    var index = note ? currentNotes().indexOf(note) : -1;

    if (notesEditorEyebrow) {
      notesEditorEyebrow.textContent = isNew
        ? "Выбранный блок"
        : index >= 0
          ? "Комментарий " + (index + 1)
          : "Комментарий";
    }

    if (notesEditorHeading) {
      notesEditorHeading.textContent = isNew ? "Новый комментарий" : "Редактирование комментария";
    }

    if (notesEditorTag) notesEditorTag.value = NOTE_TAGS[values.tag] ? values.tag : "change";
    if (notesEditorTitleInput) notesEditorTitleInput.value = values.title || "";
    if (notesEditorTextInput) notesEditorTextInput.value = values.text || "";

    if (notesEditorDelete) {
      notesEditorDelete.hidden = isNew || !note;
      notesEditorDelete.textContent = "Удалить комментарий";
      notesEditorDelete.classList.remove("is-confirming");
    }

    hideEditorError();

    if (notesEditorEl) notesEditorEl.scrollTop = 0;
  }

  function focusEditorField(field) {
    if (!field) return;

    window.setTimeout(function () {
      if (!notesEditor) return;

      focusEl(field);

      if (field.setSelectionRange && field.value) {
        try {
          field.setSelectionRange(field.value.length, field.value.length);
        } catch (error) {
          /* ignore */
        }
      }
    }, 0);
  }

  function hideEditorError() {
    if (!notesEditorError) return;

    notesEditorError.hidden = true;
    notesEditorError.textContent = "";
  }

  function showEditorError(message, field) {
    if (notesEditorError) {
      notesEditorError.textContent = message;
      notesEditorError.hidden = false;
    }

    if (field) focusEl(field);
  }

  function openNoteEditor(id) {
    var note = findNote(id);
    if (!note) return;

    if (notesTourIndex >= 0) {
      notesTourIndex = -1;
      resetTourView();
    }

    if (notesPicking) {
      stopPickListening();
      notesPicking = false;
      notesPickEl = null;

      var pickDocument = notesFrame || notesDoc();
      if (pickDocument && pickDocument.documentElement) {
        pickDocument.documentElement.classList.remove("dd-notes-picking");
      }
    }

    notesOpen = true;
    notesPanelOpen = true;
    resetReplyState();
    notesEditor = { mode: "edit", noteId: id };

    fillEditorForm({ title: note.title, text: note.text, tag: note.tag }, "edit");
    activateNote(id);
    focusEditorField(notesEditorTitleInput);
  }

  function closeNoteEditor(options) {
    options = options || {};

    if (!notesEditor) {
      abortNotesDrafts();
      syncNotesUI();
      renderFrameNotes();
      return;
    }

    var editorMode = notesEditor.mode;
    var noteId = notesEditor.noteId || null;

    abortNotesDrafts();
    syncNotesUI();
    renderFrameNotes();

    if (options.focus) {
      if (editorMode === "edit" && noteId && noteCards[noteId]) {
        focusCardControl(noteId, ".note-card__edit");
      } else if (notesAddBtn) {
        focusEl(notesAddBtn);
      }
    }
  }

  /* Client replies to comments */

  function resetReplyState() {
    if (notesReplyNoteId) notesRenderedPage = null;
    notesReplyNoteId = null;
    replyDeleteConfirmId = null;

    if (replyDeleteTimer) {
      window.clearTimeout(replyDeleteTimer);
      replyDeleteTimer = null;
    }
  }

  function makeReplyId(note) {
    var id;
    var existing = note && Array.isArray(note.replies) ? note.replies : [];

    function isTaken(candidate) {
      for (var i = 0; i < existing.length; i++) {
        if (existing[i].id === candidate) return true;
      }
      return false;
    }

    do {
      id = "reply-" + Date.now().toString(36) + "-" + Math.random().toString(36).slice(2, 6);
    } while (isTaken(id));

    return id;
  }

  function focusReplyInput(id) {
    window.setTimeout(function () {
      if (notesReplyNoteId !== id) return;

      var card = noteCards[id];
      var input = card ? card.querySelector(".note-card__reply-input") : null;
      if (input) focusEl(input);
    }, 0);
  }

  function openReplyForm(id) {
    var note = findNote(id);
    if (!note) return;

    if (notesEditor) closeNoteEditor({ focus: false });
    if (notesPicking) cancelPick();
    if (notesTourIndex >= 0) endTour();

    notesOpen = true;
    notesPanelOpen = true;

    if (notesReplyNoteId === id) {
      syncNotesUI();
      persist();
      focusReplyInput(id);
      return;
    }

    resetReplyState();
    notesReplyNoteId = id;
    renderNotesList();
    notesRenderedPage = currentPage;
    syncNotesUI();
    syncAnnotationsToFrame();
    renderFrameNotes();
    persist();
    scrollCardIntoView(id);
    focusReplyInput(id);
  }

  function closeReplyForm(options) {
    options = options || {};

    var noteId = notesReplyNoteId;
    if (!noteId) return;

    resetReplyState();
    renderNotesList();
    notesRenderedPage = currentPage;
    syncNotesUI();
    if (notesOpen) renderFrameNotes();

    if (options.focus) {
      focusCardControl(noteId, ".note-card__reply-btn");
    }
  }

  function onReplySubmit(event, noteId) {
    if (event) event.preventDefault();

    var note = findNote(noteId);
    if (!note) return;

    var form = event && event.currentTarget ? event.currentTarget : null;
    var input = form ? form.querySelector(".note-card__reply-input") : null;
    var error = form ? form.querySelector(".note-card__reply-error") : null;
    var text = input ? input.value.replace(/\r\n/g, "\n").trim() : "";

    if (!text) {
      if (error) {
        error.textContent = "Введите текст ответа.";
        error.hidden = false;
      }

      if (input) focusEl(input);
      return;
    }

    if (!Array.isArray(note.replies)) note.replies = [];
    note.replies.push({
      id: makeReplyId(note),
      text: text,
      createdAt: Date.now(),
    });

    resetReplyState();
    persistAnnotations();
    renderNotesList();
    notesRenderedPage = currentPage;
    syncNotesUI();
    if (notesOpen) renderFrameNotes();
    scrollCardIntoView(noteId);
    focusCardControl(noteId, ".note-card__reply-btn");
  }

  function onReplyDeleteClick(note, replyId, button) {
    if (!note || !Array.isArray(note.replies)) return;

    if (replyDeleteConfirmId !== replyId) {
      replyDeleteConfirmId = replyId;

      if (replyDeleteTimer) window.clearTimeout(replyDeleteTimer);

      if (button) {
        button.textContent = "Удалить?";
        button.classList.add("is-confirming");
        button.title = "Нажмите ещё раз, чтобы удалить ответ";
      }

      var confirmId = replyId;
      replyDeleteTimer = window.setTimeout(function () {
        replyDeleteTimer = null;
        if (replyDeleteConfirmId !== confirmId) return;

        replyDeleteConfirmId = null;

        if (button && button.isConnected) {
          button.textContent = "×";
          button.classList.remove("is-confirming");
          button.title = "Удалить ответ";
        }
      }, 2600);

      return;
    }

    if (replyDeleteTimer) {
      window.clearTimeout(replyDeleteTimer);
      replyDeleteTimer = null;
    }

    replyDeleteConfirmId = null;
    note.replies = note.replies.filter(function (reply) {
      return reply.id !== replyId;
    });

    persistAnnotations();
    renderNotesList();
    notesRenderedPage = currentPage;
    syncNotesUI();
    if (notesOpen) renderFrameNotes();
    focusCardControl(note.id, ".note-card__reply-btn");
  }

  function onEditorSubmit(event) {
    if (event) event.preventDefault();
    if (!notesEditor) return;

    var title = notesEditorTitleInput
      ? notesEditorTitleInput.value.replace(/\s+/g, " ").trim()
      : "";
    var text = notesEditorTextInput ? notesEditorTextInput.value.trim() : "";
    var tag = notesEditorTag && NOTE_TAGS[notesEditorTag.value] ? notesEditorTag.value : "change";

    if (!title) {
      showEditorError("Введите заголовок комментария.", notesEditorTitleInput);
      return;
    }

    if (!text) {
      showEditorError("Введите текст комментария.", notesEditorTextInput);
      return;
    }

    if (notesEditor.mode === "edit") {
      var note = findNote(notesEditor.noteId);

      if (!note) {
        closeNoteEditor({ focus: false });
        return;
      }

      note.title = title;
      note.text = text;
      note.tag = tag;
      notesEditor = null;
      hideEditorError();
      persistAnnotations();
      refreshNoteCounts();
      renderNotesList();
      syncNotesUI();
      syncAnnotationsToFrame();
      scrollCardIntoView(note.id);
      focusCardControl(note.id, ".note-card__edit");
      return;
    }

    var doc = notesDoc();
    if (!doc) {
      closeNoteEditor({ focus: false });
      return;
    }

    var editor = notesEditor;
    var newNote = {
      id: makeCustomId(),
      selector: editor.selector,
      title: title,
      text: text,
      tag: tag,
      tab: editor.tab || null,
      tabLabel: editor.tabLabel || null,
      custom: true,
      replies: [],
    };

    currentPage.annotations.push(newNote);
    notesEditor = null;
    hideEditorError();
    persistAnnotations();
    refreshNoteCounts();
    notesPanelOpen = true;
    renderNotesList();
    activateNote(newNote.id);
    scrollCardIntoView(newNote.id);
    focusCardControl(newNote.id, ".note-card__select");
  }

  function onEditorDeleteClick() {
    if (!notesEditor || notesEditor.mode !== "edit") return;

    var note = findNote(notesEditor.noteId);
    if (!note) return;

    if (!notesEditor.confirmDelete) {
      notesEditor.confirmDelete = true;

      if (notesEditorDelete) {
        notesEditorDelete.textContent = "Нажмите ещё раз, чтобы удалить";
        notesEditorDelete.classList.add("is-confirming");
      }

      return;
    }

    var id = note.id;

    currentPage.annotations = currentPage.annotations.filter(function (item) {
      return item.id !== id;
    });

    if (notesActiveId === id) notesActiveId = null;

    notesEditor = null;
    hideEditorError();
    persistAnnotations();
    refreshNoteCounts();
    renderNotesList();
    syncNotesUI();
    syncAnnotationsToFrame();

    if (notesAddBtn) focusEl(notesAddBtn);
  }

  function makeCustomId() {
    var id;

    do {
      id = "custom-" + Date.now().toString(36) + "-" + Math.random().toString(36).slice(2, 6);
    } while (findNote(id));

    return id;
  }

  function readNotesStore() {
    try {
      var raw = window.localStorage.getItem(notesStoreKey);
      if (!raw) return {};

      var data = JSON.parse(raw);
      return data && typeof data === "object" ? data : {};
    } catch (error) {
      return {};
    }
  }

  function writeNotesStore(store) {
    try {
      window.localStorage.setItem(notesStoreKey, JSON.stringify(store));
    } catch (error) {
      /* storage may be unavailable, for example on file:// */
    }
  }

  function applyStoredAnnotations() {
    var store = readNotesStore();

    pages.forEach(function (page) {
      var entry = store[page.id];
      if (!entry || typeof entry !== "object") return;

      var overrides = entry.overrides && typeof entry.overrides === "object" ? entry.overrides : {};
      var removed = Array.isArray(entry.removed) ? entry.removed : [];
      var removedMap = {};
      var seen = {};

      removed.forEach(function (id) {
        removedMap[String(id)] = true;
      });

      if (removed.length) {
        page.annotations = page.annotations.filter(function (note) {
          return note.custom || !removedMap[note.id];
        });
      }

      page.annotations.forEach(function (note) {
        seen[note.id] = true;

        var override = overrides[note.id];
        if (!override || typeof override !== "object") return;

        if (typeof override.title === "string" && override.title.trim()) note.title = override.title.trim();
        if (typeof override.text === "string" && override.text.trim()) note.text = override.text.trim();
        if (NOTE_TAGS[override.tag]) note.tag = String(override.tag);
      });

      var custom = Array.isArray(entry.custom) ? entry.custom : [];

      custom.forEach(function (raw) {
        if (!raw || typeof raw !== "object") return;

        var id = raw.id ? String(raw.id) : "";
        var selector = raw.selector ? String(raw.selector) : "";
        var title = typeof raw.title === "string" ? raw.title.trim() : "";
        var text = typeof raw.text === "string" ? raw.text.trim() : "";

        if (!id || !selector || !title || !text) return;
        if (seen[id] || id.indexOf("custom-") !== 0) return;

        seen[id] = true;
        page.annotations.push({
          id: id,
          selector: selector,
          title: title,
          text: text,
          tag: NOTE_TAGS[raw.tag] ? String(raw.tag) : "change",
          tab: raw.tab ? String(raw.tab) : null,
          tabLabel: raw.tabLabel ? String(raw.tabLabel) : null,
          custom: true,
          replies: [],
        });
      });

      var replyStore = entry.replies && typeof entry.replies === "object" ? entry.replies : {};

      page.annotations.forEach(function (note) {
        note.replies = [];
        var rawReplies = replyStore[note.id];
        if (!Array.isArray(rawReplies)) return;

        var seenReplies = {};

        rawReplies.forEach(function (raw) {
          if (!raw || typeof raw !== "object") return;

          var text = typeof raw.text === "string" ? raw.text.trim() : "";
          if (!text) return;

          var id = raw.id ? String(raw.id) : "";
          if (!id || seenReplies[id]) {
            id = "reply-" + note.id + "-" + (note.replies.length + 1) + "-" + Math.random().toString(36).slice(2, 7);
          }

          seenReplies[id] = true;
          note.replies.push({
            id: id,
            text: text,
            createdAt: Number(raw.createdAt) || 0,
          });
        });
      });
    });
  }

  function persistAnnotations() {
    var store = {};

    pages.forEach(function (page) {
      var overrides = {};
      var custom = [];
      var replies = {};
      var presentBase = {};

      page.annotations.forEach(function (note) {
        if (note.replies && note.replies.length) {
          replies[note.id] = note.replies.map(function (reply) {
            return { id: reply.id, text: reply.text, createdAt: reply.createdAt || 0 };
          });
        }

        if (note.custom) {
          custom.push({
            id: note.id,
            selector: note.selector,
            title: note.title,
            text: note.text,
            tag: note.tag,
            tab: note.tab || null,
            tabLabel: note.tabLabel || null,
          });
          return;
        }

        presentBase[note.id] = true;

        if (!note.origin) return;

        if (note.title !== note.origin.title || note.text !== note.origin.text || note.tag !== note.origin.tag) {
          overrides[note.id] = { title: note.title, text: note.text, tag: note.tag };
        }
      });

      var removed = (configNoteIds[page.id] || []).filter(function (id) {
        return !presentBase[id];
      });
      var hasOverrides = Object.keys(overrides).length > 0;
      var hasReplies = Object.keys(replies).length > 0;

      if (hasOverrides || removed.length || custom.length || hasReplies) {
        store[page.id] = { overrides: overrides, removed: removed, custom: custom, replies: replies };
      }
    });

    writeNotesStore(store);
  }

  function startTour() {
    if (notesEditor || notesPicking) return;

    var notes = currentNotes();
    if (!notes.length) return;

    resetReplyState();
    notesOpen = true;
    notesPanelOpen = true;
    notesTourIndex = 0;

    persist();
    syncNotesUI();
    syncAnnotationsToFrame();
    renderTourStep();
  }

  function renderTourStep() {
    var notes = currentNotes();

    if (notesTourIndex < 0 || notesTourIndex >= notes.length) {
      endTour();
      return;
    }

    var note = notes[notesTourIndex];

    if (notesTourProgress) {
      notesTourProgress.textContent = "Комментарий " + (notesTourIndex + 1) + " из " + notes.length;
    }

    if (notesTourTag) {
      notesTourTag.className = "notes-tour__tag note-tag note-tag--" + note.tag;
      notesTourTag.textContent = NOTE_TAGS[note.tag];
    }

    if (notesTourTitle) notesTourTitle.textContent = note.title;
    if (notesTourText) notesTourText.textContent = note.text;
    if (notesTourPrev) notesTourPrev.disabled = notesTourIndex === 0;

    if (notesTourNext) {
      notesTourNext.textContent = notesTourIndex === notes.length - 1 ? "Завершить" : "Далее";
    }

    activateNote(note.id);
  }

  function tourStep(delta) {
    var notes = currentNotes();

    if (notesTourIndex < 0) return;

    var next = notesTourIndex + delta;

    if (next >= notes.length) {
      endTour();
      return;
    }

    if (next < 0) next = 0;

    notesTourIndex = next;
    renderTourStep();
  }

  function endTour() {
    notesTourIndex = -1;
    notesActiveId = null;

    syncNotesUI();
    renderFrameNotes();
    persist();
  }

  function resetTourView() {
    if (notesTourEl) notesTourEl.hidden = true;
    if (notesFoot) notesFoot.hidden = false;
    if (notesList) notesList.hidden = false;
    if (notesSummary) notesSummary.hidden = false;
  }

  function onNotesKeydown(event, fromFrame) {
    if (event.defaultPrevented) return;

    var target = event.target;
    var tag = target && target.tagName ? target.tagName : "";
    var isField = Boolean(target && (target.isContentEditable || tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT"));
    var inEditor = Boolean(
      notesEditor && target && notesEditorEl && notesEditorEl.contains && notesEditorEl.contains(target)
    );
    var inReply = Boolean(
      notesReplyNoteId && target && target.closest && target.closest(".note-card__reply-form")
    );

    if (event.key === "Escape" && notesEditor && (inEditor || !isField)) {
      event.preventDefault();
      closeNoteEditor({ focus: true });
      return;
    }

    if (event.key === "Escape" && notesReplyNoteId && (inReply || !isField)) {
      event.preventDefault();
      closeReplyForm({ focus: true });
      return;
    }

    if (isField) {
      return;
    }

    if (event.key === "Escape") {
      if (notesPicking) {
        event.preventDefault();
        cancelPick();
        return;
      }

      if (notesEditor) {
        event.preventDefault();
        closeNoteEditor({ focus: true });
        return;
      }

      if (notesTourIndex >= 0) {
        event.preventDefault();
        endTour();
        return;
      }

      if (notesActiveId && notesOpen) {
        event.preventDefault();
        clearActiveNote();
        return;
      }

      if (!fromFrame && notesOpen && notesPanelOpen) {
        event.preventDefault();
        setNotesPanelOpen(false, { focus: true });
      }

      return;
    }

    if (notesTourIndex < 0) return;

    if (event.key === "ArrowRight") {
      event.preventDefault();
      tourStep(1);
    } else if (event.key === "ArrowLeft") {
      event.preventDefault();
      tourStep(-1);
    }
  }

  function maybeShowNotesHint() {
    if (notesOpen || !notesAvailable() || !currentNotes().length) return;

    var key = storeKey + ":notes-hint";

    try {
      if (window.localStorage.getItem(key)) return;
      window.localStorage.setItem(key, "1");
    } catch (error) {
      /* storage may be unavailable */
    }

    window.setTimeout(function () {
      if (!notesOpen && notesAvailable()) {
        showToast("Эта страница размечена: включите режим «Пояснения» в верхней панели.");
      }
    }, 1400);
  }

  /* Panel width */

  function normalizeNotesWidth(value) {
    var num = Number(value);
    if (!isFinite(num) || num <= 0) return NOTES_WIDTH_DEFAULT;
    return Math.max(NOTES_WIDTH_MIN, Math.min(NOTES_WIDTH_MAX, Math.round(num)));
  }

  function maxNotesWidth() {
    return Math.min(
      NOTES_WIDTH_MAX,
      Math.max(NOTES_WIDTH_MIN, window.innerWidth - 264 - NOTES_WORKSPACE_MIN)
    );
  }

  function effectiveNotesWidth() {
    return Math.max(NOTES_WIDTH_MIN, Math.min(notesPanelWidth, maxNotesWidth()));
  }

  function applyNotesWidth() {
    var width = effectiveNotesWidth();

    if (appEl) appEl.style.setProperty("--notes-width", width + "px");

    if (notesResize) {
      notesResize.setAttribute("aria-valuemin", String(NOTES_WIDTH_MIN));
      notesResize.setAttribute("aria-valuemax", String(maxNotesWidth()));
      notesResize.setAttribute("aria-valuenow", String(width));
    }
  }

  function setNotesPanelWidth(next, save) {
    notesPanelWidth = Math.max(NOTES_WIDTH_MIN, Math.min(maxNotesWidth(), Math.round(next)));
    applyNotesWidth();
    if (save) persist();
  }

  function onNotesResizePointerDown(event) {
    if (window.innerWidth <= 1200) return;
    if (event.pointerType === "mouse" && event.button !== 0) return;

    event.preventDefault();
    notesResizeDrag = {
      id: event.pointerId,
      startX: event.clientX,
      startWidth: effectiveNotesWidth(),
    };

    if (notesResize && notesResize.setPointerCapture) {
      try {
        notesResize.setPointerCapture(event.pointerId);
      } catch (error) {
        /* ignore */
      }
    }

    if (notesResize) notesResize.classList.add("is-dragging");
    document.body.classList.add("is-resizing-notes");
  }

  function onNotesResizePointerMove(event) {
    if (!notesResizeDrag) return;
    if (notesResizeDrag.id !== undefined && event.pointerId !== undefined && event.pointerId !== notesResizeDrag.id) return;

    event.preventDefault();

    var next = notesResizeDrag.startWidth + (notesResizeDrag.startX - event.clientX);
    notesPanelWidth = Math.max(NOTES_WIDTH_MIN, Math.min(maxNotesWidth(), Math.round(next)));
    applyNotesWidth();
  }

  function endNotesResize(event) {
    if (!notesResizeDrag) return;

    var drag = notesResizeDrag;
    notesResizeDrag = null;

    if (notesResize) notesResize.classList.remove("is-dragging");
    document.body.classList.remove("is-resizing-notes");

    if (notesResize && notesResize.releasePointerCapture && drag.id !== undefined) {
      try {
        if (!event || !notesResize.hasPointerCapture || notesResize.hasPointerCapture(drag.id)) {
          notesResize.releasePointerCapture(drag.id);
        }
      } catch (error) {
        /* ignore */
      }
    }

    persist();
  }

  function onNotesResizeKeydown(event) {
    var step = event.shiftKey ? 48 : 24;
    var current = effectiveNotesWidth();
    var next = null;

    if (event.key === "ArrowLeft") next = current + step;
    else if (event.key === "ArrowRight") next = current - step;
    else if (event.key === "Home") next = NOTES_WIDTH_MIN;
    else if (event.key === "End") next = maxNotesWidth();
    else return;

    event.preventDefault();
    setNotesPanelWidth(next, true);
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
          notes: notesOpen,
          notesWidth: notesPanelWidth,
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

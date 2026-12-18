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

    if (name === "booking" && typeof bookingRevealSelectedDay === "function") {
      bookingRevealSelectedDay();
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

  /* ---------- Онлайн-запись ---------- */

  var bookingDialog = document.getElementById("booking-dialog");
  var bookingForm = document.getElementById("booking-form");
  var bookingSuccess = bookingDialog ? bookingDialog.querySelector(".booking-success") : null;
  var bookingRevealSelectedDay;

  if (
    bookingDialog &&
    bookingForm &&
    bookingSuccess &&
    bookingDialog.querySelector("[data-booking-days]") &&
    bookingDialog.querySelector("[data-booking-slots]")
  ) {
    var bookingDays = bookingDialog.querySelector("[data-booking-days]");
    var bookingSlots = bookingDialog.querySelector("[data-booking-slots]");
    var bookingWeekLabel = bookingDialog.querySelector("[data-booking-week-label]");
    var bookingWeekPrev = bookingDialog.querySelector('[data-booking-week="-1"]');
    var bookingWeekNext = bookingDialog.querySelector('[data-booking-week="1"]');
    var bookingSlotsTitle = bookingDialog.querySelector("[data-booking-slots-title]");
    var bookingSlotsDate = bookingDialog.querySelector("[data-booking-slots-date]");
    var bookingError = bookingDialog.querySelector("[data-booking-error]");
    var bookingHint = bookingDialog.querySelector("[data-booking-hint]");
    var bookingNext = bookingDialog.querySelector("[data-booking-next]");
    var bookingEdit = bookingDialog.querySelector("[data-booking-edit]");
    var bookingSummaryDate = bookingDialog.querySelector("[data-booking-summary-date]");
    var bookingSummaryTime = bookingDialog.querySelector("[data-booking-summary-time]");
    var bookingSuccessDate = bookingDialog.querySelector("[data-booking-success-date]");
    var bookingSuccessTime = bookingDialog.querySelector("[data-booking-success-time]");
    var bookingStepItems = Array.prototype.slice.call(bookingDialog.querySelectorAll("[data-booking-step-indicator]"));
    var bookingStepSections = Array.prototype.slice.call(bookingDialog.querySelectorAll("[data-booking-step]"));
    var bookingPhone = bookingForm.querySelector("input[type='tel']");
    var bookingDoctorName = bookingDialog.querySelector(".booking-doctor__name");

    var BOOKING_WEEKDAYS_SHORT = ["Вс", "Пн", "Вт", "Ср", "Чт", "Пт", "Сб"];
    var BOOKING_WEEKDAYS_FULL = ["воскресенье", "понедельник", "вторник", "среда", "четверг", "пятница", "суббота"];
    var BOOKING_MONTHS = ["января", "февраля", "марта", "апреля", "мая", "июня", "июля", "августа", "сентября", "октября", "ноября", "декабря"];
    var BOOKING_DAY_STATUS = { free: "Свободно", busy: "Мест нет", off: "Недоступно" };
    var BOOKING_MAX_WEEK_OFFSET = 7;

    var makeBookingSlots = function (startHour, startMinute, count) {
      var result = [];
      var start = startHour * 60 + startMinute;
      for (var i = 0; i < count; i++) {
        var minutes = start + i * 30;
        var hoursPart = Math.floor(minutes / 60);
        var minutesPart = minutes % 60;
        result.push((hoursPart < 10 ? "0" : "") + hoursPart + ":" + (minutesPart < 10 ? "0" : "") + minutesPart);
      }
      return result;
    };

    // На странице врача сетка следует расписанию из макета:
    // чётные дни 15:00–20:00, нечётные — 08:00–13:00.
    var BOOKING_DOCTOR_EVEN_SLOTS = makeBookingSlots(15, 0, 10);
    var BOOKING_DOCTOR_ODD_SLOTS = makeBookingSlots(8, 0, 10);
    var BOOKING_CLINIC_SLOTS = makeBookingSlots(9, 0, 8).concat(makeBookingSlots(14, 0, 8));

    var bookingToday = new Date();
    var bookingWeekOffset = 0;
    var bookingSelectedDate = "";
    var bookingSelectedTime = "";

    var startOfBookingDay = function (date) {
      return new Date(date.getFullYear(), date.getMonth(), date.getDate());
    };

    var addBookingDays = function (date, amount) {
      return new Date(date.getFullYear(), date.getMonth(), date.getDate() + amount);
    };

    var bookingMonday = function (date) {
      return addBookingDays(date, -((date.getDay() + 6) % 7));
    };

    var bookingDateKey = function (date) {
      var month = date.getMonth() + 1;
      var day = date.getDate();
      return date.getFullYear() + "-" + (month < 10 ? "0" : "") + month + "-" + (day < 10 ? "0" : "") + day;
    };

    var parseBookingDateKey = function (key) {
      var parts = key.split("-");
      return new Date(Number(parts[0]), Number(parts[1]) - 1, Number(parts[2]));
    };

    var bookingWeekStart = function (offset) {
      return addBookingDays(bookingMonday(bookingToday), offset * 7);
    };

    var bookingWeekOffsetFor = function (date) {
      var start = bookingMonday(bookingToday);
      return Math.floor(Math.round((startOfBookingDay(date) - start) / 86400000) / 7);
    };

    // Прошлые дни и воскресенья недоступны, среда и суббота заняты,
    // остальные дни — свободны. Так в каждой неделе видны все три состояния.
    var getBookingDayStatus = function (date) {
      if (startOfBookingDay(date) < bookingToday) return "off";
      var weekday = date.getDay();
      if (weekday === 0) return "off";
      if (weekday === 3 || weekday === 6) return "busy";
      return "free";
    };

    var getBookingSlots = function (date) {
      if (bookingDoctorName) {
        return date.getDate() % 2 === 0 ? BOOKING_DOCTOR_EVEN_SLOTS : BOOKING_DOCTOR_ODD_SLOTS;
      }
      return BOOKING_CLINIC_SLOTS;
    };

    var isBookingSlotBusy = function (key, time) {
      var text = key + "|" + time;
      var hash = 0;
      for (var i = 0; i < text.length; i++) {
        hash = (hash * 31 + text.charCodeAt(i)) >>> 0;
      }
      return hash % 3 === 0;
    };

    var formatBookingWeek = function (start, end) {
      var startMonth = BOOKING_MONTHS[start.getMonth()];
      var endMonth = BOOKING_MONTHS[end.getMonth()];
      if (start.getMonth() === end.getMonth() && start.getFullYear() === end.getFullYear()) {
        return start.getDate() + " – " + end.getDate() + " " + endMonth + " " + end.getFullYear();
      }
      if (start.getFullYear() === end.getFullYear()) {
        return start.getDate() + " " + startMonth + " – " + end.getDate() + " " + endMonth + " " + end.getFullYear();
      }
      return (
        start.getDate() + " " + startMonth + " " + start.getFullYear() + " – " +
        end.getDate() + " " + endMonth + " " + end.getFullYear()
      );
    };

    var formatBookingDay = function (date, withYear) {
      var weekday = BOOKING_WEEKDAYS_FULL[date.getDay()];
      var label = weekday.charAt(0).toUpperCase() + weekday.slice(1) + ", " + date.getDate() + " " + BOOKING_MONTHS[date.getMonth()];
      return withYear ? label + " " + date.getFullYear() : label;
    };

    var formatBookingTicketDate = function (date) {
      return (
        date.getDate() + " " + BOOKING_MONTHS[date.getMonth()] + " " + date.getFullYear() +
        ", " + BOOKING_WEEKDAYS_FULL[date.getDay()]
      );
    };

    var findFirstBookingDate = function () {
      for (var offset = 0; offset <= BOOKING_MAX_WEEK_OFFSET * 7 + 6; offset++) {
        var date = addBookingDays(bookingToday, offset);
        if (getBookingDayStatus(date) === "free") return date;
      }
      return null;
    };

    var hideBookingError = function () {
      bookingError.hidden = true;
      bookingError.textContent = "";
    };

    var showBookingError = function (message) {
      bookingError.textContent = message;
      bookingError.hidden = false;
    };

    var updateBookingActions = function () {
      var ready = Boolean(bookingSelectedDate && bookingSelectedTime);
      if (ready) {
        bookingHint.textContent = "Выбрано время: " + bookingSelectedTime;
      } else {
        bookingHint.textContent = bookingSelectedDate ? "Выберите время приёма" : "Выберите другую неделю";
      }
      bookingHint.classList.toggle("is-ready", ready);
    };

    var renderBookingSlots = function () {
      hideBookingError();

      if (!bookingSelectedDate) {
        bookingSlotsTitle.textContent = "Свободное время";
        bookingSlotsDate.textContent = "";
        bookingSlots.innerHTML = '<p class="booking-slots__empty">На этой неделе нет свободных дней для записи — выберите следующую неделю.</p>';
        updateBookingActions();
        return;
      }

      var date = parseBookingDateKey(bookingSelectedDate);
      var slots = getBookingSlots(date);
      bookingSlotsTitle.textContent = "Свободное время";
      bookingSlotsDate.textContent = formatBookingDay(date, false);

      var html = "";
      for (var i = 0; i < slots.length; i++) {
        var time = slots[i];
        if (isBookingSlotBusy(bookingSelectedDate, time)) {
          html +=
            '<button class="booking-slot is-busy" type="button" disabled aria-label="' + time + ' — занято">' +
              '<span class="booking-slot__time">' + time + '</span>' +
              '<span class="booking-slot__state">занято</span>' +
            "</button>";
        } else {
          var selected = time === bookingSelectedTime;
          html +=
            '<button class="booking-slot' + (selected ? " is-selected" : "") + '" type="button" data-booking-slot="' + time + '" ' +
              'aria-pressed="' + (selected ? "true" : "false") + '" aria-label="' + time + ' — свободно">' +
              '<span class="booking-slot__time">' + time + "</span>" +
            "</button>";
        }
      }

      bookingSlots.innerHTML = html;
      updateBookingActions();
    };

    var updateBookingDaySelection = function () {
      var buttons = bookingDays.querySelectorAll("[data-booking-day]");
      Array.prototype.forEach.call(buttons, function (button) {
        var selected = button.getAttribute("data-booking-day") === bookingSelectedDate;
        button.classList.toggle("is-selected", selected);
        if (!button.disabled) button.setAttribute("aria-pressed", String(selected));
      });
    };

    var renderBookingWeek = function () {
      var start = bookingWeekStart(bookingWeekOffset);
      var end = addBookingDays(start, 6);
      bookingWeekLabel.textContent = formatBookingWeek(start, end);
      bookingWeekPrev.disabled = bookingWeekOffset <= 0;
      bookingWeekNext.disabled = bookingWeekOffset >= BOOKING_MAX_WEEK_OFFSET;

      var html = "";
      for (var i = 0; i < 7; i++) {
        var date = addBookingDays(start, i);
        var key = bookingDateKey(date);
        var status = getBookingDayStatus(date);
        var selected = key === bookingSelectedDate;
        var label = formatBookingDay(date, false) + " — " + BOOKING_DAY_STATUS[status].toLowerCase();
        html +=
          '<button class="booking-day is-' + status + (selected ? " is-selected" : "") + '" type="button" data-booking-day="' + key + '"' +
            (status === "free" ? ' aria-pressed="' + (selected ? "true" : "false") + '"' : " disabled") +
            ' aria-label="' + label + '">' +
            '<span class="booking-day__weekday">' + BOOKING_WEEKDAYS_SHORT[date.getDay()] + "</span>" +
            '<span class="booking-day__num">' + date.getDate() + "</span>" +
            '<span class="booking-day__status">' + BOOKING_DAY_STATUS[status] + "</span>" +
          "</button>";
      }

      bookingDays.innerHTML = html;
    };

    var selectBookingDate = function (key) {
      if (bookingSelectedDate !== key) bookingSelectedTime = "";
      bookingSelectedDate = key;
      updateBookingDaySelection();
      renderBookingSlots();
    };

    bookingRevealSelectedDay = function () {
      if (bookingDays.scrollWidth <= bookingDays.clientWidth + 1) return;
      var selected = bookingDays.querySelector(".booking-day.is-selected");
      if (!selected) return;

      var daysRect = bookingDays.getBoundingClientRect();
      var selectedRect = selected.getBoundingClientRect();
      if (selectedRect.left < daysRect.left || selectedRect.right > daysRect.right) {
        bookingDays.scrollLeft +=
          (selectedRect.left + selectedRect.width / 2) - (daysRect.left + daysRect.width / 2);
      }
    };

    var chooseBookingWeek = function (offset) {
      bookingWeekOffset = Math.max(0, Math.min(BOOKING_MAX_WEEK_OFFSET, offset));
      var start = bookingWeekStart(bookingWeekOffset);
      var firstFree = null;

      for (var i = 0; i < 7; i++) {
        var date = addBookingDays(start, i);
        if (getBookingDayStatus(date) === "free") {
          firstFree = date;
          break;
        }
      }

      bookingSelectedTime = "";
      bookingSelectedDate = firstFree ? bookingDateKey(firstFree) : "";
      renderBookingWeek();
      renderBookingSlots();
      bookingRevealSelectedDay();
    };

    var goToBookingStep = function (step) {
      Array.prototype.forEach.call(bookingStepSections, function (section) {
        section.hidden = Number(section.getAttribute("data-booking-step")) !== step;
      });

      Array.prototype.forEach.call(bookingStepItems, function (item) {
        var itemStep = Number(item.getAttribute("data-booking-step-indicator"));
        item.classList.toggle("is-active", itemStep === step);
        item.classList.toggle("is-done", itemStep < step);
        if (itemStep === step) {
          item.setAttribute("aria-current", "step");
        } else {
          item.removeAttribute("aria-current");
        }
      });

      if (step === 2 && bookingSelectedDate) {
        var date = parseBookingDateKey(bookingSelectedDate);
        bookingSummaryDate.textContent = formatBookingDay(date, false);
        bookingSummaryTime.textContent = bookingSelectedTime;
      } else if (step === 3 && bookingSelectedDate) {
        var successDate = parseBookingDateKey(bookingSelectedDate);
        bookingSuccessDate.textContent = formatBookingTicketDate(successDate);
        bookingSuccessTime.textContent = bookingSelectedTime;
      }
    };

    var resetBooking = function () {
      bookingToday = startOfBookingDay(new Date());
      bookingSelectedTime = "";
      hideBookingError();
      bookingForm.reset();
      if (bookingPhone) bookingPhone.setCustomValidity("");

      var firstFree = findFirstBookingDate();
      bookingWeekOffset = firstFree ? Math.max(0, bookingWeekOffsetFor(firstFree)) : 0;
      bookingSelectedDate = firstFree ? bookingDateKey(firstFree) : "";
      renderBookingWeek();
      renderBookingSlots();
      goToBookingStep(1);
    };

    bookingDays.addEventListener("click", function (event) {
      var button = event.target.closest("[data-booking-day]");
      if (!button || button.disabled) return;
      selectBookingDate(button.getAttribute("data-booking-day"));
    });

    bookingSlots.addEventListener("click", function (event) {
      var button = event.target.closest("[data-booking-slot]");
      if (!button || button.disabled) return;

      bookingSelectedTime = button.getAttribute("data-booking-slot");
      hideBookingError();

      Array.prototype.forEach.call(bookingSlots.querySelectorAll("[data-booking-slot]"), function (item) {
        var selected = item === button;
        item.classList.toggle("is-selected", selected);
        item.setAttribute("aria-pressed", String(selected));
      });

      updateBookingActions();
    });

    bookingWeekPrev.addEventListener("click", function () {
      chooseBookingWeek(bookingWeekOffset - 1);
    });

    bookingWeekNext.addEventListener("click", function () {
      chooseBookingWeek(bookingWeekOffset + 1);
    });

    bookingNext.addEventListener("click", function () {
      if (!bookingSelectedDate || !bookingSelectedTime) {
        showBookingError("Выберите время приёма.");
        var firstSlot = bookingSlots.querySelector("[data-booking-slot]");
        if (firstSlot) firstSlot.focus();
        return;
      }

      goToBookingStep(2);
      var nameField = bookingForm.querySelector("input[name='name']");
      if (nameField) nameField.focus();
    });

    bookingEdit.addEventListener("click", function () {
      goToBookingStep(1);
      var selectedDay = bookingDays.querySelector(".booking-day.is-selected");
      if (selectedDay) selectedDay.focus();
    });

    if (bookingPhone) {
      bookingPhone.addEventListener("input", function () {
        bookingPhone.setCustomValidity("");
      });
    }

    bookingForm.addEventListener("submit", function (event) {
      event.preventDefault();

      if (bookingPhone) {
        var digits = normalizePhone(bookingPhone.value);
        bookingPhone.setCustomValidity(
          digits.length < 10 || digits.length > 15 ? "Введите телефон в формате +7 (___) ___-__-__" : ""
        );
      }

      if (!bookingForm.reportValidity()) return;

      if (!bookingSelectedDate || !bookingSelectedTime) {
        showBookingError("Выберите время приёма.");
        goToBookingStep(1);
        return;
      }

      goToBookingStep(3);
      var doneButton = bookingSuccess.querySelector("[data-close]");
      if (doneButton) doneButton.focus();
    });

    bookingDialog.addEventListener("close", function () {
      resetBooking();
    });

    resetBooking();
  }

  /* ---------- Формы ---------- */

  function resetDialog(dialog) {
    if (dialog.id === "booking-dialog") return;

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
    // «Записаться на приём» ведёт мастер онлайн-записи — у него свой обработчик.
    if (!form || form.closest("#booking-dialog")) return;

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

  /* ---------- Карусель отзывов ---------- */

  var reviewsViewport = document.querySelector(".reviews__viewport");
  var reviewsTrack = document.querySelector("[data-reviews-track]");
  var reviewsPrev = document.querySelector("[data-reviews-prev]");
  var reviewsNext = document.querySelector("[data-reviews-next]");

  if (reviewsViewport && reviewsTrack) {
    var reviewCards = Array.prototype.slice.call(reviewsTrack.children);
    var reviewsIndex = Math.min(1, Math.max(0, reviewCards.length - 1));
    var reviewsFrame = 0;

    var layoutReviews = function () {
      if (!reviewCards.length) return;

      var gap = parseFloat(window.getComputedStyle(reviewsTrack).columnGap) || 30;
      var cardWidth = reviewCards[0].getBoundingClientRect().width;
      var viewportWidth = reviewsViewport.clientWidth;
      var offset = (viewportWidth - cardWidth) / 2 - reviewsIndex * (cardWidth + gap);

      reviewsTrack.style.transform = "translateX(" + offset + "px)";
    };

    var queueReviewsLayout = function () {
      window.cancelAnimationFrame(reviewsFrame);
      reviewsFrame = window.requestAnimationFrame(layoutReviews);
    };

    var showReview = function (direction) {
      if (reviewCards.length < 2) return;
      reviewsIndex = (reviewsIndex + direction + reviewCards.length) % reviewCards.length;
      layoutReviews();
    };

    if (reviewsPrev) {
      reviewsPrev.addEventListener("click", function () {
        showReview(-1);
      });
    }

    if (reviewsNext) {
      reviewsNext.addEventListener("click", function () {
        showReview(1);
      });
    }

    window.addEventListener("resize", queueReviewsLayout);
    layoutReviews();

    if (document.fonts && document.fonts.ready) {
      document.fonts.ready.then(queueReviewsLayout);
    }
  }

  /* ---------- Стрелки в блоке врачей ---------- */

  var doctorsTrack = document.querySelector("[data-doctors-track]");
  var doctorsPrev = document.querySelector("[data-doctors-prev]");
  var doctorsNext = document.querySelector("[data-doctors-next]");

  if (doctorsTrack) {
    var scrollDoctors = function (direction) {
      var card = doctorsTrack.firstElementChild;
      var step = card ? card.getBoundingClientRect().width + 30 : 380;
      doctorsTrack.parentElement.scrollBy({ left: direction * step, behavior: "smooth" });
    };

    if (doctorsPrev) {
      doctorsPrev.addEventListener("click", function () {
        scrollDoctors(-1);
      });
    }

    if (doctorsNext) {
      doctorsNext.addEventListener("click", function () {
        scrollDoctors(1);
      });
    }
  }

  /* ---------- Форма внизу страницы ---------- */

  var leadForm = document.getElementById("lead-form");

  if (leadForm) {
    var leadPhone = leadForm.querySelector("input[type='tel']");
    var leadSuccess = leadForm.querySelector(".lead-form__success");

    if (leadPhone) {
      leadPhone.addEventListener("input", function () {
        leadPhone.setCustomValidity("");
      });
    }

    leadForm.addEventListener("submit", function (event) {
      event.preventDefault();

      if (leadPhone) {
        var digits = normalizePhone(leadPhone.value);
        leadPhone.setCustomValidity(
          digits.length < 10 || digits.length > 15 ? "Введите телефон в формате +7 (___) ___-__-__" : ""
        );
      }

      if (!leadForm.reportValidity()) return;

      leadForm.classList.add("is-sent");
      if (leadSuccess) {
        leadSuccess.hidden = false;
        leadSuccess.setAttribute("tabindex", "-1");
        leadSuccess.focus();
      }
    });
  }

  /* ---------- Меню на десктопе ---------- */

  var desktop = window.matchMedia("(min-width: 1800px)");
  desktop.addEventListener("change", function (event) {
    if (event.matches && menuDialog.open) menuDialog.close();
  });
})();

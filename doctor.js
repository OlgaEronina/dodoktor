(function () {
  "use strict";

  /* ---------- Вкладки страницы врача ---------- */

  var tabs = Array.prototype.slice.call(document.querySelectorAll("[data-doctor-tab]"));
  var panels = Array.prototype.slice.call(document.querySelectorAll("[data-doctor-panel]"));

  function activateTab(name, moveFocus) {
    var activeTab = null;

    tabs.forEach(function (tab) {
      var isActive = tab.getAttribute("data-doctor-tab") === name;
      tab.classList.toggle("is-active", isActive);
      tab.setAttribute("aria-selected", String(isActive));
      tab.tabIndex = isActive ? 0 : -1;
      if (isActive) activeTab = tab;
    });

    panels.forEach(function (panel) {
      panel.hidden = panel.getAttribute("data-doctor-panel") !== name;
    });

    if (moveFocus && activeTab) activeTab.focus();
  }

  tabs.forEach(function (tab) {
    tab.addEventListener("click", function () {
      activateTab(tab.getAttribute("data-doctor-tab"), false);
    });
  });

  var tabList = document.querySelector(".doctor-tabs__inner");

  if (tabList) {
    tabList.addEventListener("keydown", function (event) {
      var keys = ["ArrowLeft", "ArrowRight", "Home", "End"];
      if (keys.indexOf(event.key) === -1) return;

      var index = tabs.indexOf(document.activeElement);
      if (index === -1) return;

      event.preventDefault();

      if (event.key === "Home") {
        index = 0;
      } else if (event.key === "End") {
        index = tabs.length - 1;
      } else if (event.key === "ArrowRight") {
        index = (index + 1) % tabs.length;
      } else {
        index = (index - 1 + tabs.length) % tabs.length;
      }

      activateTab(tabs[index].getAttribute("data-doctor-tab"), true);
    });
  }

  var initialTab = window.location.hash.replace("#", "");
  if (initialTab === "reviews" || initialTab === "schedule") {
    activateTab(initialTab, false);
  }

  /* ---------- «Подробнее» в повышении квалификации ---------- */

  var qualification = document.getElementById("qualification");
  var qualificationMore = document.getElementById("qualification-more");

  if (qualification && qualificationMore) {
    qualificationMore.addEventListener("click", function () {
      var expanded = qualification.classList.toggle("is-expanded");
      qualificationMore.textContent = expanded ? "Свернуть" : "Подробнее";
      qualificationMore.setAttribute("aria-expanded", String(expanded));
    });
  }

  /* ---------- Форма отзыва ---------- */

  var reviewDialog = document.getElementById("review-dialog");
  var reviewForm = document.getElementById("review-form");
  var reviewSuccess = reviewDialog ? reviewDialog.querySelector(".dialog__success") : null;

  if (!reviewDialog || !reviewForm || !reviewSuccess) return;

  var reviewPhone = reviewForm.querySelector("input[type='tel']");
  var ratingInput = reviewForm.querySelector("input[name='rating']");
  var ratingError = document.getElementById("review-rating-error");
  var ratingValue = reviewForm.querySelector(".review-form__rate-value");
  var starButtons = Array.prototype.slice.call(reviewForm.querySelectorAll(".review-stars__item"));
  var selectedRating = 0;

  function paintStars(count) {
    starButtons.forEach(function (button, index) {
      var filled = index < count;
      var image = button.querySelector("img");
      if (image) image.src = filled ? "assets/icon-star-on.svg" : "assets/icon-star-off.svg";
      button.setAttribute("aria-pressed", String(index === selectedRating - 1));
    });

    if (ratingValue) ratingValue.textContent = count + "/5";
  }

  function setRating(value) {
    selectedRating = value;
    if (ratingInput) ratingInput.value = String(value);
    if (ratingError) ratingError.hidden = true;
    paintStars(value);
  }

  starButtons.forEach(function (button) {
    button.addEventListener("click", function () {
      setRating(Number(button.getAttribute("data-rating")));
    });

    button.addEventListener("mouseenter", function () {
      paintStars(Number(button.getAttribute("data-rating")));
    });

    button.addEventListener("focus", function () {
      paintStars(Number(button.getAttribute("data-rating")));
    });

    button.addEventListener("mouseleave", function () {
      paintStars(selectedRating);
    });

    button.addEventListener("blur", function () {
      paintStars(selectedRating);
    });
  });

  if (reviewPhone) {
    reviewPhone.addEventListener("input", function () {
      reviewPhone.setCustomValidity("");
    });
  }

  function resetRating() {
    selectedRating = 0;
    if (ratingInput) ratingInput.value = "";
    if (ratingError) ratingError.hidden = true;
    paintStars(0);
  }

  reviewDialog.addEventListener("close", resetRating);

  reviewForm.addEventListener("submit", function (event) {
    event.preventDefault();

    if (reviewPhone) {
      var digits = reviewPhone.value.replace(/[^\d]/g, "");
      reviewPhone.setCustomValidity(
        digits.length < 10 || digits.length > 15 ? "Введите телефон в формате +7 (___) ___-__-__" : ""
      );
    }

    var ratingIsSet = selectedRating > 0;
    if (ratingError) ratingError.hidden = ratingIsSet;

    if (!reviewForm.reportValidity() || !ratingIsSet) {
      if (!ratingIsSet && starButtons[0]) starButtons[0].focus();
      return;
    }

    reviewForm.hidden = true;
    reviewSuccess.hidden = false;

    var nextButton = reviewSuccess.querySelector("button");
    if (nextButton) nextButton.focus();
  });
})();

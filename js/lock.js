(function () {
  "use strict";

  const scene = document.querySelector('[data-scene="lock"]');
  const keys = Array.from(scene.querySelectorAll(".lock-key"));
  const digitsKeys = new Map(
    Array.from(scene.querySelectorAll("[data-digit]"), (key) => [key.dataset.digit, key])
  );
  const slots = Array.from(scene.querySelectorAll(".lock-pin-slot"));
  const message = scene.querySelector(".lock-message");
  const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
  let entered = [];
  let locked = false;
  let wrongTimer = 0;
  let unlockTimer = 0;

  keys.forEach((key, index) => {
    key.style.setProperty("--key-order", index);
    key.addEventListener("click", () => {
      if (key.hasAttribute("data-delete")) {
        removeDigit(key);
      } else {
        addDigit(key.dataset.digit, key);
      }
    });
  });

  slots.forEach((slot, index) => {
    slot.style.setProperty("--slot-order", index);
    slot.setAttribute("aria-label", `Digit ${index + 1}, empty`);
  });

  function renderDigits() {
    slots.forEach((slot, index) => {
      const digit = entered[index] || "";
      slot.querySelector(".lock-pin-digit").textContent = digit;
      slot.classList.toggle("is-filled", Boolean(digit));
      slot.setAttribute("aria-label", `Digit ${index + 1}, ${digit ? "entered" : "empty"}`);
    });
  }

  function animateKey(key) {
    if (!key) return;
    key.classList.remove("is-pressed");
    void key.offsetWidth;
    key.classList.add("is-pressed");
    window.setTimeout(() => key.classList.remove("is-pressed"), 520);
  }

  function sendSpark(key, slot) {
    if (!key || reducedMotion.matches) return;
    const keyRect = key.getBoundingClientRect();
    const slotRect = slot.getBoundingClientRect();
    const spark = document.createElement("span");
    spark.className = "lock-spark";
    spark.setAttribute("aria-hidden", "true");
    spark.style.left = `${keyRect.left + keyRect.width / 2}px`;
    spark.style.top = `${keyRect.top + keyRect.height / 2}px`;
    spark.style.setProperty("--spark-x", `${slotRect.left + slotRect.width / 2 - keyRect.left - keyRect.width / 2}px`);
    spark.style.setProperty("--spark-y", `${slotRect.top + slotRect.height / 2 - keyRect.top - keyRect.height / 2}px`);
    document.body.appendChild(spark);
    window.setTimeout(() => spark.remove(), 650);
  }

  function addDigit(digit, key) {
    if (locked || entered.length >= slots.length) return;
    animateKey(key);
    message.textContent = "";

    const nextIndex = entered.length;
    entered.push(digit);
    renderDigits();
    sendSpark(key, slots[nextIndex]);

    if (entered.length === slots.length) {
      if (entered.join("") === String(window.CONFIG.password)) {
        unlock();
      } else {
        showWrongCode();
      }
    }
  }

  function removeDigit(key) {
    if (locked || entered.length === 0) return;
    animateKey(key);
    message.textContent = "";
    entered.pop();
    renderDigits();
  }

  function showWrongCode() {
    locked = true;
    scene.classList.add("is-wrong");
    message.textContent = "Not quite. Think of us and try again.";
    slots.forEach((slot) => {
      const digit = slot.querySelector(".lock-pin-digit");
      digit.style.setProperty("--scatter-x", `${(Math.random() - 0.5) * 170}px`);
      digit.style.setProperty("--scatter-y", `${-30 - Math.random() * 110}px`);
      digit.style.setProperty("--scatter-rotation", `${(Math.random() - 0.5) * 90}deg`);
      slot.classList.add("is-scattering");
    });

    wrongTimer = window.setTimeout(() => {
      entered = [];
      locked = false;
      renderDigits();
      scene.classList.remove("is-wrong");
      slots.forEach((slot) => slot.classList.remove("is-scattering"));
    }, reducedMotion.matches ? 0 : 850);
  }

  function unlock() {
    locked = true;
    window.startMusic();
    scene.classList.add("is-unlocking");

    const centerX = window.innerWidth / 2;
    const centerY = window.innerHeight / 2;
    slots.forEach((slot, index) => {
      const digit = slot.querySelector(".lock-pin-digit");
      const rect = digit.getBoundingClientRect();
      digit.style.setProperty("--glide-x", `${centerX - rect.left - rect.width / 2}px`);
      digit.style.setProperty("--glide-y", `${centerY - rect.top - rect.height / 2}px`);
      digit.style.setProperty("--glide-delay", `${index * 65}ms`);
    });

    unlockTimer = window.setTimeout(() => {
      window.showScene("reveal");
    }, reducedMotion.matches ? 0 : 1380);
  }

  function enterLock() {
    window.clearTimeout(wrongTimer);
    window.clearTimeout(unlockTimer);
    entered = [];
    locked = false;
    message.textContent = "";
    renderDigits();
    scene.classList.remove("is-wrong", "is-unlocking", "lock-ready");

    if (reducedMotion.matches) {
      scene.classList.add("lock-ready");
    } else {
      window.requestAnimationFrame(() => scene.classList.add("lock-ready"));
    }
  }

  window.addEventListener("keydown", (event) => {
    if (scene.hidden || scene.hasAttribute("inert")) return;
    const target = event.target;
    if (target instanceof HTMLElement && (target.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(target.tagName))) return;

    if (/^\d$/.test(event.key)) {
      event.preventDefault();
      addDigit(event.key, digitsKeys.get(event.key));
    } else if (event.key === "Backspace" || event.key === "Delete") {
      event.preventDefault();
      removeDigit(scene.querySelector("[data-delete]"));
    }
  });

  window.addEventListener("scene:enter", (event) => {
    if (event.detail && event.detail.name === "lock") enterLock();
  });

  if (!scene.hidden) enterLock();
})();

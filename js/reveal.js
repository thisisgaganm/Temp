(function () {
  "use strict";

  const scene = document.querySelector('[data-scene="reveal"]');
  const numberRow = scene.querySelector(".reveal-number-row");
  const particleCanvas = scene.querySelector(".reveal-particle-canvas");
  const particleContext = particleCanvas.getContext("2d");
  const finalCopy = scene.querySelector(".reveal-final");
  const targets = Array.from(scene.querySelectorAll("[data-reveal-target]"));
  const openButton = scene.querySelector(".reveal-open-button");
  const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
  const sampler = document.createElement("canvas");
  const samplerContext = sampler.getContext("2d", { willReadFrequently: true });
  let canvasWidth = 0;
  let canvasHeight = 0;
  let pixelRatio = 1;
  let sequenceId = 0;
  let buttonTimer = 0;
  let resizeTimer = 0;
  let sequenceStarted = false;
  let buttonVisible = false;

  function resizeCanvas() {
    canvasWidth = scene.clientWidth || window.innerWidth;
    canvasHeight = scene.clientHeight || window.innerHeight;
    pixelRatio = Math.min(window.devicePixelRatio || 1, 2);
    particleCanvas.width = Math.round(canvasWidth * pixelRatio);
    particleCanvas.height = Math.round(canvasHeight * pixelRatio);
    particleContext.setTransform(pixelRatio, 0, 0, pixelRatio, 0, 0);
    sampler.width = canvasWidth;
    sampler.height = canvasHeight;
  }

  function scenePoint(element) {
    const rect = element.getBoundingClientRect();
    const sceneRect = scene.getBoundingClientRect();
    const scaleX = canvasWidth / Math.max(sceneRect.width, 1);
    const scaleY = canvasHeight / Math.max(sceneRect.height, 1);
    return {
      left: (rect.left - sceneRect.left) * scaleX,
      top: (rect.top - sceneRect.top) * scaleY,
      width: rect.width * scaleX,
      height: rect.height * scaleY
    };
  }

  function canvasFont(element) {
    const style = window.getComputedStyle(element);
    return `${style.fontStyle} ${style.fontVariant} ${style.fontWeight} ${style.fontSize} ${style.fontFamily}`;
  }

  function fontForNameAt(size) {
    return `400 ${size}px ${window.getComputedStyle(targets[3]).fontFamily}`;
  }

  function readDigits() {
    const digits = Array.from(
      document.querySelectorAll('[data-scene="lock"] .lock-pin-digit'),
      (element) => element.textContent.trim()
    ).filter(Boolean);

    return (digits.length === 4 ? digits : Array.from(String(window.CONFIG.password).slice(0, 4)));
  }

  function populateNumberRow(digits) {
    numberRow.replaceChildren();
    digits.forEach((digit, index) => {
      const element = document.createElement("span");
      element.className = "reveal-start-digit";
      element.dataset.slot = String(index);
      element.textContent = digit;
      numberRow.appendChild(element);
    });
  }

  function fitNameToViewport() {
    const nameElement = targets[3];
    const name = nameElement.textContent;
    const measuringContext = samplerContext;
    measuringContext.font = fontForNameAt(100);
    const measuredWidth = measuringContext.measureText(name).width;
    if (!measuredWidth) return;

    const availableWidth = Math.max(180, window.innerWidth - 48);
    const fittedPixels = Math.min(144, (availableWidth / measuredWidth) * 100);
    nameElement.style.setProperty("--name-fluid-size", `${(fittedPixels / window.innerWidth) * 100}vw`);
  }

  function sampleText(element) {
    const bounds = scenePoint(element);
    const pad = 5;
    const left = Math.max(0, Math.floor(bounds.left) - pad);
    const top = Math.max(0, Math.floor(bounds.top) - pad);
    const right = Math.min(canvasWidth, Math.ceil(bounds.left + bounds.width) + pad);
    const bottom = Math.min(canvasHeight, Math.ceil(bounds.top + bounds.height) + pad);
    const sampleWidth = Math.max(1, right - left);
    const sampleHeight = Math.max(1, bottom - top);

    samplerContext.clearRect(0, 0, canvasWidth, canvasHeight);
    samplerContext.font = canvasFont(element);
    samplerContext.textAlign = "center";
    samplerContext.textBaseline = "middle";
    samplerContext.fillStyle = "#ffffff";
    samplerContext.fillText(
      element.textContent.trim(),
      bounds.left + bounds.width / 2,
      bounds.top + bounds.height / 2
    );

    const image = samplerContext.getImageData(left, top, sampleWidth, sampleHeight);
    const area = sampleWidth * sampleHeight;
    const step = Math.max(2, Math.ceil(Math.sqrt(area / 1250)));
    const points = [];
    for (let y = 0; y < sampleHeight; y += step) {
      for (let x = 0; x < sampleWidth; x += step) {
        if (image.data[(y * sampleWidth + x) * 4 + 3] > 70) {
          points.push({ x: left + x, y: top + y });
        }
      }
    }

    if (points.length === 0) {
      points.push({
        x: bounds.left + bounds.width / 2,
        y: bounds.top + bounds.height / 2
      });
    }
    return points;
  }

  function makeParticles(source, destination) {
    const fullCount = Math.min(950, Math.max(140, source.length, destination.length));
    const count = canvasWidth <= 600 ? Math.ceil(fullCount / 2) : fullCount;
    return Array.from({ length: count }, (_, index) => {
      const from = source[Math.floor(index * source.length / count) % source.length];
      const to = destination[Math.floor(index * destination.length / count) % destination.length];
      const angle = Math.random() * Math.PI * 2;
      const distance = 18 + Math.random() * 62;
      return {
        from,
        to,
        scatter: {
          x: from.x + Math.cos(angle) * distance,
          y: from.y + Math.sin(angle) * distance
        },
        radius: 0.7 + Math.random() * 1.3,
        phase: Math.random() * Math.PI * 2
      };
    });
  }

  function drawParticles(particles, progress, time) {
    particleContext.clearRect(0, 0, canvasWidth, canvasHeight);
    particleContext.shadowColor = "rgba(247, 199, 116, 0.9)";
    particleContext.shadowBlur = 7;

    for (const particle of particles) {
      let x;
      let y;
      if (progress < 0.34) {
        const phase = progress / 0.34;
        const eased = 1 - (1 - phase) ** 3;
        x = particle.from.x + (particle.scatter.x - particle.from.x) * eased;
        y = particle.from.y + (particle.scatter.y - particle.from.y) * eased;
      } else {
        const phase = (progress - 0.34) / 0.66;
        const eased = phase * phase * (3 - 2 * phase);
        x = particle.scatter.x + (particle.to.x - particle.scatter.x) * eased;
        y = particle.scatter.y + (particle.to.y - particle.scatter.y) * eased;
      }

      particleContext.globalAlpha = 0.68 + Math.sin(time / 120 + particle.phase) * 0.25;
      particleContext.fillStyle = "#F7C774";
      particleContext.beginPath();
      particleContext.arc(x, y, particle.radius, 0, Math.PI * 2);
      particleContext.fill();
    }
    particleContext.globalAlpha = 1;
    particleContext.shadowBlur = 0;
  }

  function animateMorph(particles, duration, currentSequence) {
    return new Promise((resolve) => {
      const startedAt = performance.now();
      function frame(time) {
        if (currentSequence !== sequenceId) {
          resolve();
          return;
        }
        const progress = Math.min((time - startedAt) / duration, 1);
        drawParticles(particles, progress, time);
        if (progress < 1) {
          window.requestAnimationFrame(frame);
        } else {
          resolve();
        }
      }
      window.requestAnimationFrame(frame);
    });
  }

  function showButton() {
    buttonVisible = true;
    openButton.classList.add("is-visible");
    openButton.removeAttribute("inert");
    openButton.setAttribute("aria-hidden", "false");
  }

  function finishSequence(currentSequence, showButtonImmediately) {
    if (currentSequence !== sequenceId) return;
    scene.classList.add("is-final");
    targets.forEach((target) => target.classList.add("is-visible"));
    finalCopy.setAttribute("aria-hidden", "false");
    numberRow.querySelectorAll(".reveal-start-digit").forEach((digit) => digit.classList.add("is-dissolving"));
    particleContext.clearRect(0, 0, canvasWidth, canvasHeight);
    particleCanvas.style.opacity = "0";
    window.clearTimeout(buttonTimer);
    if (showButtonImmediately) {
      showButton();
    } else {
      buttonTimer = window.setTimeout(showButton, 2000);
    }
  }

  function skipToFinal() {
    if (!sequenceStarted || buttonVisible) return;
    window.clearTimeout(buttonTimer);
    sequenceId += 1;
    finishSequence(sequenceId, true);
  }

  async function runSequence(currentSequence) {
    resizeCanvas();
    const numberElements = Array.from(numberRow.querySelectorAll(".reveal-start-digit"));
    const fontLoads = [
      ...targets.map((target) => document.fonts.load(canvasFont(target), target.textContent.trim())),
      ...numberElements.map((element) => document.fonts.load(canvasFont(element), element.textContent))
    ];
    fontLoads.push(document.fonts.load(fontForNameAt(100), targets[3].textContent));
    await Promise.all(fontLoads).catch((error) => {
      console.warn("Reveal font loading failed; configured font fallbacks will be used.", error);
    });
    await new Promise((resolve) => window.requestAnimationFrame(resolve));
    if (currentSequence !== sequenceId) return;

    fitNameToViewport();
    resizeCanvas();
    await new Promise((resolve) => window.requestAnimationFrame(resolve));
    if (currentSequence !== sequenceId) return;

    if (reducedMotion.matches || !particleContext || !samplerContext) {
      finishSequence(currentSequence, false);
      return;
    }

    for (let index = 0; index < targets.length; index += 1) {
      if (currentSequence !== sequenceId) return;
      const sourceDigit = numberElements[index];
      const target = targets[index];
      const particles = makeParticles(sampleText(sourceDigit), sampleText(target));
      sourceDigit.classList.add("is-dissolving");
      particleCanvas.style.opacity = "1";
      await animateMorph(particles, 1050, currentSequence);
      if (currentSequence !== sequenceId) return;

      target.classList.add("is-visible");
      particleCanvas.style.opacity = "0";
      await new Promise((resolve) => window.setTimeout(resolve, 260));
      if (currentSequence !== sequenceId) return;
      particleContext.clearRect(0, 0, canvasWidth, canvasHeight);
      particleCanvas.style.opacity = "1";
    }

    finishSequence(currentSequence, false);
  }

  function enterReveal() {
    window.clearTimeout(buttonTimer);
    sequenceId += 1;
    const currentSequence = sequenceId;
    sequenceStarted = true;
    buttonVisible = false;
    scene.classList.remove("is-final");
    finalCopy.setAttribute("aria-hidden", "true");
    openButton.classList.remove("is-visible");
    openButton.setAttribute("aria-hidden", "true");
    openButton.setAttribute("inert", "");
    particleCanvas.style.opacity = "1";
    particleContext.clearRect(0, 0, canvasWidth, canvasHeight);
    targets.forEach((target) => target.classList.remove("is-visible"));

    const digits = readDigits();
    populateNumberRow(digits);
    targets[3].textContent = window.CONFIG.herName;
    runSequence(currentSequence);
  }

  scene.addEventListener("click", (event) => {
    if (event.target.closest(".reveal-open-button") && buttonVisible) return;
    if (!buttonVisible && sequenceStarted) {
      event.preventDefault();
      skipToFinal();
    }
  });
  openButton.addEventListener("click", () => window.showScene("envelope"));
  window.addEventListener("scene:enter", (event) => {
    if (event.detail && event.detail.name === "reveal") enterReveal();
  });
  window.addEventListener("resize", () => {
    window.clearTimeout(resizeTimer);
    resizeTimer = window.setTimeout(() => {
      resizeCanvas();
      if (scene.classList.contains("is-active") && !scene.hidden && sequenceStarted) {
        enterReveal();
      }
    }, 120);
  });

  if (!scene.hidden) enterReveal();
})();

(function () {
  "use strict";

  const scene = document.querySelector('[data-scene="finale"]');
  const stage = scene.querySelector(".finale-stage");
  const heartArt = scene.querySelector(".finale-heart-art");
  const starLayer = scene.querySelector(".finale-star-layer");
  const linesSvg = scene.querySelector(".finale-lines");
  const name = scene.querySelector(".finale-name");
  const message = scene.querySelector(".finale-message");
  const replayButton = scene.querySelector(".finale-read-again");
  const letterScene = document.querySelector('[data-scene="letter"]');
  const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
  const measureCanvas = document.createElement("canvas");
  const measureContext = measureCanvas.getContext("2d");
  let timers = [];
  let travelFrame = 0;
  let resizeTimer = 0;
  let runId = 0;
  let viewportWidth = 0;
  let viewportHeight = 0;

  function schedule(callback, delay, currentRun) {
    const timer = window.setTimeout(() => {
      timers = timers.filter((activeTimer) => activeTimer !== timer);
      if (currentRun === runId) callback();
    }, delay);
    timers.push(timer);
  }

  function clearRun() {
    window.clearTimeout(resizeTimer);
    resizeTimer = 0;
    timers.forEach((timer) => window.clearTimeout(timer));
    timers = [];
    window.cancelAnimationFrame(travelFrame);
    heartArt.classList.remove("is-pulsing");
    heartArt.style.transform = "";
    linesSvg.replaceChildren();
    starLayer.replaceChildren();
    stage.querySelectorAll(".finale-tap-heart").forEach((heart) => heart.remove());
    if (Array.isArray(window.litStars)) {
      window.litStars.forEach((star) => {
        if (star.finaleElement) star.finaleElement = null;
      });
    }
    stage.classList.remove("is-complete");
  }

  function fitName() {
    if (!measureContext || !name.textContent) return;
    const style = window.getComputedStyle(name);
    measureContext.font = `400 100px ${style.fontFamily}`;
    const measuredWidth = measureContext.measureText(name.textContent).width;
    if (!measuredWidth) return;
    const availableWidth = Math.max(160, viewportWidth - 40);
    const fontSize = Math.min(96, (availableWidth / measuredWidth) * 100);
    name.style.setProperty("--finale-name-size", `${fontSize}px`);
  }

  function getHeartLayout(starCount) {
    viewportWidth = window.innerWidth;
    viewportHeight = window.innerHeight;
    const heartWidth = Math.min(viewportWidth * 0.85, viewportHeight * 0.6);
    const scale = Math.min(heartWidth / 32, 24);
    const centerX = viewportWidth / 2;
    const centerY = viewportHeight * 0.39;
    const points = Array.from({ length: starCount }, (_, index) => {
      const t = (index / starCount) * Math.PI * 2;
      const x = 16 * Math.sin(t) ** 3;
      const y = 13 * Math.cos(t) - 5 * Math.cos(2 * t) - 2 * Math.cos(3 * t) - Math.cos(4 * t);
      return { x: centerX + x * scale, y: centerY - y * scale };
    });

    name.style.left = `${centerX}px`;
    name.style.top = `${centerY + 3.2 * scale}px`;
    message.style.left = `${centerX}px`;
    message.style.top = `${viewportHeight * 0.82}px`;
    replayButton.style.left = `${centerX}px`;
    replayButton.style.top = `${viewportHeight * 0.91}px`;

    return points;
  }

  function ensureStars() {
    if (!Array.isArray(window.litStars)) window.litStars = [];
    const count = Math.max(16, window.litStars.length);
    while (window.litStars.length < count) {
      const screenX = Math.random();
      const screenY = Math.random();
      window.litStars.push({
        x: screenX * viewportWidth,
        y: screenY * viewportHeight,
        screenX,
        screenY
      });
    }
    return window.litStars;
  }

  function getStarStart(star) {
    const element = star.element;
    if (element && element.isConnected) {
      const rect = element.getBoundingClientRect();
      if (rect.width || rect.height) {
        return { x: rect.left + rect.width / 2, y: rect.top + rect.height / 2 };
      }
    }
    return {
      x: Number.isFinite(star.screenX)
        ? star.screenX * viewportWidth
        : (Number.isFinite(star.x) ? star.x : Math.random() * viewportWidth),
      y: Number.isFinite(star.screenY)
        ? star.screenY * viewportHeight
        : (Number.isFinite(star.y) ? star.y : Math.random() * viewportHeight)
    };
  }

  function moveStars(stars, points, currentRun) {
    stars.forEach((star, index) => {
      const start = getStarStart(star);
      const destination = points[index];
      const element = document.createElement("span");
      element.className = "finale-star";
      element.setAttribute("aria-hidden", "true");
      element.textContent = "✦";
      element.style.transform = `translate(${start.x}px, ${start.y}px)`;
      element.style.transitionDelay = reducedMotion.matches ? "0ms" : `${index * 24}ms`;
      starLayer.appendChild(element);
      star.finaleElement = element;
    });

    if (reducedMotion.matches) {
      stars.forEach((star, index) => {
        star.finaleElement.style.transform = `translate(${points[index].x}px, ${points[index].y}px)`;
      });
      return;
    }

    heartArt.getBoundingClientRect();
    travelFrame = window.requestAnimationFrame(() => {
      if (currentRun !== runId) return;
      stars.forEach((star, index) => {
        star.finaleElement.style.transform = `translate(${points[index].x}px, ${points[index].y}px)`;
      });
    });
  }

  function drawConnections(points) {
    linesSvg.setAttribute("viewBox", `0 0 ${viewportWidth} ${viewportHeight}`);
    linesSvg.setAttribute("preserveAspectRatio", "none");
    points.forEach((point, index) => {
      const next = points[(index + 1) % points.length];
      const length = Math.hypot(next.x - point.x, next.y - point.y);
      const line = document.createElementNS("http://www.w3.org/2000/svg", "path");
      line.classList.add("finale-line");
      line.setAttribute("d", `M ${point.x} ${point.y} L ${next.x} ${next.y}`);
      line.style.strokeDasharray = `${length}`;
      line.style.strokeDashoffset = `${length}`;
      line.style.transitionDelay = reducedMotion.matches ? "0ms" : `${index * 42}ms`;
      linesSvg.appendChild(line);
    });

    linesSvg.getBoundingClientRect();
    linesSvg.querySelectorAll(".finale-line").forEach((line) => {
      line.style.strokeDashoffset = "0";
      line.classList.add("is-connected");
    });
  }

  function showHeartBurst(x, y) {
    const stageRect = stage.getBoundingClientRect();
    const originX = x - stageRect.left;
    const originY = y - stageRect.top;
    const count = viewportWidth <= 420 ? 4 : 8;

    for (let index = 0; index < count; index += 1) {
      const heart = document.createElement("span");
      const angle = (Math.PI * 2 * index) / count + Math.random() * 0.45;
      const distance = 24 + Math.random() * 36;
      heart.className = "finale-tap-heart";
      heart.setAttribute("aria-hidden", "true");
      heart.textContent = "♥";
      heart.style.left = `${originX}px`;
      heart.style.top = `${originY}px`;
      heart.style.setProperty("--burst-x", `${Math.cos(angle) * distance}px`);
      heart.style.setProperty("--burst-y", `${Math.sin(angle) * distance}px`);
      stage.appendChild(heart);
      heart.addEventListener("animationend", () => heart.remove(), { once: true });
    }
  }

  function startFinale() {
    runId += 1;
    const currentRun = runId;
    clearRun();
    viewportWidth = window.innerWidth;
    viewportHeight = window.innerHeight;
    name.textContent = window.CONFIG.herName;
    letterScene.classList.add("is-folding-away");
    fitName();
    if (document.fonts && document.fonts.ready) {
      document.fonts.ready.then(() => {
        if (currentRun === runId) fitName();
      });
    }

    const stars = ensureStars();
    const points = getHeartLayout(stars.length);
    moveStars(stars, points, currentRun);

    const travelDuration = reducedMotion.matches ? 0 : 1000 + (stars.length - 1) * 24;
    schedule(() => drawConnections(points), travelDuration + 80, currentRun);
    const connectionDuration = reducedMotion.matches ? 0 : 500 + (points.length - 1) * 42;
    schedule(() => {
      heartArt.classList.add("is-pulsing");
      stage.classList.add("is-complete");
    }, travelDuration + 80 + connectionDuration + 100, currentRun);
  }

  function handleResize() {
    window.clearTimeout(resizeTimer);
    resizeTimer = window.setTimeout(() => {
      if (scene.classList.contains("is-active") && !scene.hidden) startFinale();
    }, 140);
  }

  scene.addEventListener("pointerdown", (event) => {
    showHeartBurst(event.clientX, event.clientY);
  });
  stage.addEventListener("keydown", (event) => {
    if (event.target.closest(".finale-read-again")) return;
    if (event.key === "Enter" || event.key === " ") {
      event.preventDefault();
      showHeartBurst(window.innerWidth / 2, window.innerHeight / 2);
    }
  });
  replayButton.addEventListener("click", () => {
    window.replayLetterComplete = true;
    window.showScene("letter");
  });
  window.addEventListener("scene:enter", (event) => {
    if (event.detail && event.detail.name === "finale") startFinale();
  });
  window.addEventListener("resize", handleResize);

  if (!scene.hidden) startFinale();
})();

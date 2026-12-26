(function () {
  "use strict";

  const sceneNames = ["lock", "reveal", "envelope", "letter", "finale"];
  const scenes = Array.from(document.querySelectorAll("[data-scene]"));
  const music = document.getElementById("music");
  const musicButton = document.querySelector(".music-toggle");
  const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
  let activeScene = null;
  let transitionTimer = 0;
  let musicStarted = false;
  let musicMuted = false;
  let fadeTimer = 0;

  function showScene(name) {
    if (!sceneNames.includes(name)) return;

    window.clearTimeout(transitionTimer);
    const nextScene = scenes.find((scene) => scene.dataset.scene === name);
    if (!nextScene) return;

    if (activeScene === nextScene) {
      window.dispatchEvent(new CustomEvent("scene:enter", { detail: { name } }));
      return;
    }

    const previousScene = activeScene;
    if (previousScene) {
      previousScene.classList.remove("is-active");
      previousScene.setAttribute("inert", "");
      previousScene.setAttribute("aria-hidden", "true");
    }

    nextScene.hidden = false;
    nextScene.removeAttribute("inert");
    nextScene.setAttribute("aria-hidden", "false");

    requestAnimationFrame(() => nextScene.classList.add("is-active"));
    activeScene = nextScene;

    transitionTimer = window.setTimeout(() => {
      if (previousScene) previousScene.hidden = true;
      const focusTarget = nextScene.querySelector("h1, h2");
      if (focusTarget) {
        focusTarget.setAttribute("tabindex", "-1");
        focusTarget.focus({ preventScroll: true });
      }
    }, reducedMotion.matches ? 0 : 1000);

    window.dispatchEvent(new CustomEvent("scene:enter", { detail: { name } }));
  }

  function updateMusicButton() {
    const isPlaying = musicStarted && !music.paused;
    musicButton.classList.toggle("is-playing", isPlaying);
    musicButton.setAttribute("aria-pressed", String(isPlaying && !musicMuted));
    musicButton.setAttribute("aria-label", musicMuted ? "Unmute music" : (isPlaying ? "Mute music" : "Play music"));
    musicButton.querySelector(".music-label").textContent = musicMuted ? "Muted" : (isPlaying ? "On" : "Music");
  }

  function startMusic() {
    if (!musicStarted) {
      music.volume = 0;
      musicMuted = false;
    }

    musicStarted = true;
    if (!musicMuted) music.muted = false;
    if (!music.paused) {
      updateMusicButton();
      return;
    }

    const playRequest = music.play();

    if (playRequest && typeof playRequest.then === "function") {
      playRequest.then(() => {
        window.clearInterval(fadeTimer);
        const startVolume = music.volume;
        const duration = 1400;
        const startedAt = performance.now();
        fadeTimer = window.setInterval(() => {
          const progress = Math.min((performance.now() - startedAt) / duration, 1);
          music.volume = startVolume + (0.6 - startVolume) * progress;
          if (progress === 1) window.clearInterval(fadeTimer);
        }, 40);
        updateMusicButton();
      }).catch(() => {
        updateMusicButton();
      });
    } else {
      updateMusicButton();
    }
  }

  window.showScene = showScene;
  window.startMusic = startMusic;

  document.querySelectorAll("[data-her-name]").forEach((element) => {
    element.textContent = window.CONFIG.herName;
  });
  document.querySelectorAll("[data-my-name]").forEach((element) => {
    element.textContent = window.CONFIG.myName;
  });
  document.querySelectorAll("[data-sign-off]").forEach((element) => {
    element.textContent = window.CONFIG.signOff;
  });

  const letterCopy = document.querySelector(".letter-copy");
  window.CONFIG.letter.forEach((paragraph) => {
    const element = document.createElement("p");
    element.textContent = paragraph;
    letterCopy.appendChild(element);
  });

  document.querySelectorAll("[data-go]").forEach((button) => {
    button.addEventListener("click", () => showScene(button.dataset.go));
  });

  musicButton.addEventListener("click", () => {
    if (!musicStarted || music.paused) {
      startMusic();
      return;
    }

    musicMuted = !musicMuted;
    music.muted = musicMuted;
    updateMusicButton();
  });
  music.addEventListener("play", updateMusicButton);
  music.addEventListener("pause", updateMusicButton);

  scenes.forEach((scene) => {
    scene.classList.remove("is-active");
    scene.hidden = true;
    scene.setAttribute("inert", "");
    scene.setAttribute("aria-hidden", "true");
  });

  const requestedScene = new URLSearchParams(window.location.search).get("scene");
  showScene(sceneNames.includes(requestedScene) ? requestedScene : "lock");
})();

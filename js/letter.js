(function () {
  "use strict";

  const envelopeScene = document.querySelector('[data-scene="envelope"]');
  const letterScene = document.querySelector('[data-scene="letter"]');
  const envelope = envelopeScene.querySelector(".envelope");
  const letterScrollArea = letterScene.querySelector(".letter-scroll-area");
  const letterCopy = letterScene.querySelector(".letter-copy");
  const letterSheet = letterScene.querySelector(".letter-sheet");
  const skyWindow = letterScene.querySelector(".letter-sky-window");
  const signature = letterScene.querySelector(".letter-signature");
  const actionButton = letterScene.querySelector(".letter-action");
  const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
  const paragraphs = Array.from(letterCopy.querySelectorAll("p"));
  const paragraphText = paragraphs.map((paragraph) => paragraph.textContent.trim());

  let opening = false;
  let isTyping = false;
  let paragraphReady = false;
  let currentParagraph = -1;
  let wordTimer = 0;
  let openingTimer = 0;
  let letterTimer = 0;
  let signatureTimer = 0;
  let readingRun = 0;
  let resizeTimer = 0;
  let previousSkyWidth = 0;
  let previousSkyHeight = 0;
  let currentWords = [];
  window.litStars = Array.isArray(window.litStars) ? window.litStars : [];

  function resetEnvelope() {
    window.clearTimeout(openingTimer);
    opening = false;
    envelope.classList.remove("is-opening");
    envelopeScene.classList.add("is-returned");
    envelope.setAttribute("aria-label", "Open the love letter");
  }

  function openEnvelope() {
    if (opening) return;
    opening = true;
    envelopeScene.classList.remove("is-returned");
    envelope.classList.add("is-opening");
    envelope.setAttribute("aria-label", "Opening the love letter");
    openingTimer = window.setTimeout(
      () => window.showScene("letter"),
      reducedMotion.matches ? 0 : 4000
    );
  }

  function scrollToParagraph(paragraph) {
    window.requestAnimationFrame(() => {
      paragraph.scrollIntoView({
        behavior: reducedMotion.matches ? "auto" : "smooth",
        block: "nearest"
      });
    });
  }

  function keepCurrentWordVisible(word) {
    const wordRect = word.getBoundingClientRect();
    const areaRect = letterScrollArea.getBoundingClientRect();
    const overflow = wordRect.bottom - (areaRect.bottom - 34);
    if (overflow > 0) {
      letterScrollArea.scrollBy({
        top: overflow,
        behavior: reducedMotion.matches ? "auto" : "smooth"
      });
    }
  }

  function showAction(label, scrollIntoView = true) {
    actionButton.replaceChildren(document.createTextNode(label));
    const arrow = document.createElement("span");
    arrow.setAttribute("aria-hidden", "true");
    arrow.textContent = "→";
    actionButton.append(" ", arrow);
    actionButton.hidden = false;
    actionButton.removeAttribute("inert");
    actionButton.setAttribute("aria-hidden", "false");
    if (scrollIntoView) {
      actionButton.scrollIntoView({
        behavior: reducedMotion.matches ? "auto" : "smooth",
        block: "nearest"
      });
    }
  }

  function hideAction() {
    actionButton.hidden = true;
    actionButton.setAttribute("inert", "");
    actionButton.setAttribute("aria-hidden", "true");
  }

  function storeLitStar(x, y, paragraphIndex) {
    const star = document.createElement("span");
    star.className = "letter-lit-star";
    star.setAttribute("aria-hidden", "true");
    star.textContent = "✦";
    star.style.left = `${x}px`;
    star.style.top = `${y}px`;
    skyWindow.appendChild(star);
    const skyRect = skyWindow.getBoundingClientRect();
    window.litStars.push({
      x,
      y,
      screenX: (skyRect.left + x) / Math.max(window.innerWidth, 1),
      screenY: (skyRect.top + y) / Math.max(window.innerHeight, 1),
      element: star,
      paragraphIndex
    });
  }

  function repositionLitStars() {
    const width = skyWindow.clientWidth;
    const height = skyWindow.clientHeight;
    if (!width || !height) return;

    if (previousSkyWidth && previousSkyHeight) {
      const scaleX = width / previousSkyWidth;
      const scaleY = height / previousSkyHeight;
      window.litStars.forEach((star) => {
        if (!star.element || !star.element.isConnected) return;
        star.x *= scaleX;
        star.y *= scaleY;
        star.element.style.left = `${star.x}px`;
        star.element.style.top = `${star.y}px`;
      });
    }

    previousSkyWidth = width;
    previousSkyHeight = height;
    const skyRect = skyWindow.getBoundingClientRect();
    window.litStars.forEach((star) => {
      if (!star.element || !star.element.isConnected) return;
      star.screenX = (skyRect.left + star.x) / Math.max(window.innerWidth, 1);
      star.screenY = (skyRect.top + star.y) / Math.max(window.innerHeight, 1);
    });
  }

  function launchStar(paragraph, paragraphIndex, run) {
    if (window.litStars.some((star) => star.paragraphIndex === paragraphIndex)) {
      return Promise.resolve();
    }

    const paragraphRect = paragraph.getBoundingClientRect();
    const skyRect = skyWindow.getBoundingClientRect();
    let destinationX = 18 + Math.random() * Math.max(1, skyRect.width - 36);
    if (window.innerWidth >= 900) {
      const side = paragraphIndex % 2;
      const sideWidth = Math.max(1, skyRect.width * 0.32 - 18);
      destinationX = side === 0
        ? 18 + Math.random() * sideWidth
        : skyRect.width * 0.68 + Math.random() * sideWidth;
    }
    const destinationY = 12 + Math.random() * Math.max(1, skyRect.height - 24);
    const startX = paragraphRect.left + Math.min(paragraphRect.width * 0.78, 42);
    const startY = paragraphRect.top + Math.min(paragraphRect.height / 2, 24);
    const targetX = skyRect.left + destinationX;
    const targetY = skyRect.top + destinationY;

    if (reducedMotion.matches) {
      storeLitStar(destinationX, destinationY, paragraphIndex);
      return Promise.resolve();
    }

    return new Promise((resolve) => {
      const flyingStar = document.createElement("span");
      flyingStar.className = "letter-flight-star";
      flyingStar.setAttribute("aria-hidden", "true");
      flyingStar.textContent = "✦";
      flyingStar.style.left = `${startX}px`;
      flyingStar.style.top = `${startY}px`;
      flyingStar.style.setProperty("--star-dx", `${targetX - startX}px`);
      flyingStar.style.setProperty("--star-dy", `${targetY - startY}px`);
      document.body.appendChild(flyingStar);

      let completed = false;
      function finishFlight() {
        if (completed) return;
        completed = true;
        flyingStar.remove();
        if (run === readingRun) {
          storeLitStar(destinationX, destinationY, paragraphIndex);
        }
        resolve();
      }

      flyingStar.addEventListener("animationend", finishFlight, { once: true });
      window.setTimeout(finishFlight, 1400);
    });
  }

  function completeParagraph() {
    if (!isTyping) return;
    isTyping = false;
    window.clearInterval(wordTimer);
    currentWords.forEach((word) => word.classList.add("is-written"));
    const run = readingRun;
    const index = currentParagraph;
    const paragraph = paragraphs[index];

    launchStar(paragraph, index, run).then(() => {
      if (run !== readingRun) return;
      paragraphReady = true;
      if (index < paragraphs.length - 1) {
        showAction("Keep reading");
        return;
      }

      signature.classList.add("is-visible");
      signature.removeAttribute("aria-hidden");
      signatureTimer = window.setTimeout(() => {
        if (run === readingRun) showAction("Look up at the sky");
      }, reducedMotion.matches ? 0 : 550);
    });
  }

  function startParagraph(index) {
    currentParagraph = index;
    paragraphReady = false;
    isTyping = true;
    hideAction();

    const paragraph = paragraphs[index];
    paragraph.hidden = false;
    paragraph.classList.add("is-current");
    paragraph.replaceChildren();
    const parts = paragraphText[index].match(/\s+|[^\s]+/g) || [];
    currentWords = [];

    parts.forEach((part) => {
      if (/^\s+$/.test(part)) {
        paragraph.appendChild(document.createTextNode(part));
      } else {
        const word = document.createElement("span");
        word.className = "letter-word";
        word.textContent = part;
        paragraph.appendChild(word);
        currentWords.push(word);
      }
    });
    scrollToParagraph(paragraph);

    let wordIndex = 0;
    function revealNextWord() {
      if (wordIndex >= currentWords.length) {
        completeParagraph();
        return;
      }
      const word = currentWords[wordIndex];
      word.classList.add("is-written");
      wordIndex += 1;
      if (wordIndex % 3 === 0) keepCurrentWordVisible(word);
      if (wordIndex >= currentWords.length) completeParagraph();
    }

    if (currentWords.length === 0) {
      completeParagraph();
      return;
    }

    wordTimer = window.setInterval(revealNextWord, reducedMotion.matches ? 1 : 78);
    revealNextWord();
  }

  function showCompletedLetter(run) {
    paragraphs.forEach((paragraph, index) => {
      paragraph.hidden = false;
      paragraph.classList.add("is-current");
      paragraph.replaceChildren();
      const parts = paragraphText[index].match(/\s+|[^\s]+/g) || [];
      parts.forEach((part) => {
        if (/^\s+$/.test(part)) {
          paragraph.appendChild(document.createTextNode(part));
        } else {
          const word = document.createElement("span");
          word.className = "letter-word is-written";
          word.textContent = part;
          paragraph.appendChild(word);
        }
      });
    });
    currentParagraph = paragraphs.length - 1;
    paragraphReady = true;
    signature.classList.add("is-visible");
    signature.removeAttribute("aria-hidden");
    showAction("Look up at the sky", false);
    if (run !== readingRun) return;
    letterScrollArea.scrollTop = 0;
  }

  function nextParagraphOrScene() {
    if (isTyping) {
      completeParagraph();
      return;
    }
    if (!paragraphReady) return;
    if (currentParagraph < paragraphs.length - 1) {
      startParagraph(currentParagraph + 1);
    } else {
      window.showScene("finale");
    }
  }

  function beginLetter() {
    window.clearTimeout(letterTimer);
    window.clearTimeout(signatureTimer);
    window.clearInterval(wordTimer);
    readingRun += 1;
    const run = readingRun;
    const showCompleted = window.replayLetterComplete === true;
    window.replayLetterComplete = false;
    currentParagraph = -1;
    isTyping = false;
    paragraphReady = false;
    currentWords = [];
    letterScene.classList.remove("is-growing", "is-folding-away");
    paragraphs.forEach((paragraph) => {
      paragraph.hidden = true;
      paragraph.classList.remove("is-current");
      paragraph.replaceChildren();
    });
    signature.classList.remove("is-visible");
    signature.setAttribute("aria-hidden", "true");
    hideAction();
    letterScrollArea.scrollTop = 0;
    repositionLitStars();

    window.requestAnimationFrame(() => letterScene.classList.add("is-growing"));
    letterTimer = window.setTimeout(() => {
      if (run !== readingRun || !paragraphs.length) return;
      if (showCompleted) {
        showCompletedLetter(run);
      } else {
        startParagraph(0);
      }
    }, reducedMotion.matches ? 0 : 1100);
  }

  envelope.addEventListener("click", openEnvelope);
  letterScene.addEventListener("click", (event) => {
    if (isTyping && !event.target.closest(".letter-action")) {
      completeParagraph();
    }
  });
  actionButton.addEventListener("click", nextParagraphOrScene);
  window.addEventListener("scene:enter", (event) => {
    if (!event.detail) return;
    if (event.detail.name === "envelope") resetEnvelope();
    if (event.detail.name === "letter") beginLetter();
  });
  window.addEventListener("resize", () => {
    window.clearTimeout(resizeTimer);
    resizeTimer = window.setTimeout(repositionLitStars, 120);
  });

  repositionLitStars();
  if (!envelopeScene.hidden) resetEnvelope();
  if (!letterScene.hidden) beginLetter();
})();

(function () {
  "use strict";

  const canvas = document.getElementById("sky");
  const context = canvas.getContext("2d");
  const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
  const stars = [];
  const petals = [];
  const pointer = { x: 0, y: 0 };
  let width = 0;
  let height = 0;
  let pixelRatio = 1;
  let frame = 0;
  let lastTime = 0;
  let nextShootingStar = 0;
  let shootingStar = null;
  let paused = document.hidden;
  let resizeFrame = 0;

  function random(min, max) {
    return min + Math.random() * (max - min);
  }

  function resize() {
    pixelRatio = Math.min(window.devicePixelRatio || 1, 2);
    width = window.innerWidth;
    height = window.innerHeight;
    canvas.width = Math.round(width * pixelRatio);
    canvas.height = Math.round(height * pixelRatio);
    context.setTransform(pixelRatio, 0, 0, pixelRatio, 0, 0);
    seedStars();
    seedPetals();
    render(performance.now());
  }

  function seedStars() {
    stars.length = 0;
    const density = width <= 600 ? 13000 : 6500;
    const count = Math.max(width <= 600 ? 35 : 70, Math.round((width * height) / density));
    for (let index = 0; index < count; index += 1) {
      stars.push({
        x: random(0, width),
        y: random(0, height * 0.78),
        radius: random(0.45, 1.65),
        alpha: random(0.22, 0.9),
        phase: random(0, Math.PI * 2),
        speed: random(0.5, 1.7),
        layer: Math.floor(random(0, 3))
      });
    }
  }

  function seedPetals() {
    petals.length = 0;
    const count = Math.max(4, Math.min(20, Math.round(width / (width <= 600 ? 96 : 48))));
    for (let index = 0; index < count; index += 1) {
      petals.push({
        x: random(-20, width + 20),
        y: random(-height, height),
        size: random(4, 9),
        speed: random(8, 24),
        sway: random(8, 25),
        phase: random(0, Math.PI * 2),
        rotation: random(0, Math.PI * 2),
        spin: random(-0.5, 0.5),
        alpha: random(0.2, 0.55)
      });
    }
  }

  function drawBackground() {
    const gradient = context.createLinearGradient(0, 0, 0, height);
    gradient.addColorStop(0, "#1B1236");
    gradient.addColorStop(0.54, "#302047");
    gradient.addColorStop(1, "#4B2560");
    context.fillStyle = gradient;
    context.fillRect(0, 0, width, height);
  }

  function drawMoon(time) {
    const x = width * 0.79;
    const y = Math.max(75, height * 0.2);
    const radius = Math.min(42, Math.max(25, width * 0.075));
    const halo = context.createRadialGradient(x, y, radius * 0.7, x, y, radius * 4.8);
    halo.addColorStop(0, "rgba(247, 199, 116, 0.2)");
    halo.addColorStop(1, "rgba(247, 199, 116, 0)");
    context.fillStyle = halo;
    context.beginPath();
    context.arc(x, y, radius * 4.8, 0, Math.PI * 2);
    context.fill();

    context.save();
    context.shadowColor = "rgba(247, 199, 116, 0.65)";
    context.shadowBlur = 22 + Math.sin(time / 1800) * 3;
    context.fillStyle = "#F7E5B8";
    context.beginPath();
    context.arc(x, y, radius, 0, Math.PI * 2);
    context.fill();
    context.restore();

    context.fillStyle = "rgba(212, 171, 171, 0.23)";
    context.beginPath();
    context.arc(x - radius * 0.32, y - radius * 0.2, radius * 0.12, 0, Math.PI * 2);
    context.arc(x + radius * 0.28, y + radius * 0.27, radius * 0.17, 0, Math.PI * 2);
    context.fill();
  }

  function drawStars(time) {
    for (const star of stars) {
      const parallax = (star.layer + 1) * 0.012;
      const x = star.x + pointer.x * parallax;
      const y = star.y + pointer.y * parallax;
      const twinkle = reducedMotion.matches ? 0.72 : 0.62 + Math.sin(time / 1000 * star.speed + star.phase) * 0.3;
      context.globalAlpha = star.alpha * twinkle;
      context.fillStyle = star.layer === 2 ? "#F7C774" : "#FFF7EF";
      context.beginPath();
      context.arc(x, y, star.radius * (star.layer === 2 ? 1.15 : 1), 0, Math.PI * 2);
      context.fill();
      if (star.layer === 2 && star.radius > 1.2) {
        context.globalAlpha *= 0.35;
        context.fillRect(x - 3.5, y - 0.45, 7, 0.9);
        context.fillRect(x - 0.45, y - 3.5, 0.9, 7);
      }
    }
    context.globalAlpha = 1;
  }

  function drawShootingStar(time, delta) {
    if (reducedMotion.matches) return;
    if (!shootingStar && time > nextShootingStar) {
      shootingStar = {
        x: random(width * 0.18, width * 0.92),
        y: random(0, height * 0.35),
        vx: -random(250, 430),
        vy: random(140, 240),
        life: 0,
        duration: random(650, 1050)
      };
      nextShootingStar = time + random(9000, 17000);
    }
    if (!shootingStar) return;

    const star = shootingStar;
    star.life += delta;
    star.x += star.vx * delta / 1000;
    star.y += star.vy * delta / 1000;
    const opacity = Math.sin(Math.PI * Math.min(star.life / star.duration, 1));
    const tailX = star.x - star.vx * 0.14;
    const tailY = star.y - star.vy * 0.14;
    const trail = context.createLinearGradient(star.x, star.y, tailX, tailY);
    trail.addColorStop(0, `rgba(255, 247, 239, ${opacity})`);
    trail.addColorStop(1, "rgba(255, 247, 239, 0)");
    context.strokeStyle = trail;
    context.lineWidth = 2;
    context.beginPath();
    context.moveTo(star.x, star.y);
    context.lineTo(tailX, tailY);
    context.stroke();
    if (star.life >= star.duration) shootingStar = null;
  }

  function drawPetals(time, delta) {
    for (const petal of petals) {
      if (!reducedMotion.matches) {
        petal.y += petal.speed * delta / 1000;
        petal.x += Math.sin(time / 1100 + petal.phase) * petal.sway * delta / 1000;
        petal.rotation += petal.spin * delta / 1000;
      }
      if (petal.y > height + 12) {
        petal.y = random(-80, -10);
        petal.x = random(-20, width + 20);
      }
      context.save();
      context.translate(petal.x + pointer.x * 0.018, petal.y);
      context.rotate(petal.rotation);
      context.globalAlpha = petal.alpha;
      context.fillStyle = "#F29BAB";
      context.beginPath();
      context.moveTo(0, -petal.size);
      context.bezierCurveTo(petal.size * 0.85, -petal.size * 0.45, petal.size * 0.7, petal.size * 0.65, 0, petal.size);
      context.bezierCurveTo(-petal.size * 0.7, petal.size * 0.65, -petal.size * 0.85, -petal.size * 0.45, 0, -petal.size);
      context.fill();
      context.restore();
    }
    context.globalAlpha = 1;
  }

  function render(time) {
    if (!context || !width || !height) return;
    const delta = lastTime ? Math.min((time - lastTime) / 1000, 0.05) * 1000 : 0;
    lastTime = time;
    drawBackground();
    drawStars(time);
    drawMoon(time);
    drawShootingStar(time, delta);
    drawPetals(time, delta);
  }

  function animate(time) {
    if (paused || reducedMotion.matches) return;
    render(time);
    frame = window.requestAnimationFrame(animate);
  }

  function start() {
    window.cancelAnimationFrame(frame);
    if (paused) return;
    if (reducedMotion.matches) {
      render(performance.now());
      return;
    }
    lastTime = 0;
    frame = window.requestAnimationFrame(animate);
  }

  window.addEventListener("resize", () => {
    if (resizeFrame) return;
    resizeFrame = window.requestAnimationFrame(() => {
      resizeFrame = 0;
      resize();
    });
  });
  window.addEventListener("pointermove", (event) => {
    pointer.x = (event.clientX / Math.max(width, 1) - 0.5) * 2;
    pointer.y = (event.clientY / Math.max(height, 1) - 0.5) * 2;
  }, { passive: true });
  document.addEventListener("visibilitychange", () => {
    paused = document.hidden;
    if (paused) {
      window.cancelAnimationFrame(frame);
    } else {
      start();
    }
  });
  reducedMotion.addEventListener?.("change", start);

  resize();
  start();
})();

(() => {
  'use strict';
  const root = document.documentElement;
  const intro = document.getElementById('site-intro');
  if (!intro) return;
  const motion = matchMedia('(prefers-reduced-motion: reduce)');
  const logo = intro.querySelector('.intro-logo');
  const logoVisual = intro.querySelector('.intro-logo-visual');
  const halo = intro.querySelector('.intro-logo-halo');
  const sheen = intro.querySelector('.intro-logo-sheen-band');
  const sheenSoft = intro.querySelector('.intro-logo-sheen-soft');
  const backdrop = intro.querySelector('.intro-backdrop');
  const light = intro.querySelector('.intro-light');
  const header = document.querySelector('.header .brand-image img');
  const svg = intro.querySelector('.neon-art');
  const word = intro.querySelector('.intro-neon');
  const skip = intro.querySelector('.intro-skip');
  const letters = [...intro.querySelectorAll('.neon-letter')];
  const page = [...document.querySelectorAll('body > .skip-link, body > header, body > main, body > footer')];
  const originalInert = page.map(element => element.inert);
  let done = false;
  let frame = 0;
  let previous = null;
  let elapsed = 0;
  let geometry;
  let dirty = true;
  let revealAt = null;
  let flying = false;
  let readinessTimer;
  const clamp = value => Math.max(0, Math.min(1, value));
  const smooth = value => { const t = clamp(value); return t * t * (3 - 2 * t); };
  const mix = (a, b, t) => a + (b - a) * t;
  // A prepainted radial light replaces large, rerasterized drop-shadow filters.
  function logoGlow(time, strength) {
    const pulse = Math.sin(Math.PI * Math.max(0, time) / 1300) ** 2;
    halo.style.opacity = String(mix(.65, 1, pulse) * strength);
    halo.style.transform = `scale(${mix(.95, 1.06, pulse)})`;
  }

  function finish() {
    if (done) return;
    done = true;
    cancelAnimationFrame(frame);
    clearTimeout(readinessTimer);
    clearTimeout(window.introFallbackTimer);
    const restoreFocus = intro.contains(document.activeElement);
    root.classList.remove('intro-pending', 'intro-exiting', 'intro-docking');
    page.forEach((element, index) => { element.inert = originalInert[index]; });
    window.removeEventListener('resize', invalidate);
    window.visualViewport?.removeEventListener('resize', invalidate);
    document.removeEventListener('visibilitychange', visibility);
    document.removeEventListener('keydown', onKey);
    if (motion.removeEventListener) motion.removeEventListener('change', onMotion);
    else motion.removeListener(onMotion);
    intro.remove();
    if (restoreFocus) header?.closest('a')?.focus({ preventScroll: true });
  }
  function invalidate() { dirty = true; }
  function visibility() { previous = null; }
  function onKey(event) { if (event.key === 'Escape') finish(); }
  function onMotion(event) { if (event.matches) finish(); }

  if (!root.classList.contains('intro-pending') || motion.matches || !header) {
    finish();
    return;
  }
  page.forEach(element => { element.inert = true; });
  skip.addEventListener('click', finish);
  document.addEventListener('keydown', onKey);
  document.addEventListener('visibilitychange', visibility);
  window.addEventListener('resize', invalidate);
  window.visualViewport?.addEventListener('resize', invalidate);
  if (motion.addEventListener) motion.addEventListener('change', onMotion);
  else motion.addListener(onMotion);

  // Fixed variations: natural motion, reproducible contacts, no random flicker.
  const settings = [
    { duration: 790, tilt: -18, spin: 54, drift: -22, kick: -1 },
    { duration: 825, tilt: 23, spin: -64, drift: 18, kick: 1 },
    { duration: 765, tilt: -11, spin: 47, drift: -15, kick: -1 },
    { duration: 810, tilt: 17, spin: -57, drift: 24, kick: 1 },
    { duration: 780, tilt: -24, spin: 62, drift: -18, kick: -1 },
    { duration: 820, tilt: 14, spin: -51, drift: 14, kick: 1 },
  ];
  const beans = letters.map((letter, index) => {
    const image = new Image();
    image.className = 'intro-bean';
    image.alt = '';
    image.src = 'assets/coffee-bean.webp';
    const contact = document.createElement('span');
    contact.className = 'intro-contact';
    intro.querySelector('.intro-beans').append(image, contact);
    return { ...settings[index], image, contact, letter, impact: 1000 + index * 250 };
  });

  // Read the opaque silhouette so transparent image padding cannot offset a hit.
  // No image is modified. Points use normalized image coordinates.
  let silhouette;
  function readSilhouette(image) {
    const canvas = document.createElement('canvas');
    canvas.width = 150;
    canvas.height = Math.round(150 * image.naturalHeight / image.naturalWidth);
    const context = canvas.getContext('2d', { willReadFrequently: true });
    context.drawImage(image, 0, 0, canvas.width, canvas.height);
    const { data } = context.getImageData(0, 0, canvas.width, canvas.height);
    const points = [];
    for (let y = 0; y < canvas.height; y++) {
      for (let x = 0; x < canvas.width; x++) {
        if (data[(y * canvas.width + x) * 4 + 3] > 180) {
          points.push([(x + .5) / canvas.width - .5, (y + .5) / canvas.width - canvas.height / canvas.width / 2]);
        }
      }
    }
    if (!points.length) throw new Error('Empty bean silhouette');
    return points;
  }
  function measure() {
    const bounds = intro.getBoundingClientRect();
    const matrix = svg.getScreenCTM();
    const size = Math.min(82, Math.max(52, bounds.width * .12));
    // offsetWidth rounds fractional mobile sizes and leaves a subpixel docking jump.
    const logoSize = parseFloat(getComputedStyle(logo).width);
    const target = header.getBoundingClientRect();
    geometry = {
      height: bounds.height, size,
      logoSize, logoX: (bounds.width - logoSize) / 2, logoY: bounds.height * .45 - logoSize / 2,
      target: { x: target.left - bounds.left, y: target.top - bounds.top, width: target.width, height: target.height },
    };
    beans.forEach(bean => {
      const anchor = svg.createSVGPoint();
      anchor.x = Number(bean.letter.dataset.hitX);
      anchor.y = Number(bean.letter.dataset.hitY);
      const point = anchor.matrixTransform(matrix);
      bean.hit = { x: point.x - bounds.left, y: point.y - bounds.top };
      bean.center = { x: bean.hit.x - bean.bottom.x * size, y: bean.hit.y - bean.bottom.y * size };
      bean.gone = false;
      bean.image.style.width = `${size}px`;
      bean.image.style.height = `${size * bean.image.naturalHeight / bean.image.naturalWidth}px`;
      bean.contact.style.transform = `translate(${bean.hit.x - 15}px, ${bean.hit.y - 4}px)`;
    });
    dirty = false;
  }
  function renderBeans(time) {
    let allGone = true;
    const { size, height } = geometry;
    beans.forEach((bean, index) => {
      if (bean.gone) return;
      const age = time - bean.impact;
      const falling = clamp((age + bean.duration) / bean.duration);
      let x, y, angle;
      if (age < 0) {
        x = bean.center.x + bean.drift * (1 - falling);
        y = mix(-size, bean.center.y, falling * falling);
        angle = bean.tilt - bean.spin * (1 - falling);
      } else {
        // Low restitution, then gravity and a sideways deflection away from the letter.
        const gravity = .00175 * Math.max(.65, height / 850);
        const rebound = .19 + index % 3 * .012;
        x = bean.center.x + bean.kick * (.042 * age + .000018 * age * age);
        y = bean.center.y - rebound * age + .5 * gravity * age * age;
        angle = bean.tilt + bean.kick * (.055 * age + 8 * Math.sin(Math.min(1, age / 220) * Math.PI / 2));
      }
      const visible = age >= -bean.duration && y < height + size;
      if (age < 0 || visible) allGone = false;
      bean.gone = age >= 260 && !visible;
      bean.image.style.opacity = visible ? '1' : '0';
      bean.image.style.transform = `translate(${x - size / 2}px, ${y - size * bean.image.naturalHeight / bean.image.naturalWidth / 2}px) rotate(${angle}deg)`;
      // Same time and same frame as the contact; intensity only increases.
      bean.letter.style.opacity = age < 0 ? '0' : String(.64 + .36 * smooth(age / 180));
      bean.contact.style.opacity = age < 0 ? '0' : String(.3 * (1 - smooth(age / 260)));
    });
    return allGone;
  }
  function render(time) {
    if (dirty) measure();
    if (revealAt === null && renderBeans(time)) revealAt = time + 120;
    light.style.opacity = String(.35 + .65 * smooth((time - 1000) / 1600));
    if (revealAt === null) return;
    const reveal = smooth((time - revealAt) / 620);
    word.style.opacity = String(1 - reveal);
    logo.style.opacity = String(reveal);
    const flightAt = revealAt + 1120;
    // The original diagonal pass, now with layered silver/pearl reflections.
    // Write only to the two small moving layers, not inherited CSS variables.
    const silver = clamp((time - revealAt - 160) / 1080);
    sheen.style.transform = `translateX(${mix(-75, 75, silver)}%) rotate(9deg)`;
    sheen.style.opacity = String(.72 * Math.sin(Math.PI * silver));
    sheenSoft.style.transform = `translateX(${mix(65, -65, silver)}%) rotate(-12deg)`;
    sheenSoft.style.opacity = String(.32 * Math.sin(Math.PI * silver));
    const progress = clamp((time - flightAt) / 900);
    const { logoX, logoY, logoSize, target } = geometry;
    logoVisual.style.transform = 'rotate(0deg)';
    if (time < flightAt) {
      logo.style.transform = `translate(${logoX}px, ${logoY}px) scale(${mix(.96, 1, reveal)}) rotate(${mix(-5, 0, reveal)}deg)`;
      logoGlow(time - revealAt, reveal);
      return;
    }
    if (!flying) {
      flying = true;
      root.classList.add('intro-exiting', 'intro-docking');
    }
    // Quintic ease-out gives zero terminal velocity and acceleration.
    const eased = 1 - (1 - progress) ** 5;
    // Spin around the badge centre, independently of its precisely measured flight box.
    // Cubic ease-out completes a full turn with zero terminal angular velocity.
    logoVisual.style.transform = `rotate(${-360 * (1 - (1 - progress) ** 3)}deg)`;
    const x = mix(logoX, target.x, eased);
    const y = mix(logoY, target.y, eased) - Math.sin(Math.PI * eased) * Math.min(45, geometry.height * .05);
    logo.style.transform = `translate(${x}px, ${y}px) scale(${mix(1, target.width / logoSize, eased)}, ${mix(1, target.height / logoSize, eased)})`;
    logoGlow(time - revealAt, 1 - smooth(progress));
    backdrop.style.opacity = String(1 - smooth(progress / .7));
    light.style.opacity = String(1 - smooth(progress / .7));
    skip.style.opacity = String(1 - smooth(progress / .4));
    // Identical source image, no opacity transition during the handoff.
    if (progress === 1) finish();
  }
  function tick(now) {
    if (done) return;
    if (!root.classList.contains('intro-pending')) return finish();
    if (!document.hidden) {
      if (previous !== null) elapsed += now - previous;
      previous = now;
      try { render(elapsed); } catch { finish(); }
    } else previous = null;
    if (!done) frame = requestAnimationFrame(tick);
  }
  readinessTimer = setTimeout(finish, 4500);
  function readyImage(image) {
    if (image.decode) return image.decode();
    if (image.complete) return image.naturalWidth ? Promise.resolve() : Promise.reject(new Error('Image failed'));
    return new Promise((resolve, reject) => {
      image.addEventListener('load', resolve, { once: true });
      image.addEventListener('error', reject, { once: true });
    });
  }
  Promise.all([...beans.map(bean => readyImage(bean.image)), readyImage(logo.querySelector('img')), readyImage(header)])
    .then(() => {
      if (done) return;
      silhouette = readSilhouette(beans[0].image);
      // Cache normalized contact offsets once, rather than rescanning on phone rotation.
      beans.forEach(bean => {
        const angle = bean.tilt * Math.PI / 180;
        const cos = Math.cos(angle), sin = Math.sin(angle);
        bean.bottom = { x: 0, y: -Infinity };
        silhouette.forEach(([x, y]) => {
          const point = { x: x * cos - y * sin, y: x * sin + y * cos };
          if (point.y > bean.bottom.y) bean.bottom = point;
        });
      });
      silhouette = null;
      clearTimeout(readinessTimer);
      clearTimeout(window.introFallbackTimer);
      frame = requestAnimationFrame(tick);
    }).catch(finish);
})();

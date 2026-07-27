(() => {
  const $ = (id) => document.getElementById(id);
  const engine = window.KeepsakeThemeEngine;
  const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  const arrivalStage = $('arrivalStage');
  const envelope = $('envelope');
  const waxSeal = $('waxSeal');
  const sealIcon = $('sealIcon');
  const sealRipple = $('sealRipple');
  const letterCard = $('letterCard');
  const cardEyebrow = $('cardEyebrow');
  const cardRecipient = $('cardRecipient');
  const cardMessage = $('cardMessage');
  const cardSignature = $('cardSignature');
  const cardPhotoWrap = $('cardPhotoWrap');
  const cardPhoto = $('cardPhoto');
  const actionRow = $('actionRow');
  const tapHint = $('tapHint');
  const ambientCanvas = $('ambientCanvas');
  const glowLayer = $('glowLayer');

  let timeline = [];

  function clearTimeline() {
    timeline.forEach(t => clearTimeout(t));
    timeline = [];
  }

  // ---------------- ambient particle system ----------------
  let particles = [];
  let animHandle = null;
  let ambientConfig = null;

  function resizeCanvas() {
    ambientCanvas.width = window.innerWidth;
    ambientCanvas.height = window.innerHeight;
  }
  window.addEventListener('resize', resizeCanvas);

  function initParticles(cfg) {
    resizeCanvas();
    const w = ambientCanvas.width, h = ambientCanvas.height;
    particles = Array.from({ length: cfg.count }, () => ({
      x: Math.random() * w,
      y: Math.random() * h,
      size: 4 + Math.random() * (cfg.shape === 'confetti' ? 6 : 8),
      speed: cfg.speed * (0.6 + Math.random() * 0.8),
      drift: (Math.random() - 0.5) * 0.3,
      rot: Math.random() * Math.PI * 2,
      rotSpeed: (Math.random() - 0.5) * 0.02,
      opacity: 0.35 + Math.random() * 0.5
    }));
  }

  function drawShape(ctx, p, shape, color) {
    ctx.save();
    ctx.translate(p.x, p.y);
    ctx.rotate(p.rot);
    ctx.globalAlpha = p.opacity;
    ctx.fillStyle = color;
    const s = p.size;
    switch (shape) {
      case 'heart':
        ctx.beginPath();
        ctx.moveTo(0, s * 0.3);
        ctx.bezierCurveTo(-s, -s * 0.6, -s * 1.6, s * 0.5, 0, s * 1.4);
        ctx.bezierCurveTo(s * 1.6, s * 0.5, s, -s * 0.6, 0, s * 0.3);
        ctx.fill();
        break;
      case 'petal':
        ctx.beginPath();
        ctx.ellipse(0, 0, s, s * 0.55, 0, 0, Math.PI * 2);
        ctx.fill();
        break;
      case 'confetti':
        ctx.fillRect(-s / 2, -s / 3, s, s * 0.66);
        break;
      case 'spark':
        ctx.beginPath();
        ctx.moveTo(0, -s);
        ctx.lineTo(s * 0.25, 0);
        ctx.lineTo(0, s);
        ctx.lineTo(-s * 0.25, 0);
        ctx.closePath();
        ctx.fill();
        break;
      default: // circle
        ctx.beginPath();
        ctx.arc(0, 0, s * 0.5, 0, Math.PI * 2);
        ctx.fill();
    }
    ctx.restore();
  }

  function tickParticles() {
    const ctx = ambientCanvas.getContext('2d');
    const w = ambientCanvas.width, h = ambientCanvas.height;
    ctx.clearRect(0, 0, w, h);
    const dirMul = ambientConfig.direction === 'down' ? 1 : -1;
    particles.forEach(p => {
      p.y += p.speed * dirMul;
      p.x += p.drift;
      p.rot += p.rotSpeed;
      if (dirMul === 1 && p.y > h + 20) { p.y = -20; p.x = Math.random() * w; }
      if (dirMul === -1 && p.y < -20) { p.y = h + 20; p.x = Math.random() * w; }
      if (p.x < -20) p.x = w + 20;
      if (p.x > w + 20) p.x = -20;
      drawShape(ctx, p, ambientConfig.shape, ambientConfig.color);
    });
    animHandle = requestAnimationFrame(tickParticles);
  }

  function startAmbient(tone) {
    if (tone.ambient.kind === 'glow') {
      glowLayer.hidden = false;
      glowLayer.style.setProperty('--pulse', `${tone.ambient.pulseMs}ms`);
      requestAnimationFrame(() => glowLayer.classList.add('is-in'));
    } else {
      ambientConfig = tone.ambient;
      initParticles(tone.ambient);
      if (!reduceMotion) {
        tickParticles();
      } else {
        // draw a single static frame instead of animating
        const ctx = ambientCanvas.getContext('2d');
        particles.forEach(p => drawShape(ctx, p, tone.ambient.shape, tone.ambient.color));
      }
      requestAnimationFrame(() => ambientCanvas.classList.add('is-in'));
    }
  }

  // ---------------- message line splitting ----------------
  function renderMessageLines(message) {
    cardMessage.innerHTML = '';
    const sentences = message
      .replace(/\n+/g, ' ')
      .split(/(?<=[.!?])\s+/)
      .filter(Boolean);
    const chunks = sentences.length ? sentences : [message];
    chunks.forEach(chunk => {
      const span = document.createElement('span');
      span.className = 'line';
      span.textContent = chunk;
      cardMessage.appendChild(span);
    });
    return cardMessage.querySelectorAll('.line');
  }

  // ---------------- arrival sequence ----------------
  // The seal is already sitting on the envelope when the page loads (gently
  // pulsing to invite a tap). Tapping breaks it off, then the envelope opens.
  function runSequence(data, tone) {
    const textStagger = Math.max(70, Math.min(160, tone.pacing.sequenceMs / 26));
    const lines = renderMessageLines(data.message);

    const BREAK_SEAL  = 0;
    const FLAP_OPEN    = BREAK_SEAL + 550;
    const LETTER_OUT    = FLAP_OPEN + 650;
    const NAME_IN        = LETTER_OUT + 550;
    const LINES_START    = NAME_IN + 350;
    const AFTER_LINES    = LINES_START + lines.length * textStagger + 250;

    const stages = [
      { at: 0,           fn: () => {
          arrivalStage.classList.add('is-running');
          waxSeal.classList.remove('is-idle');
          waxSeal.classList.add('is-breaking');
          sealRipple.classList.add('is-active');
        } },
      { at: FLAP_OPEN,   fn: () => envelope.classList.add('is-open') },
      { at: LETTER_OUT,  fn: () => {
          letterCard.classList.add('is-out');
          envelope.classList.add('is-away');
        } },
      { at: NAME_IN,     fn: () => {
          cardEyebrow.classList.add('reveal-in');
          cardRecipient.classList.add('reveal-in');
        } },
      { at: LINES_START, fn: () => {
          lines.forEach((line, i) => {
            timeline.push(setTimeout(() => line.classList.add('reveal-in'), i * textStagger));
          });
        } },
      { at: AFTER_LINES, fn: () => {
          if (data.image) cardPhotoWrap.classList.add('reveal-in');
          cardSignature.classList.add('reveal-in');
        } },
      { at: AFTER_LINES + 500, fn: finishToRest }
    ];

    stages.forEach(s => timeline.push(setTimeout(s.fn, s.at)));
  }

  function finishToRest() {
    arrivalStage.classList.add('is-rest');
    actionRow.classList.add('is-in');
  }

  function skipToRest(data) {
    clearTimeline();
    arrivalStage.classList.add('is-running', 'is-rest');
    envelope.classList.add('is-in', 'is-open', 'is-away');
    waxSeal.classList.remove('is-idle');
    waxSeal.classList.add('is-broken-hidden');
    letterCard.classList.add('is-out');
    cardEyebrow.classList.add('reveal-in');
    cardRecipient.classList.add('reveal-in');
    cardMessage.querySelectorAll('.line').forEach(l => l.classList.add('reveal-in'));
    if (data.image) cardPhotoWrap.classList.add('reveal-in');
    cardSignature.classList.add('reveal-in');
    actionRow.classList.add('is-in');
  }

  // ---------------- downloads ----------------
  async function downloadPng(el, filename) {
    const canvas = await html2canvas(el, { backgroundColor: null, scale: 2 });
    const link = document.createElement('a');
    link.download = filename;
    link.href = canvas.toDataURL('image/png');
    link.click();
  }
  async function downloadPdf(el, filename) {
    const canvas = await html2canvas(el, { backgroundColor: '#ffffff', scale: 2 });
    const { jsPDF } = window.jspdf;
    const imgData = canvas.toDataURL('image/png');
    const pdf = new jsPDF({
      orientation: canvas.width > canvas.height ? 'landscape' : 'portrait',
      unit: 'px',
      format: [canvas.width, canvas.height]
    });
    pdf.addImage(imgData, 'PNG', 0, 0, canvas.width, canvas.height);
    pdf.save(filename);
  }

  // ---------------- boot ----------------
  function idFromPath() {
    const parts = window.location.pathname.split('/').filter(Boolean);
    return parts[parts.length - 1];
  }

  async function init() {
    const id = idFromPath();
    if (!id) return showNotFound();

    let data;
    try {
      const res = await fetch(`/api/cards/${id}`);
      if (!res.ok) throw new Error('not found');
      data = await res.json();
    } catch {
      return showNotFound();
    }

    const tone = engine.getTone(data.theme, data.tone || engine.defaultToneFor(data.theme));
    const root = document.documentElement;
    root.style.setProperty('--bg-from', tone.palette.bgFrom);
    root.style.setProperty('--bg-to', tone.palette.bgTo);
    root.style.setProperty('--accent', tone.palette.accent);
    root.style.setProperty('--accent2', tone.palette.accent2 || tone.palette.accent);
    root.style.setProperty('--text-on-dark', tone.palette.textOnDark);
    root.style.setProperty('--ease', tone.motion.ease);

    const sealColors = engine.SEAL_COLORS[data.theme] || engine.SEAL_COLORS.love;
    root.style.setProperty('--seal-light', sealColors.light);
    root.style.setProperty('--seal-mid', sealColors.mid);
    root.style.setProperty('--seal-deep', sealColors.deep);
    letterCard.style.setProperty('--accent-signature', sealColors.mid);
    sealIcon.innerHTML = engine.ICONS[data.theme] || engine.ICONS.love;

    cardRecipient.textContent = data.recipient;
    cardSignature.textContent = `— ${data.sender}`;
    if (data.image) {
      cardPhoto.src = data.image;
      cardPhotoWrap.hidden = false;
    }
    document.title = `A card for ${data.recipient} · Keepsake`;

    startAmbient(tone);

    if (reduceMotion) {
      // Reduced motion: skip straight to the resting card, no waiting, no animation.
      renderMessageLines(data.message);
      skipToRest(data);
    } else {
      // Otherwise: show a closed, waiting envelope and do nothing until the
      // recipient actually taps it. The sequence never plays automatically.
      tapHint.textContent = 'tap the seal to open';
      envelope.classList.add('is-in');
      waxSeal.classList.add('is-idle');
      let started = false;
      let finished = false;

      const start = () => {
        if (started) return;
        started = true;
        tapHint.style.display = 'none';
        runSequence(data, tone);
      };
      const skip = () => {
        if (finished) return;
        finished = true;
        skipToRest(data);
      };

      arrivalStage.addEventListener('click', () => {
        if (!started) { start(); return; }
        skip(); // tapping again while it's mid-animation fast-forwards to rest
      });
    }

    $('downloadPngBtn').addEventListener('click', () => downloadPng(letterCard, 'keepsake-card.png'));
    $('downloadPdfBtn').addEventListener('click', () => downloadPdf(letterCard, 'keepsake-card.pdf'));
  }

  function showNotFound() {
    document.body.innerHTML = `
      <div class="not-found">
        <p>This card could not be found. It may have expired, or the link is incomplete.</p>
        <a class="ghost-btn" href="/">Write your own card</a>
      </div>`;
  }

  init();
})();

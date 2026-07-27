(() => {
  const engine = window.KeepsakeThemeEngine;
  const $ = (id) => document.getElementById(id);

  const state = {
    theme: 'love',
    tone: engine.defaultToneFor('love'),
    bg: 'bg-1',
    imageData: null
  };

  const recipientInput = $('recipientInput');
  const senderInput = $('senderInput');
  const messageInput = $('messageInput');
  const themePicker = $('themePicker');
  const tonePicker = $('tonePicker');
  const swatchRow = $('swatchRow');
  const dropzone = $('dropzone');
  const imageInput = $('imageInput');
  const removeImageBtn = $('removeImageBtn');
  const generateBtn = $('generateBtn');

  const aiPanel = $('aiPanel');
  const aiContextInput = $('aiContextInput');
  const aiLengthInput = $('aiLengthInput');
  const aiDraftBtn = $('aiDraftBtn');
  const aiNote = $('aiNote');

  const card = $('card');
  const cardStage = $('cardStage');
  const miniEnvelope = $('miniEnvelope');
  const miniSeal = $('miniSeal');
  const miniSealIcon = $('miniSealIcon');
  const waxSeal = $('waxSeal');
  const sealIcon = $('sealIcon');
  const cardRecipient = $('cardRecipient');
  const cardMessage = $('cardMessage');
  const cardSignature = $('cardSignature');
  const cardPhotoWrap = $('cardPhotoWrap');
  const cardPhoto = $('cardPhoto');

  const actionRow = $('actionRow');
  const shareBtn = $('shareBtn');
  const downloadPngBtn = $('downloadPngBtn');
  const downloadPdfBtn = $('downloadPdfBtn');
  const shareBox = $('shareBox');
  const shareLinkInput = $('shareLinkInput');
  const copyLinkBtn = $('copyLinkBtn');
  const shareNote = $('shareNote');

  // ---------- ambient preview (small taste of the delivery page's mood) ----------
  const previewCanvas = $('previewAmbient');
  const previewCtx = previewCanvas.getContext('2d');
  let previewParticles = [];
  let previewConfig = null;

  function resizePreviewCanvas() {
    const rect = previewCanvas.getBoundingClientRect();
    previewCanvas.width = rect.width || 520;
    previewCanvas.height = rect.height || 560;
  }

  function drawPreviewShape(p, shape, color) {
    previewCtx.save();
    previewCtx.translate(p.x, p.y);
    previewCtx.rotate(p.rot);
    previewCtx.globalAlpha = p.opacity;
    previewCtx.fillStyle = color;
    const s = p.size;
    if (shape === 'heart') {
      previewCtx.beginPath();
      previewCtx.moveTo(0, s * 0.3);
      previewCtx.bezierCurveTo(-s, -s * 0.6, -s * 1.6, s * 0.5, 0, s * 1.4);
      previewCtx.bezierCurveTo(s * 1.6, s * 0.5, s, -s * 0.6, 0, s * 0.3);
      previewCtx.fill();
    } else if (shape === 'petal') {
      previewCtx.beginPath();
      previewCtx.ellipse(0, 0, s, s * 0.55, 0, 0, Math.PI * 2);
      previewCtx.fill();
    } else if (shape === 'confetti') {
      previewCtx.fillRect(-s / 2, -s / 3, s, s * 0.66);
    } else if (shape === 'spark') {
      previewCtx.beginPath();
      previewCtx.moveTo(0, -s); previewCtx.lineTo(s * 0.25, 0);
      previewCtx.lineTo(0, s); previewCtx.lineTo(-s * 0.25, 0);
      previewCtx.closePath(); previewCtx.fill();
    } else {
      previewCtx.beginPath();
      previewCtx.arc(0, 0, s * 0.5, 0, Math.PI * 2);
      previewCtx.fill();
    }
    previewCtx.restore();
  }

  function initPreviewParticles(cfg) {
    resizePreviewCanvas();
    const w = previewCanvas.width, h = previewCanvas.height;
    previewParticles = Array.from({ length: 10 }, () => ({
      x: Math.random() * w, y: Math.random() * h,
      size: 3 + Math.random() * (cfg.shape === 'confetti' ? 4 : 6),
      speed: cfg.speed * 0.6 * (0.6 + Math.random() * 0.8),
      drift: (Math.random() - 0.5) * 0.2,
      rot: Math.random() * Math.PI * 2,
      rotSpeed: (Math.random() - 0.5) * 0.015,
      opacity: 0.3 + Math.random() * 0.4
    }));
  }

  function tickPreviewParticles() {
    if (!previewConfig) return;
    const w = previewCanvas.width, h = previewCanvas.height;
    previewCtx.clearRect(0, 0, w, h);
    const dirMul = previewConfig.direction === 'down' ? 1 : -1;
    previewParticles.forEach(p => {
      p.y += p.speed * dirMul;
      p.x += p.drift;
      p.rot += p.rotSpeed;
      if (dirMul === 1 && p.y > h + 15) { p.y = -15; p.x = Math.random() * w; }
      if (dirMul === -1 && p.y < -15) { p.y = h + 15; p.x = Math.random() * w; }
      drawPreviewShape(p, previewConfig.shape, previewConfig.color);
    });
    requestAnimationFrame(tickPreviewParticles);
  }

  const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  let previewLoopStarted = false;

  function updateAmbientPreview(tone) {
    if (tone.ambient.kind === 'glow') {
      previewCtx.clearRect(0, 0, previewCanvas.width, previewCanvas.height);
      previewConfig = null;
      return;
    }
    previewConfig = tone.ambient;
    initPreviewParticles(tone.ambient);
    if (!reduceMotion && !previewLoopStarted) {
      previewLoopStarted = true;
      tickPreviewParticles();
    } else if (reduceMotion) {
      previewParticles.forEach(p => drawPreviewShape(p, tone.ambient.shape, tone.ambient.color));
    }
  }
  window.addEventListener('resize', () => { if (previewConfig) initPreviewParticles(previewConfig); });

  // ---------- tone picker (rebuilt per theme) ----------
  function renderTonePicker() {
    const tones = engine.THEME_TONES[state.theme];
    tonePicker.innerHTML = '';
    tones.forEach((toneKey, i) => {
      const meta = engine.getTone(state.theme, toneKey);
      const chip = document.createElement('button');
      chip.type = 'button';
      chip.className = 'tone-chip' + (i === 0 ? ' is-active' : '');
      chip.dataset.tone = toneKey;
      chip.textContent = meta.label;
      tonePicker.appendChild(chip);
    });
    state.tone = tones[0];
    applyCardTheme();
  }

  tonePicker.addEventListener('click', (e) => {
    const chip = e.target.closest('.tone-chip');
    if (!chip) return;
    tonePicker.querySelectorAll('.tone-chip').forEach(c => c.classList.remove('is-active'));
    chip.classList.add('is-active');
    state.tone = chip.dataset.tone;
    applyCardTheme();
  });

  function applyCardTheme() {
    card.className = `card theme-${state.theme} ${state.bg}`;
    sealIcon.innerHTML = engine.ICONS[state.theme];
    miniSealIcon.innerHTML = engine.ICONS[state.theme];
    const sealColors = engine.SEAL_COLORS[state.theme];
    waxSeal.style.background = `radial-gradient(circle at 35% 30%, ${sealColors.light}, ${sealColors.mid} 55%, ${sealColors.deep})`;
    miniSeal.style.background = `radial-gradient(circle at 35% 30%, ${sealColors.light}, ${sealColors.mid} 55%, ${sealColors.deep})`;
    const tone = engine.getTone(state.theme, state.tone);
    cardSignature.style.color = tone.palette.accent;
    card.style.setProperty('--accent', tone.palette.accent);

    // The whole page glows with the mood of whatever's being written, not a
    // fixed dark theme regardless of what's selected.
    const root = document.documentElement;
    root.style.setProperty('--page-bg-1', tone.palette.bgFrom);
    root.style.setProperty('--page-bg-2', tone.palette.bgTo);
    root.style.setProperty('--page-glow', tone.palette.accent);
    root.style.setProperty('--page-glow-2', tone.palette.bgTo);

    updateAmbientPreview(tone);
  }

  // ---------- live preview binding ----------
  function updatePreview() {
    cardRecipient.textContent = recipientInput.value.trim() || 'someone dear';
    cardMessage.textContent = messageInput.value.trim() ||
      "Your words will appear here as you write them — this is a live preview of the card you're building.";
    cardSignature.textContent = senderInput.value.trim() ? `— ${senderInput.value.trim()}` : '— a friend';
  }
  [recipientInput, senderInput, messageInput].forEach(el => el.addEventListener('input', updatePreview));

  // ---------- theme selection ----------
  themePicker.addEventListener('click', (e) => {
    const btn = e.target.closest('.theme-chip');
    if (!btn) return;
    themePicker.querySelectorAll('.theme-chip').forEach(c => c.classList.remove('is-active'));
    btn.classList.add('is-active');
    state.theme = btn.dataset.theme;
    renderTonePicker();
  });

  // ---------- background swatches ----------
  swatchRow.addEventListener('click', (e) => {
    const btn = e.target.closest('.swatch');
    if (!btn) return;
    swatchRow.querySelectorAll('.swatch').forEach(c => c.classList.remove('is-active'));
    btn.classList.add('is-active');
    state.bg = btn.dataset.bg;
    applyCardTheme();
  });

  // ---------- image upload ----------
  function handleFile(file) {
    if (!file || !file.type.startsWith('image/')) return;
    const reader = new FileReader();
    reader.onload = (e) => {
      state.imageData = e.target.result;
      cardPhoto.src = state.imageData;
      cardPhotoWrap.hidden = false;
      removeImageBtn.hidden = false;
    };
    reader.readAsDataURL(file);
  }
  dropzone.addEventListener('click', () => imageInput.click());
  imageInput.addEventListener('change', () => handleFile(imageInput.files[0]));
  ['dragover', 'dragenter'].forEach(evt =>
    dropzone.addEventListener(evt, (e) => { e.preventDefault(); dropzone.classList.add('is-drag'); })
  );
  ['dragleave', 'drop'].forEach(evt =>
    dropzone.addEventListener(evt, (e) => { e.preventDefault(); dropzone.classList.remove('is-drag'); })
  );
  dropzone.addEventListener('drop', (e) => handleFile(e.dataTransfer.files[0]));
  removeImageBtn.addEventListener('click', () => {
    state.imageData = null;
    cardPhoto.src = '';
    cardPhotoWrap.hidden = true;
    removeImageBtn.hidden = true;
    imageInput.value = '';
  });

  // ---------- AI framing ----------
  aiDraftBtn.addEventListener('click', async () => {
    const context = aiContextInput.value.trim();
    if (!context) {
      aiNote.textContent = 'Add a little context first — who this is for, and what you want to say.';
      aiNote.hidden = false;
      return;
    }
    aiDraftBtn.disabled = true;
    aiDraftBtn.textContent = 'Writing…';
    aiNote.hidden = true;
    try {
      const res = await fetch('/api/frame-message', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          context,
          theme: state.theme,
          tone: state.tone,
          length: aiLengthInput.value
        })
      });
      if (!res.ok) {
        const body = await res.json().catch(() => ({}));
        throw new Error(body.error || 'request failed');
      }
      const data = await res.json();
      messageInput.value = data.message;
      updatePreview();
      aiNote.textContent = data.source === 'ai'
        ? 'AI-drafted — feel free to edit it before sending.'
        : 'Quick draft (no AI key configured yet) — feel free to edit it before sending.';
      aiNote.hidden = false;
    } catch (err) {
      aiNote.textContent = err.message && err.message !== 'request failed'
        ? err.message
        : "Couldn't reach the writing assist right now — you can still write it yourself below.";
      aiNote.hidden = false;
    } finally {
      aiDraftBtn.disabled = false;
      aiDraftBtn.textContent = 'Frame my message';
    }
  });

  // ---------- seal ----------
  generateBtn.addEventListener('click', () => {
    updatePreview();

    // Bring the stage into view first, before anything animates.
    cardStage.scrollIntoView({ behavior: 'smooth', block: 'center' });

    shareBox.hidden = true;
    shareNote.hidden = true;
    runSealCeremony();
  });

  function runSealCeremony() {
    const busy = cardStage.classList.contains('is-packing')
      || cardStage.classList.contains('is-packed')
      || cardStage.classList.contains('is-returning');
    if (busy) return;

    const PACK_MS         = 500;  // letter shrinks away and disappears
    const ENVELOPE_IN_MS   = 450;  // only then does the envelope fade in, alone
    const PRESS_DELAY      = 200;  // small pause once the envelope has settled
    const PRESS_MS         = 1500; // the mohar drop + press + settle
    const HOLD_MS           = 500;  // sit sealed for a beat
    const ENVELOPE_OUT_MS   = 450;  // envelope fades away
    const CARD_IN_MS        = 500;  // letter fades back in

    miniSeal.classList.remove('is-pressed');
    void miniSeal.offsetWidth; // restart animation if clicked again

    // Stage 1: the letter packs away and disappears completely.
    cardStage.classList.add('is-packing');

    // Stage 2: only once it's gone does the envelope fade in, alone.
    setTimeout(() => {
      cardStage.classList.remove('is-packing');
      cardStage.classList.add('is-packed');
    }, PACK_MS);

    // Stage 3: the mohar drops and presses onto the closed envelope.
    setTimeout(() => {
      miniSeal.classList.add('is-pressed');
    }, PACK_MS + ENVELOPE_IN_MS + PRESS_DELAY);

    // Stage 4: hold the sealed envelope, then it fades away (letter still hidden).
    setTimeout(() => {
      cardStage.classList.remove('is-packed');
      cardStage.classList.add('is-returning');
    }, PACK_MS + ENVELOPE_IN_MS + PRESS_DELAY + PRESS_MS + HOLD_MS);

    // Stage 5: the letter fades back in, now carrying its own small seal mark.
    setTimeout(() => {
      cardStage.classList.remove('is-returning');
      waxSeal.classList.remove('is-set');
      void waxSeal.offsetWidth;
      waxSeal.classList.add('is-set');
    }, PACK_MS + ENVELOPE_IN_MS + PRESS_DELAY + PRESS_MS + HOLD_MS + ENVELOPE_OUT_MS);

    // Stage 6: reveal the share/download actions.
    setTimeout(() => {
      actionRow.hidden = false;
      actionRow.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    }, PACK_MS + ENVELOPE_IN_MS + PRESS_DELAY + PRESS_MS + HOLD_MS + ENVELOPE_OUT_MS + CARD_IN_MS);
  }

  // ---------- share link ----------
  shareBtn.addEventListener('click', async () => {
    shareBtn.disabled = true;
    shareBtn.textContent = 'Sealing…';
    try {
      const payload = {
        recipient: recipientInput.value.trim() || 'someone dear',
        sender: senderInput.value.trim() || 'a friend',
        message: messageInput.value.trim() || 'Thinking of you.',
        theme: state.theme,
        tone: state.tone,
        bg: state.bg,
        image: state.imageData
      };
      const res = await fetch('/api/cards', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
      });
      if (!res.ok) {
        const body = await res.json().catch(() => ({}));
        throw new Error(body.error || 'Request failed');
      }
      const data = await res.json();
      const link = `${window.location.origin}${data.url}`;
      shareLinkInput.value = link;
      shareBox.hidden = false;
      shareNote.hidden = true;
    } catch (err) {
      shareNote.textContent = err.message && err.message !== 'Request failed'
        ? err.message
        : "Couldn't reach the server for a shareable link. Make sure the backend is running (see README) — you can still download the card below.";
      shareNote.hidden = false;
    } finally {
      shareBtn.disabled = false;
      shareBtn.textContent = 'Get shareable link';
    }
  });

  copyLinkBtn.addEventListener('click', async () => {
    shareLinkInput.select();
    try {
      await navigator.clipboard.writeText(shareLinkInput.value);
      copyLinkBtn.textContent = 'Copied!';
      setTimeout(() => (copyLinkBtn.textContent = 'Copy'), 1600);
    } catch {
      document.execCommand('copy');
    }
  });

  // ---------- downloads ----------
  async function downloadPng(cardEl, filename) {
    const canvas = await html2canvas(cardEl, { backgroundColor: null, scale: 2 });
    const link = document.createElement('a');
    link.download = filename;
    link.href = canvas.toDataURL('image/png');
    link.click();
  }
  async function downloadPdf(cardEl, filename) {
    const canvas = await html2canvas(cardEl, { backgroundColor: '#ffffff', scale: 2 });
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
  downloadPngBtn.addEventListener('click', () => downloadPng(card, 'keepsake-card.png'));
  downloadPdfBtn.addEventListener('click', () => downloadPdf(card, 'keepsake-card.pdf'));

  // ---------- boot ----------
  renderTonePicker();
  updatePreview();
})();

/**
 * ============================================================================
 * LÓGICA PRINCIPAL — ENIGMA DE NATAL DA ANA CLARA
 * ============================================================================
 * - Carrega as pistas de data/perguntas.json dinamicamente (1 pista por vez).
 * - O campo administrativo "local" é descartado imediatamente e NUNCA aparece.
 * - A ajuda dos Duendes só é liberada após 5 minutos de tentativa ativa na
 *   pista atual; ao pausar a brincadeira (ou sair para a capa), o cronômetro
 *   pausa exatamente onde parou.
 */

(() => {
  'use strict';

  const CONFIG = window.ENIGMA_SITE_CONFIG;
  const STORAGE_KEY = 'enigma-natal-ana-clara-estado-v3';
  const HINT_DELAY_MS = Math.max(0, Number(CONFIG.elfHintDelaySeconds ?? 300)) * 1000;
  const UNLOCK_TIMESTAMP_MS = Date.parse(CONFIG.unlockDateIso || '2026-12-25T06:00:00-03:00');

  /* ------------------------------------------------------------------------
     Utilitários
     ------------------------------------------------------------------------ */
  const normalizeAnswer = (value, isNumericExpected) => {
    const base = String(value ?? '')
      .trim()
      .toLowerCase()
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .replace(/\s+/g, ' ');

    if (isNumericExpected) {
      return base.replace(/[\s.-]/g, '');
    }
    return base;
  };

  const formatCountdown = (ms) => {
    const totalSeconds = Math.max(0, Math.ceil(ms / 1000));
    const minutes = Math.floor(totalSeconds / 60);
    const seconds = totalSeconds % 60;
    return `${String(minutes).padStart(2, '0')}:${String(seconds).padStart(2, '0')}`;
  };

  /**
   * Extrai apenas pergunta, resposta e dica.
   * Qualquer campo extra do administrador (como "local") é ignorado e descartado.
   */
  const sanitizeQuestions = (rawList) => {
    if (!Array.isArray(rawList)) return [];
    return rawList
      .filter(
        (item) =>
          item &&
          typeof item.pergunta === 'string' &&
          item.pergunta.trim().length > 0 &&
          item.resposta !== undefined &&
          item.resposta !== null &&
          String(item.resposta).trim().length > 0
      )
      .map((item) => ({
        pergunta: item.pergunta.trim(),
        resposta: String(item.resposta).trim(),
        dica: typeof item.dica === 'string' ? item.dica.trim() : ''
      }));
  };

  /* ------------------------------------------------------------------------
     Sintetizador leve de Sinos Natalinos (Web Audio API — desligado por padrão)
     ------------------------------------------------------------------------ */
  let soundEnabled = false;
  let audioCtx = null;

  const ensureAudioContext = () => {
    if (!audioCtx) {
      const Ctx = window.AudioContext || window.webkitAudioContext;
      if (Ctx) audioCtx = new Ctx();
    }
    if (audioCtx && audioCtx.state === 'suspended') {
      audioCtx.resume();
    }
    return audioCtx;
  };

  const playChime = (notes = [587.33, 880]) => {
    if (!soundEnabled) return;
    const ctx = ensureAudioContext();
    if (!ctx) return;

    const now = ctx.currentTime;
    notes.forEach((freq, idx) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(freq, now + idx * 0.09);

      gain.gain.setValueAtTime(0.0001, now + idx * 0.09);
      gain.gain.exponentialRampToValueAtTime(0.11, now + idx * 0.09 + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + idx * 0.09 + 0.42);

      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now + idx * 0.09);
      osc.stop(now + idx * 0.09 + 0.45);
    });
  };

  const playVictoryFanfare = () => {
    playChime([523.25, 659.25, 783.99, 1046.5, 1318.5]);
  };

  /* ------------------------------------------------------------------------
     Controle de Som e Movimento (WCAG 2.2.2)
     ------------------------------------------------------------------------ */
  const prefersReducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  let motionPaused = prefersReducedMotion;

  const toggleMotionBtn = document.getElementById('toggle-motion');
  const gateToggleMotionBtn = document.getElementById('gate-toggle-motion');
  const toggleSoundBtn = document.getElementById('toggle-sound');

  const syncMotionUI = () => {
    document.body.classList.toggle('motion-paused', motionPaused);
    if (toggleMotionBtn) {
      const label = toggleMotionBtn.querySelector('.control-label');
      if (label) {
        label.textContent = motionPaused ? 'Ativar neve' : 'Pausar neve';
      }
    }
    if (gateToggleMotionBtn) {
      const label = gateToggleMotionBtn.querySelector('.control-label');
      if (label) {
        label.textContent = motionPaused ? 'Ativar animações' : 'Pausar animações';
      }
    }
  };

  const syncSoundUI = () => {
    if (toggleSoundBtn) {
      const label = toggleSoundBtn.querySelector('.control-label');
      if (label) {
        label.textContent = soundEnabled ? 'Desativar sinos' : 'Ativar sinos';
      }
    }
  };

  const handleToggleMotion = () => {
    motionPaused = !motionPaused;
    syncMotionUI();
    if (!motionPaused) {
      startSnowLoop();
      if (countdownGateEl && !countdownGateEl.hidden) {
        startGateSparkleLoop();
      }
      if (victoryStageEl && !victoryStageEl.hidden) {
        startCelebrationLoop();
      }
    }
  };

  if (toggleMotionBtn) {
    toggleMotionBtn.addEventListener('click', handleToggleMotion);
  }
  if (gateToggleMotionBtn) {
    gateToggleMotionBtn.addEventListener('click', handleToggleMotion);
  }

  if (toggleSoundBtn) {
    toggleSoundBtn.addEventListener('click', () => {
      soundEnabled = !soundEnabled;
      syncSoundUI();
      if (soundEnabled) playChime([659.25, 783.99, 1046.5]);
    });
  }

  syncMotionUI();
  syncSoundUI();

  /* ------------------------------------------------------------------------
     Animação Suave de Neve em Canvas
     ------------------------------------------------------------------------ */
  const snowCanvas = document.getElementById('snow-canvas');
  const snowCtx = snowCanvas ? snowCanvas.getContext('2d') : null;
  let flakes = [];
  let snowFrameId = null;

  const resizeSnow = () => {
    if (!snowCanvas) return;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    snowCanvas.width = Math.floor(window.innerWidth * dpr);
    snowCanvas.height = Math.floor(window.innerHeight * dpr);
    if (snowCtx) snowCtx.setTransform(dpr, 0, 0, dpr, 0, 0);

    const targetCount = Math.min(68, Math.max(24, Math.floor(window.innerWidth / 22)));
    flakes = Array.from({ length: targetCount }, () => ({
      x: Math.random() * window.innerWidth,
      y: Math.random() * window.innerHeight,
      r: 1.3 + Math.random() * 2.8,
      speedY: 0.45 + Math.random() * 0.95,
      driftX: (Math.random() - 0.5) * 0.42,
      alpha: 0.35 + Math.random() * 0.5
    }));
  };

  const renderSnowFrame = () => {
    if (!snowCtx || motionPaused) {
      snowFrameId = null;
      return;
    }

    const w = window.innerWidth;
    const h = window.innerHeight;
    snowCtx.clearRect(0, 0, w, h);

    for (const flake of flakes) {
      flake.y += flake.speedY;
      flake.x += flake.driftX + Math.sin(flake.y * 0.012) * 0.25;

      if (flake.y > h + 8) {
        flake.y = -8;
        flake.x = Math.random() * w;
      }
      if (flake.x > w + 8) flake.x = -8;
      if (flake.x < -8) flake.x = w + 8;

      snowCtx.beginPath();
      snowCtx.arc(flake.x, flake.y, flake.r, 0, Math.PI * 2);
      snowCtx.fillStyle = `rgba(255, 253, 248, ${flake.alpha})`;
      snowCtx.fill();
    }

    snowFrameId = window.requestAnimationFrame(renderSnowFrame);
  };

  const startSnowLoop = () => {
    if (!snowCtx || motionPaused || snowFrameId !== null) return;
    snowFrameId = window.requestAnimationFrame(renderSnowFrame);
  };

  if (snowCanvas && snowCtx) {
    resizeSnow();
    window.addEventListener('resize', resizeSnow, { passive: true });
    if (!motionPaused) startSnowLoop();
  }

  /* ------------------------------------------------------------------------
     Modal Nativo <dialog> para Personagens + fallback para closedby="any"
     ------------------------------------------------------------------------ */
  const characterDialog = document.getElementById('character-dialog');
  const dialogBadge = document.getElementById('dialog-badge');
  const dialogTitle = document.getElementById('dialog-title');
  const dialogImage = document.getElementById('dialog-image');
  const dialogContent = document.getElementById('dialog-content');

  if (characterDialog) {
    characterDialog.addEventListener('close', () => {
      characterDialog.returnValue = '';
    });

    if (!('closedBy' in HTMLDialogElement.prototype)) {
      const isOutside = (event, dlg) => {
        const rect = dlg.getBoundingClientRect();
        return (
          event.clientX < rect.left ||
          event.clientX > rect.right ||
          event.clientY < rect.top ||
          event.clientY > rect.bottom
        );
      };

      let pressedOutside = false;
      characterDialog.addEventListener('pointerdown', (event) => {
        pressedOutside = isOutside(event, characterDialog);
      });
      characterDialog.addEventListener('pointerup', (event) => {
        if (pressedOutside && isOutside(event, characterDialog)) {
          characterDialog.close();
        }
      });
    }
  }

  const openCharacterModal = (key) => {
    const data = CONFIG.characters[key];
    if (!data || !characterDialog) return;

    dialogBadge.textContent = data.badge;
    dialogTitle.textContent = data.title;
    dialogImage.src = data.image;
    dialogImage.alt = data.alt;
    dialogContent.innerHTML = '';

    data.paragraphs.forEach((text) => {
      const p = document.createElement('p');
      p.textContent = text;
      dialogContent.appendChild(p);
    });

    playChime([659.25, 987.77]);
    characterDialog.showModal();
  };

  document.querySelectorAll('[data-character]').forEach((button) => {
    button.addEventListener('click', () => {
      openCharacterModal(button.getAttribute('data-character'));
    });
  });

  /* ------------------------------------------------------------------------
     Tela de Bloqueio / Contagem Regressiva até 25/12/2026 às 06:00
     ------------------------------------------------------------------------ */
  const countdownGateEl = document.getElementById('countdown-gate');
  const siteHeaderEl = document.getElementById('site-header');
  const mainContentEl = document.getElementById('conteudo-principal');
  const siteFooterEl = document.getElementById('site-footer');
  const gateReleaseDateEl = document.getElementById('gate-release-date');
  const gateSubtitleEl = document.getElementById('gate-subtitle');
  const cdDaysEl = document.getElementById('cd-days');
  const cdHoursEl = document.getElementById('cd-hours');
  const cdMinutesEl = document.getElementById('cd-minutes');
  const cdSecondsEl = document.getElementById('cd-seconds');
  const gateSparkleCanvas = document.getElementById('gate-sparkle-canvas');
  const gateSparkleCtx = gateSparkleCanvas ? gateSparkleCanvas.getContext('2d') : null;

  let serverClockOffsetMs = 0;
  let siteUnlocked = false;
  let gateIntervalId = null;
  let gateSparkles = [];
  let gateSparkleFrameId = null;

  const getTrustedNowMs = () => Date.now() + serverClockOffsetMs;

  const resizeGateSparkles = () => {
    if (!gateSparkleCanvas) return;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    gateSparkleCanvas.width = Math.floor(window.innerWidth * dpr);
    gateSparkleCanvas.height = Math.floor(window.innerHeight * dpr);
    if (gateSparkleCtx) {
      gateSparkleCtx.setTransform(dpr, 0, 0, dpr, 0, 0);
    }

    const count = Math.min(55, Math.max(24, Math.floor(window.innerWidth / 28)));
    const palette = ['#ffe07d', '#ff6b78', '#63e297', '#ffffff'];
    gateSparkles = Array.from({ length: count }, (_, idx) => ({
      x: Math.random() * window.innerWidth,
      y: Math.random() * window.innerHeight,
      size: 2.5 + Math.random() * 4.5,
      speedY: 0.25 + Math.random() * 0.65,
      phase: Math.random() * Math.PI * 2,
      color: palette[idx % palette.length]
    }));
  };

  const stopGateSparkleLoop = () => {
    if (gateSparkleFrameId !== null) {
      window.cancelAnimationFrame(gateSparkleFrameId);
      gateSparkleFrameId = null;
    }
  };

  const renderGateSparkleFrame = () => {
    if (!gateSparkleCtx || motionPaused || siteUnlocked) {
      gateSparkleFrameId = null;
      return;
    }

    const w = window.innerWidth;
    const h = window.innerHeight;
    gateSparkleCtx.clearRect(0, 0, w, h);

    for (const s of gateSparkles) {
      s.y -= s.speedY;
      s.phase += 0.04;
      if (s.y < -12) {
        s.y = h + 12;
        s.x = Math.random() * w;
      }

      const alpha = 0.35 + (Math.sin(s.phase) + 1) * 0.3;
      gateSparkleCtx.save();
      gateSparkleCtx.globalAlpha = alpha;
      gateSparkleCtx.fillStyle = s.color;
      gateSparkleCtx.translate(s.x, s.y);
      gateSparkleCtx.beginPath();
      for (let k = 0; k < 5; k += 1) {
        const angle = (k * 4 * Math.PI) / 5 - Math.PI / 2;
        const px = Math.cos(angle) * s.size;
        const py = Math.sin(angle) * s.size;
        if (k === 0) gateSparkleCtx.moveTo(px, py);
        else gateSparkleCtx.lineTo(px, py);
      }
      gateSparkleCtx.closePath();
      gateSparkleCtx.fill();
      gateSparkleCtx.restore();
    }

    gateSparkleFrameId = window.requestAnimationFrame(renderGateSparkleFrame);
  };

  const startGateSparkleLoop = () => {
    if (!gateSparkleCtx || motionPaused || siteUnlocked || gateSparkleFrameId !== null) return;
    if (gateSparkles.length === 0) resizeGateSparkles();
    gateSparkleFrameId = window.requestAnimationFrame(renderGateSparkleFrame);
  };

  if (gateSparkleCanvas && gateSparkleCtx) {
    resizeGateSparkles();
    window.addEventListener(
      'resize',
      () => {
        if (!siteUnlocked) resizeGateSparkles();
      },
      { passive: true }
    );
  }

  /* ------------------------------------------------------------------------
     Motor do Enigma + Cronômetro Pausável de 5 Minutos para Ajuda dos Duendes
     ------------------------------------------------------------------------ */
  const homeView = document.getElementById('home-view');
  const gameView = document.getElementById('game-view');
  const homeNav = document.getElementById('home-nav');
  const brandHomeBtn = document.getElementById('brand-home-btn');
  const backHomeBtn = document.getElementById('btn-back-home');
  const pauseGameBtn = document.getElementById('btn-pause-game');
  const resumeGameBtn = document.getElementById('btn-resume-game');
  const victoryHomeBtn = document.getElementById('btn-victory-home');
  const restartVictoryBtn = document.getElementById('btn-restart-victory');

  const statusBoxEl = document.getElementById('game-status-box');
  const progressCardEl = document.getElementById('trail-progress-card');
  const stepPillEl = document.getElementById('game-step-pill');
  const progressTextEl = document.getElementById('progress-text');
  const progressPercentEl = document.getElementById('progress-percent');
  const sleighFillEl = document.getElementById('sleigh-fill');
  const sleighMarkerEl = document.getElementById('sleigh-marker');
  const progressNativeEl = document.getElementById('enigma-progress');
  const trailStepsEl = document.getElementById('trail-steps');
  const pauseStageEl = document.getElementById('pause-stage');
  const pauseTitleEl = document.getElementById('pause-title');
  const pauseTimerStatusEl = document.getElementById('pause-timer-status');
  const clueStageEl = document.getElementById('clue-stage');
  const victoryStageEl = document.getElementById('victory-stage');
  const victoryPrankActEl = document.getElementById('victory-prank-act');
  const victoryRevealActEl = document.getElementById('victory-reveal-act');
  const victoryTitleEl = document.getElementById('victory-title');
  const revealTitleEl = document.getElementById('reveal-title');
  const cryBtn = document.getElementById('btn-cry');
  const celebrationCanvas = document.getElementById('celebration-canvas');
  const celebrationCtx = celebrationCanvas ? celebrationCanvas.getContext('2d') : null;

  let questions = [];
  let questionsLoaded = false;

  // Estado persistido da brincadeira
  let currentStep = 0;
  let clueElapsedMs = 0;
  let isPaused = false;
  let prankRevealed = false;

  // Animação natalina de confetes e estrelas na tela final
  let celebrationParticles = [];
  let celebrationFrameId = null;

  const resizeCelebrationCanvas = () => {
    if (!celebrationCanvas || !victoryStageEl) return;
    const rect = victoryStageEl.getBoundingClientRect();
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    celebrationCanvas.width = Math.max(1, Math.floor(rect.width * dpr));
    celebrationCanvas.height = Math.max(1, Math.floor(rect.height * dpr));
    if (celebrationCtx) {
      celebrationCtx.setTransform(dpr, 0, 0, dpr, 0, 0);
    }
  };

  const spawnCelebrationBurst = (count = 55, mode = 'christmas') => {
    if (!victoryStageEl) return;
    const rect = victoryStageEl.getBoundingClientRect();
    const w = Math.max(300, rect.width);
    const h = Math.max(300, rect.height);
    const colors =
      mode === 'love'
        ? ['#ffe07d', '#ff5c77', '#ffffff', '#63e297', '#ff9ebb']
        : ['#ffe07d', '#ff4d5a', '#63e297', '#ffffff', '#5ce1ff'];

    for (let i = 0; i < count; i += 1) {
      celebrationParticles.push({
        x: Math.random() * w,
        y: -10 - Math.random() * (h * 0.45),
        vx: (Math.random() - 0.5) * 1.4,
        vy: 1.1 + Math.random() * 2.1,
        size: 4 + Math.random() * 5,
        rotation: Math.random() * Math.PI * 2,
        vRot: (Math.random() - 0.5) * 0.14,
        color: colors[i % colors.length],
        shape: mode === 'love' && i % 3 === 0 ? 'heart' : i % 2 === 0 ? 'star' : 'ribbon'
      });
    }

    if (celebrationParticles.length > 140) {
      celebrationParticles = celebrationParticles.slice(-140);
    }
  };

  const stopCelebrationLoop = () => {
    if (celebrationFrameId !== null) {
      window.cancelAnimationFrame(celebrationFrameId);
      celebrationFrameId = null;
    }
  };

  const renderCelebrationFrame = () => {
    if (!celebrationCtx || !victoryStageEl || victoryStageEl.hidden || motionPaused) {
      celebrationFrameId = null;
      return;
    }

    const rect = victoryStageEl.getBoundingClientRect();
    const w = rect.width;
    const h = rect.height;
    celebrationCtx.clearRect(0, 0, w, h);

    for (const p of celebrationParticles) {
      p.x += p.vx + Math.sin(p.y * 0.025) * 0.45;
      p.y += p.vy;
      p.rotation += p.vRot;

      if (p.y > h + 16) {
        p.y = -12;
        p.x = Math.random() * w;
      }
      if (p.x < -16) p.x = w + 12;
      if (p.x > w + 16) p.x = -12;

      celebrationCtx.save();
      celebrationCtx.translate(p.x, p.y);
      celebrationCtx.rotate(p.rotation);
      celebrationCtx.fillStyle = p.color;

      if (p.shape === 'heart') {
        const s = p.size * 0.7;
        celebrationCtx.beginPath();
        celebrationCtx.moveTo(0, s);
        celebrationCtx.bezierCurveTo(-s * 1.4, -s * 0.2, -s * 0.8, -s * 1.3, 0, -s * 0.4);
        celebrationCtx.bezierCurveTo(s * 0.8, -s * 1.3, s * 1.4, -s * 0.2, 0, s);
        celebrationCtx.fill();
      } else if (p.shape === 'star') {
        const r = p.size * 0.7;
        celebrationCtx.beginPath();
        for (let k = 0; k < 5; k += 1) {
          const angle = (k * 4 * Math.PI) / 5 - Math.PI / 2;
          const px = Math.cos(angle) * r;
          const py = Math.sin(angle) * r;
          if (k === 0) celebrationCtx.moveTo(px, py);
          else celebrationCtx.lineTo(px, py);
        }
        celebrationCtx.closePath();
        celebrationCtx.fill();
      } else {
        celebrationCtx.fillRect(-p.size / 2, -p.size / 4, p.size, p.size / 2);
      }

      celebrationCtx.restore();
    }

    celebrationFrameId = window.requestAnimationFrame(renderCelebrationFrame);
  };

  const startCelebrationLoop = (mode = 'christmas') => {
    if (!celebrationCtx || motionPaused) return;
    resizeCelebrationCanvas();
    if (celebrationParticles.length < 40) {
      spawnCelebrationBurst(55, mode);
    }
    if (celebrationFrameId === null) {
      celebrationFrameId = window.requestAnimationFrame(renderCelebrationFrame);
    }
  };

  window.addEventListener(
    'resize',
    () => {
      if (victoryStageEl && !victoryStageEl.hidden) {
        resizeCelebrationCanvas();
      }
    },
    { passive: true }
  );

  // Estado de execução em memória (NUNCA conta enquanto pausado ou fora da tela de jogo)
  let isInGameView = false;
  let isTransitioningClue = false;
  let runningSince = null;
  let hintTickIntervalId = null;
  let lastSavedTickAt = 0;

  // Referências leves do bloco de dica da pista ativa (para atualizar sem recriar o <input>)
  let activeHintSlotEl = null;
  let activeHintCountdownEl = null;
  let activeHintBarFillEl = null;
  let activeHintText = '';
  let activeHintUnlockedRendered = false;

  const loadSavedState = () => {
    try {
      const raw = window.localStorage.getItem(STORAGE_KEY);
      if (!raw) return { step: 0, elapsedMs: 0, paused: false };
      const parsed = JSON.parse(raw);
      const step =
        Number.isInteger(parsed.step) && parsed.step >= 0 ? parsed.step : 0;
      const elapsedMs =
        typeof parsed.elapsedMs === 'number' && Number.isFinite(parsed.elapsedMs)
          ? Math.min(HINT_DELAY_MS, Math.max(0, parsed.elapsedMs))
          : 0;
      const paused = Boolean(parsed.paused);
      return { step, elapsedMs, paused };
    } catch {
      return { step: 0, elapsedMs: 0, paused: false };
    }
  };

  const getActiveElapsedMs = () => {
    const extra = runningSince !== null ? Math.max(0, Date.now() - runningSince) : 0;
    return Math.min(HINT_DELAY_MS, clueElapsedMs + extra);
  };

  const getRemainingHintMs = () => Math.max(0, HINT_DELAY_MS - getActiveElapsedMs());

  const saveGameState = () => {
    try {
      const payload = {
        step: currentStep,
        elapsedMs: Math.round(getActiveElapsedMs()),
        paused: isPaused
      };
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(payload));
    } catch {
      // Ignora silenciosamente se localStorage não estiver disponível
    }
  };

  const stopTimerInterval = () => {
    if (hintTickIntervalId !== null) {
      window.clearInterval(hintTickIntervalId);
      hintTickIntervalId = null;
    }
  };

  /**
   * Congela imediatamente o cronômetro acumulando exatamente o tempo decorrido
   * até este instante (sem alterar a flag manual isPaused).
   */
  const freezeTimer = () => {
    if (runningSince !== null) {
      clueElapsedMs = Math.min(
        HINT_DELAY_MS,
        clueElapsedMs + Math.max(0, Date.now() - runningSince)
      );
      runningSince = null;
    }
    stopTimerInterval();
    saveGameState();
  };

  const renderUnlockedHintIntoSlot = () => {
    if (!activeHintSlotEl || !activeHintText) return;
    activeHintSlotEl.innerHTML = '';

    const hintDetails = document.createElement('details');
    hintDetails.className = 'elf-hint';

    const hintSummary = document.createElement('summary');
    hintSummary.textContent = '🧝 Pedir uma ajudinha dos Duendes (Liberada! ✨)';

    const hintP = document.createElement('p');
    hintP.textContent = activeHintText;

    hintDetails.append(hintSummary, hintP);
    activeHintSlotEl.appendChild(hintDetails);

    activeHintCountdownEl = null;
    activeHintBarFillEl = null;
    activeHintUnlockedRendered = true;
  };

  const renderLockedHintIntoSlot = () => {
    if (!activeHintSlotEl || !activeHintText) return;
    activeHintSlotEl.innerHTML = '';

    const remainingMs = getRemainingHintMs();
    const progressPct =
      HINT_DELAY_MS > 0
        ? Math.min(100, Math.round((getActiveElapsedMs() / HINT_DELAY_MS) * 100))
        : 100;

    const lockedBox = document.createElement('div');
    lockedBox.className = 'elf-hint-locked';

    const header = document.createElement('div');
    header.className = 'elf-hint-locked-header';

    const titleSpan = document.createElement('span');
    titleSpan.className = 'elf-hint-locked-title';
    titleSpan.textContent = '🔒 Ajuda dos Duendes bloqueada';

    const countdownSpan = document.createElement('span');
    countdownSpan.className = 'elf-hint-countdown';
    countdownSpan.textContent = `⏳ Libera em ${formatCountdown(remainingMs)}`;

    header.append(titleSpan, countdownSpan);

    const bar = document.createElement('div');
    bar.className = 'elf-hint-bar';
    bar.setAttribute('aria-hidden', 'true');

    const barFill = document.createElement('div');
    barFill.className = 'elf-hint-bar-fill';
    barFill.style.setProperty('--hint-pct', `${progressPct}%`);
    bar.appendChild(barFill);

    const note = document.createElement('p');
    note.className = 'elf-hint-locked-note';
    const minutesLabel = Math.round(HINT_DELAY_MS / 60000);
    note.textContent = `Tente procurar por ${minutesLabel} minutos antes de pedir ajuda! Se pausar a brincadeira, o tempo também pausa.`;

    lockedBox.append(header, bar, note);
    activeHintSlotEl.appendChild(lockedBox);

    activeHintCountdownEl = countdownSpan;
    activeHintBarFillEl = barFill;
    activeHintUnlockedRendered = false;
  };

  const onHintTimerTick = () => {
    if (!isInGameView || isPaused || runningSince === null) {
      stopTimerInterval();
      return;
    }

    const elapsed = getActiveElapsedMs();
    const remaining = Math.max(0, HINT_DELAY_MS - elapsed);

    const now = Date.now();
    if (now - lastSavedTickAt >= 1000) {
      lastSavedTickAt = now;
      saveGameState();
    }

    if (remaining <= 0) {
      clueElapsedMs = HINT_DELAY_MS;
      runningSince = null;
      stopTimerInterval();
      saveGameState();

      if (activeHintText && !activeHintUnlockedRendered) {
        renderUnlockedHintIntoSlot();
        playChime([659.25, 880, 1046.5]);
      }
      return;
    }

    if (activeHintCountdownEl) {
      activeHintCountdownEl.textContent = `⏳ Libera em ${formatCountdown(remaining)}`;
    }
    if (activeHintBarFillEl && HINT_DELAY_MS > 0) {
      const pct = Math.min(100, (elapsed / HINT_DELAY_MS) * 100);
      activeHintBarFillEl.style.setProperty('--hint-pct', `${pct.toFixed(1)}%`);
    }
  };

  const startTimerIfEligible = () => {
    if (
      !isInGameView ||
      isPaused ||
      !questionsLoaded ||
      currentStep >= questions.length
    ) {
      return;
    }

    if (clueElapsedMs >= HINT_DELAY_MS) {
      runningSince = null;
      stopTimerInterval();
      return;
    }

    if (runningSince === null) {
      runningSince = Date.now();
      lastSavedTickAt = runningSince;
    }

    if (hintTickIntervalId === null) {
      hintTickIntervalId = window.setInterval(onHintTimerTick, 250);
    }
  };

  const syncPauseButton = () => {
    if (!pauseGameBtn) return;
    const canPause = questionsLoaded && currentStep < questions.length;
    pauseGameBtn.hidden = !canPause;
    if (!canPause) return;

    pauseGameBtn.classList.toggle('btn-pause--paused', isPaused);
    const iconSpan = pauseGameBtn.querySelector('[aria-hidden="true"]');
    const labelSpan = pauseGameBtn.querySelector('.pause-btn-label');

    if (iconSpan) iconSpan.textContent = isPaused ? '▶️' : '⏸️';
    if (labelSpan) labelSpan.textContent = isPaused ? 'Retomar' : 'Pausar';
  };

  const pauseGame = () => {
    if (!questionsLoaded || currentStep >= questions.length || isPaused || isTransitioningClue) {
      return;
    }
    freezeTimer();
    isPaused = true;
    saveGameState();
    playChime([440, 392]);
    renderGame(true);
  };

  const resumeGame = () => {
    if (!questionsLoaded || currentStep >= questions.length || !isPaused) return;
    isPaused = false;
    saveGameState();
    playChime([523.25, 659.25]);
    renderGame(true);
  };

  const updateStartButtonsLabel = () => {
    const state = loadSavedState();
    const step = questionsLoaded ? currentStep : state.step;
    const paused = questionsLoaded ? isPaused : state.paused;
    const total = questions.length;

    document.querySelectorAll('.start-game-label').forEach((span) => {
      if (total > 0 && step >= total) {
        span.textContent = 'Ver Prêmio Final do Enigma! 🎁';
      } else if (paused && step < (total || Infinity)) {
        span.textContent =
          total > 0
            ? `Retomar Brincadeira (Pausada • Pista ${step + 1}/${total})`
            : `Retomar Brincadeira (Pausada)`;
      } else if (step > 0 || state.elapsedMs > 0) {
        span.textContent =
          total > 0
            ? `Continuar Brincadeira (Pista ${step + 1} de ${total})`
            : `Continuar Brincadeira (Pista ${step + 1})`;
      } else {
        span.textContent = 'Começar a Brincadeira!';
      }
    });
  };

  const showHomeView = () => {
    isInGameView = false;
    // Ao voltar para a capa, pausa o relógio para não contar tempo fora da brincadeira
    freezeTimer();
    stopCelebrationLoop();

    if (gameView) gameView.hidden = true;
    if (homeView) homeView.hidden = false;
    if (homeNav) homeNav.hidden = false;
    updateStartButtonsLabel();
    window.scrollTo({ top: 0, behavior: prefersReducedMotion ? 'auto' : 'smooth' });
  };

  const showGameView = async () => {
    isInGameView = true;
    if (homeView) homeView.hidden = true;
    if (homeNav) homeNav.hidden = true;
    if (gameView) gameView.hidden = false;
    window.scrollTo({ top: 0, behavior: prefersReducedMotion ? 'auto' : 'smooth' });
    playChime([523.25, 659.25, 783.99]);

    if (!questionsLoaded) {
      await loadQuestionsFromJson();
    } else {
      renderGame();
    }
  };

  const showStatusMessage = (title, description, allowFileUpload = false) => {
    freezeTimer();
    if (!statusBoxEl) return;
    if (progressCardEl) progressCardEl.hidden = true;
    if (pauseStageEl) pauseStageEl.hidden = true;
    if (clueStageEl) clueStageEl.hidden = true;
    if (victoryStageEl) victoryStageEl.hidden = true;
    if (pauseGameBtn) pauseGameBtn.hidden = true;

    statusBoxEl.hidden = false;
    statusBoxEl.innerHTML = '';

    const heading = document.createElement('h2');
    heading.textContent = title;

    const desc = document.createElement('p');
    desc.textContent = description;

    statusBoxEl.append(heading, desc);

    if (allowFileUpload) {
      const hintP = document.createElement('p');
      hintP.textContent =
        'Dica: abra o site por um servidor local (ex.: python3 -m http.server) ou hospede no GitHub Pages/Netlify para carregar automaticamente, ou selecione o arquivo agora:';

      const fileLabel = document.createElement('label');
      fileLabel.className = 'btn-primary file-picker-label';
      fileLabel.textContent = '📂 Selecionar data/perguntas.json';

      const fileInput = document.createElement('input');
      fileInput.type = 'file';
      fileInput.accept = '.json,application/json';
      fileInput.className = 'visually-hidden';

      fileInput.addEventListener('change', async () => {
        const file = fileInput.files && fileInput.files[0];
        if (!file) return;
        try {
          const text = await file.text();
          const parsed = JSON.parse(text);
          const sanitized = sanitizeQuestions(parsed);
          if (sanitized.length === 0) {
            showStatusMessage(
              'Arquivo sem pistas válidas',
              'Verifique se o JSON contém uma lista com os campos "pergunta" e "resposta".',
              true
            );
            return;
          }
          hydrateQuestions(sanitized);
          renderGame();
        } catch {
          showStatusMessage(
            'Não foi possível ler o JSON',
            'Verifique se o arquivo selecionado está em formato JSON válido.',
            true
          );
        }
      });

      fileLabel.appendChild(fileInput);
      statusBoxEl.append(hintP, fileLabel);
    }
  };

  const hydrateQuestions = (sanitizedList) => {
    questions = sanitizedList;
    questionsLoaded = true;
    const saved = loadSavedState();
    currentStep = Math.min(saved.step, questions.length);
    clueElapsedMs = currentStep >= questions.length ? 0 : saved.elapsedMs;
    isPaused = currentStep >= questions.length ? false : saved.paused;
    updateStartButtonsLabel();
  };

  const loadQuestionsFromJson = async () => {
    showStatusMessage(
      'Preparando as pistas mágicas... ❄️',
      'Os duendes estão abrindo o mapa do Natal!'
    );

    try {
      const response = await window.fetch(CONFIG.questionsUrl, { cache: 'no-store' });
      if (!response.ok) {
        throw new Error(`HTTP ${response.status}`);
      }
      const rawData = await response.json();
      const sanitized = sanitizeQuestions(rawData);

      if (sanitized.length === 0) {
        showStatusMessage(
          'Nenhuma pista encontrada',
          'Adicione perguntas no arquivo data/perguntas.json com "pergunta" e "resposta".',
          true
        );
        return;
      }

      hydrateQuestions(sanitized);
      renderGame();
    } catch {
      showStatusMessage(
        'Não foi possível carregar data/perguntas.json automaticamente',
        'Quando o site é aberto direto como arquivo (file://), o navegador bloqueia a leitura automática de arquivos JSON.',
        true
      );
    }
  };

  const renderProgress = () => {
    const total = questions.length;
    const completed = Math.min(currentStep, total);
    const percent = total > 0 ? Math.round((completed / total) * 100) : 0;

    if (stepPillEl) {
      stepPillEl.textContent =
        completed >= total ? 'Concluído! 🎉' : `Pista ${completed + 1} de ${total}`;
    }

    if (progressTextEl) {
      progressTextEl.textContent =
        completed >= total
          ? `Todas as ${total} pistas desvendadas! 🎁`
          : isPaused
            ? `Pista ${completed + 1} de ${total} (Pausada)`
            : `Pista ${completed + 1} de ${total}`;
    }

    if (progressPercentEl) {
      progressPercentEl.textContent = `${percent}% concluído`;
    }

    if (progressNativeEl) {
      progressNativeEl.max = total;
      progressNativeEl.value = completed;
    }

    if (sleighFillEl) sleighFillEl.style.setProperty('--progress-pct', `${percent}%`);
    if (sleighMarkerEl) sleighMarkerEl.style.setProperty('--progress-pct', `${percent}%`);

    if (!trailStepsEl) return;
    trailStepsEl.innerHTML = '';

    questions.forEach((_, idx) => {
      const li = document.createElement('li');
      li.className = 'bauble';

      if (idx < currentStep) {
        li.classList.add('bauble--done');
        li.textContent = '✓';
        li.setAttribute('aria-label', `Pista ${idx + 1} concluída`);
      } else if (idx === currentStep && currentStep < total) {
        li.classList.add('bauble--current');
        li.textContent = String(idx + 1);
        li.setAttribute('aria-current', 'step');
        li.setAttribute('aria-label', `Pista atual: ${idx + 1}`);
      } else {
        li.textContent = String(idx + 1);
        li.setAttribute('aria-label', `Pista ${idx + 1} bloqueada`);
      }

      trailStepsEl.appendChild(li);
    });
  };

  const renderGame = (focusHeading = false) => {
    if (statusBoxEl) statusBoxEl.hidden = true;
    if (progressCardEl) progressCardEl.hidden = false;

    syncPauseButton();
    renderProgress();

    const total = questions.length;

    // 1. Vitória final (Ato 1: Pegadinha do Grinch -> Ato 2: Surpresa do Pai)
    if (currentStep >= total) {
      freezeTimer();
      if (pauseStageEl) pauseStageEl.hidden = true;
      if (clueStageEl) clueStageEl.hidden = true;
      if (victoryStageEl) victoryStageEl.hidden = false;

      if (victoryPrankActEl) victoryPrankActEl.hidden = prankRevealed;
      if (victoryRevealActEl) victoryRevealActEl.hidden = !prankRevealed;

      startCelebrationLoop(prankRevealed ? 'love' : 'christmas');

      if (focusHeading) {
        if (prankRevealed && revealTitleEl) {
          revealTitleEl.focus();
        } else if (victoryTitleEl) {
          victoryTitleEl.focus();
        }
      }
      return;
    }

    stopCelebrationLoop();
    if (victoryStageEl) victoryStageEl.hidden = true;

    const clue = questions[currentStep];

    // 2. Estado Pausado — cronômetro congelado!
    if (isPaused) {
      freezeTimer();
      if (clueStageEl) clueStageEl.hidden = true;
      if (pauseStageEl) pauseStageEl.hidden = false;

      if (pauseTimerStatusEl) {
        if (!clue.dica) {
          pauseTimerStatusEl.textContent = `⏸️ Pausada na Pista ${currentStep + 1} de ${total}`;
        } else {
          const remaining = getRemainingHintMs();
          pauseTimerStatusEl.textContent =
            remaining <= 0
              ? '✨ Ajuda dos Duendes já está liberada para esta pista!'
              : `⏳ Ajuda dos Duendes pausada em ${formatCountdown(remaining)}`;
        }
      }

      if (focusHeading && pauseTitleEl) {
        pauseTitleEl.focus();
      }
      return;
    }

    // 3. Pista Ativa
    if (pauseStageEl) pauseStageEl.hidden = true;
    if (!clueStageEl) return;
    clueStageEl.hidden = false;
    clueStageEl.innerHTML = '';

    const host = CONFIG.clueHosts[currentStep % CONFIG.clueHosts.length];
    const isNumericAnswer = /^\d+$/.test(clue.resposta.replace(/[\s.-]/g, ''));

    const card = document.createElement('article');
    card.className = 'clue-card';

    // Cabeçalho da pista
    const top = document.createElement('div');
    top.className = 'clue-top';

    const avatar = document.createElement('img');
    avatar.className = 'clue-avatar';
    avatar.src = host.avatar;
    avatar.alt = host.avatarAlt;
    avatar.width = 68;
    avatar.height = 68;

    const headingWrap = document.createElement('div');
    const kicker = document.createElement('p');
    kicker.className = 'clue-kicker';
    kicker.textContent = `${host.icon} ${host.roleText}`;

    const title = document.createElement('h2');
    title.className = 'clue-title';
    title.tabIndex = -1;
    title.textContent = `Pista ${currentStep + 1} de ${total}`;

    headingWrap.append(kicker, title);
    top.append(avatar, headingWrap);

    // Texto da pista
    const riddleBox = document.createElement('blockquote');
    riddleBox.className = 'clue-riddle';
    riddleBox.textContent = clue.pergunta;

    card.append(top, riddleBox);

    // Slot da Ajuda dos Duendes (bloqueado até completar 5 minutos ativos)
    activeHintSlotEl = null;
    activeHintCountdownEl = null;
    activeHintBarFillEl = null;
    activeHintText = clue.dica;
    activeHintUnlockedRendered = false;

    if (clue.dica) {
      const hintSlot = document.createElement('div');
      hintSlot.className = 'elf-hint-slot';
      activeHintSlotEl = hintSlot;
      card.appendChild(hintSlot);

      if (getRemainingHintMs() <= 0) {
        renderUnlockedHintIntoSlot();
      } else {
        renderLockedHintIntoSlot();
      }
    }

    // Formulário de resposta obrigatória
    const form = document.createElement('form');
    form.className = 'clue-form';
    form.noValidate = true;

    const inputId = `codigo-pista-${currentStep + 1}`;
    const feedbackId = `feedback-pista-${currentStep + 1}`;
    const helpId = `ajuda-pista-${currentStep + 1}`;

    const label = document.createElement('label');
    label.htmlFor = inputId;
    label.textContent = 'Digite o código ou a palavra-chave encontrada:';

    const helpText = document.createElement('p');
    helpText.id = helpId;
    helpText.className = 'clue-input-help';
    helpText.textContent = isNumericAnswer
      ? 'Encontre o papel escondido e digite o código numérico aqui.'
      : 'Encontre o papel escondido e digite a palavra-chave aqui.';

    const inputRow = document.createElement('div');
    inputRow.className = 'clue-input-row';

    const input = document.createElement('input');
    input.type = 'text';
    input.id = inputId;
    input.name = 'resposta';
    input.className = 'clue-input';
    input.required = true;
    input.autocomplete = 'off';
    input.autocorrect = 'off';
    input.autocapitalize = 'none';
    input.spellcheck = false;
    input.inputMode = isNumericAnswer ? 'numeric' : 'text';
    input.enterKeyHint = currentStep === total - 1 ? 'done' : 'go';
    input.placeholder = isNumericAnswer ? 'Ex.: 1234' : 'Digite a palavra-chave...';
    input.setAttribute('aria-describedby', `${helpId} ${feedbackId}`);

    const submitBtn = document.createElement('button');
    submitBtn.type = 'submit';
    submitBtn.className = 'btn-primary';
    submitBtn.textContent =
      currentStep === total - 1 ? '🎁 Desbloquear Final!' : '🔓 Próxima Pista';

    inputRow.append(input, submitBtn);

    const feedback = document.createElement('p');
    feedback.id = feedbackId;
    feedback.className = 'clue-feedback';
    feedback.setAttribute('aria-live', 'polite');

    input.addEventListener('input', () => {
      if (input.getAttribute('aria-invalid') === 'true') {
        input.removeAttribute('aria-invalid');
        feedback.textContent = '';
        feedback.className = 'clue-feedback';
      }
    });

    form.append(label, helpText, inputRow, feedback);

    form.addEventListener('submit', (event) => {
      event.preventDefault();

      const userAttempt = normalizeAnswer(input.value, isNumericAnswer);
      const expected = normalizeAnswer(clue.resposta, isNumericAnswer);

      if (!userAttempt) {
        input.setAttribute('aria-invalid', 'true');
        feedback.className = 'clue-feedback clue-feedback--error';
        feedback.textContent = '⚠️ Digite o código ou a palavra-chave que você encontrou no papel!';
        input.focus();
        return;
      }

      if (userAttempt === expected) {
        isTransitioningClue = true;
        freezeTimer();
        input.removeAttribute('aria-invalid');
        input.disabled = true;
        submitBtn.disabled = true;

        const isLast = currentStep === total - 1;
        feedback.className = 'clue-feedback clue-feedback--success';
        feedback.textContent = isLast
          ? '🎉 INCRÍVEL, ANA CLARA! Você acertou a última resposta!'
          : '🌟 Muito bem, Ana Clara! Resposta certa! Abrindo a próxima pista...';

        if (isLast) {
          playVictoryFanfare();
        } else {
          playChime([587.33, 783.99, 1046.5]);
        }

        window.setTimeout(() => {
          isTransitioningClue = false;
          currentStep = Math.min(currentStep + 1, total);
          clueElapsedMs = 0;
          isPaused = false;
          prankRevealed = false;
          runningSince = null;
          saveGameState();
          updateStartButtonsLabel();
          if (isInGameView) {
            renderGame(true);
            window.scrollTo({ top: 0, behavior: prefersReducedMotion ? 'auto' : 'smooth' });
          }
        }, 1050);
      } else {
        input.setAttribute('aria-invalid', 'true');
        feedback.className = 'clue-feedback clue-feedback--error';
        feedback.textContent =
          getRemainingHintMs() <= 0 && clue.dica
            ? '💚 Ops! Ainda não é essa resposta — confira o papel escondido ou abra a ajuda dos Duendes acima!'
            : '💚 Ops! Ainda não é essa resposta — confira o papel escondido e tente de novo!';
        playChime([330, 293.66]);
        input.focus();
        input.select();
      }
    });

    card.appendChild(form);
    clueStageEl.appendChild(card);

    // Inicia o cronômetro apenas agora que a pista está ativa e não pausada
    startTimerIfEligible();

    if (focusHeading) {
      title.focus();
    }
  };

  /* ------------------------------------------------------------------------
     Eventos de Navegação, Pausa e Ciclo de Vida da Página
     ------------------------------------------------------------------------ */
  document.querySelectorAll('[data-start-game]').forEach((btn) => {
    btn.addEventListener('click', showGameView);
  });

  if (brandHomeBtn) brandHomeBtn.addEventListener('click', showHomeView);
  if (backHomeBtn) backHomeBtn.addEventListener('click', showHomeView);
  if (victoryHomeBtn) victoryHomeBtn.addEventListener('click', showHomeView);

  if (pauseGameBtn) {
    pauseGameBtn.addEventListener('click', () => {
      if (isPaused) {
        resumeGame();
      } else {
        pauseGame();
      }
    });
  }

  if (resumeGameBtn) {
    resumeGameBtn.addEventListener('click', resumeGame);
  }

  if (cryBtn) {
    cryBtn.addEventListener('click', () => {
      prankRevealed = true;
      playVictoryFanfare();
      celebrationParticles = [];
      spawnCelebrationBurst(75, 'love');
      renderGame(true);
      window.scrollTo({ top: 0, behavior: prefersReducedMotion ? 'auto' : 'smooth' });
    });
  }

  if (restartVictoryBtn) {
    restartVictoryBtn.addEventListener('click', () => {
      freezeTimer();
      stopCelebrationLoop();
      celebrationParticles = [];
      currentStep = 0;
      clueElapsedMs = 0;
      isPaused = false;
      prankRevealed = false;
      runningSince = null;
      saveGameState();
      updateStartButtonsLabel();
      playChime([523.25, 659.25, 783.99]);
      renderGame(true);
      window.scrollTo({ top: 0, behavior: prefersReducedMotion ? 'auto' : 'smooth' });
    });
  }

  // Salva o tempo exato acumulado se o navegador fechar ou suspender a página
  window.addEventListener('pagehide', () => {
    saveGameState();
  });

  const preloadQuestionsIfUnlocked = () => {
    if (!siteUnlocked || questionsLoaded) return;
    window
      .fetch(CONFIG.questionsUrl, { cache: 'no-store' })
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        const sanitized = sanitizeQuestions(data);
        if (sanitized.length > 0) {
          hydrateQuestions(sanitized);
        }
      })
      .catch(() => {
        updateStartButtonsLabel();
      });
  };

  const unlockMainSite = () => {
    if (siteUnlocked) return;
    siteUnlocked = true;

    if (gateIntervalId !== null) {
      window.clearInterval(gateIntervalId);
      gateIntervalId = null;
    }
    stopGateSparkleLoop();

    document.body.classList.remove('site-locked');
    if (countdownGateEl) countdownGateEl.hidden = true;
    if (siteHeaderEl) siteHeaderEl.hidden = false;
    if (mainContentEl) mainContentEl.hidden = false;
    if (siteFooterEl) siteFooterEl.hidden = false;

    updateStartButtonsLabel();
    preloadQuestionsIfUnlocked();
  };

  const updateGateCountdown = () => {
    if (siteUnlocked) return;

    const remainingMs = Math.max(0, UNLOCK_TIMESTAMP_MS - getTrustedNowMs());

    if (remainingMs <= 0) {
      if (cdDaysEl) cdDaysEl.textContent = '00';
      if (cdHoursEl) cdHoursEl.textContent = '00';
      if (cdMinutesEl) cdMinutesEl.textContent = '00';
      if (cdSecondsEl) cdSecondsEl.textContent = '00';
      if (gateSubtitleEl) {
        gateSubtitleEl.textContent =
          '🎉 Chegou a hora! Feliz Natal, Ana Clara! Abrindo o seu Enigma de Natal...';
      }

      if (gateIntervalId !== null) {
        window.clearInterval(gateIntervalId);
        gateIntervalId = null;
      }

      window.setTimeout(unlockMainSite, 900);
      return;
    }

    const totalSeconds = Math.ceil(remainingMs / 1000);
    const days = Math.floor(totalSeconds / 86400);
    const hours = Math.floor((totalSeconds % 86400) / 3600);
    const minutes = Math.floor((totalSeconds % 3600) / 60);
    const seconds = totalSeconds % 60;

    if (cdDaysEl) cdDaysEl.textContent = String(days).padStart(2, '0');
    if (cdHoursEl) cdHoursEl.textContent = String(hours).padStart(2, '0');
    if (cdMinutesEl) cdMinutesEl.textContent = String(minutes).padStart(2, '0');
    if (cdSecondsEl) cdSecondsEl.textContent = String(seconds).padStart(2, '0');
  };

  const startGateLoop = () => {
    if (siteUnlocked) return;
    updateGateCountdown();
    startGateSparkleLoop();
    if (gateIntervalId === null) {
      gateIntervalId = window.setInterval(updateGateCountdown, 250);
    }
  };

  const syncServerClockAndInitGate = async () => {
    if (gateReleaseDateEl && CONFIG.unlockDisplayText) {
      gateReleaseDateEl.textContent = CONFIG.unlockDisplayText;
    }

    if (Number.isNaN(UNLOCK_TIMESTAMP_MS)) {
      unlockMainSite();
      return;
    }

    // Se o relógio local ainda está antes do horário, já exibe a contagem regressiva de imediato
    if (Date.now() < UNLOCK_TIMESTAMP_MS) {
      startGateLoop();
    }

    // Sincroniza com o relógio HTTP do servidor Nginx (evita burlar adiantando o relógio do celular)
    try {
      const response = await window.fetch(window.location.href, {
        method: 'HEAD',
        cache: 'no-store'
      });
      const dateHeader = response.headers.get('Date');
      if (dateHeader) {
        const serverMs = Date.parse(dateHeader);
        if (!Number.isNaN(serverMs)) {
          serverClockOffsetMs = serverMs - Date.now();
        }
      }
    } catch {
      // Em modo offline/file:// usa o relógio local do dispositivo
    }

    if (getTrustedNowMs() >= UNLOCK_TIMESTAMP_MS) {
      unlockMainSite();
    } else {
      startGateLoop();
    }
  };

  syncServerClockAndInitGate();
})();

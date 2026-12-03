/**
 * ============================================================================
 * MÓDULO DE AUDIO (audio.js)
 * Gestiona la música de fondo en MP3, su sincronización con los estados del
 * juego y el sintetizador procedural de efectos de sonido (Web Audio API).
 * ============================================================================
 */

// Música de fondo principal
const bgMusic = new Audio('assets/slingshot_winter.mp3');
bgMusic.loop = true;
bgMusic.volume = 0.32;

/**
 * Sincroniza la reproducción y el volumen de la música de fondo según
 * si la partida está activa, en pausa, terminada o silenciada.
 */
function syncBgMusicState() {
  if (!gameStarted || isGameOver || isMuted) {
    bgMusic.pause();
    return;
  }
  bgMusic.volume = isPaused ? 0.08 : 0.32;
  if (bgMusic.paused) {
    bgMusic.play().catch(() => {});
  }
}

// ==========================================
// MOTOR DE AUDIO Y MÚSICA CHIPTUNE DINÁMICA
// ==========================================
let audioCtx = null;
let isMuted = false;
let musicTimer = 0;
let musicStep = 0;

const BASS_SEQ   = [110.0, 0, 110.0, 110.0, 130.81, 0, 130.81, 130.81, 146.83, 0, 146.83, 146.83, 164.81, 146.83, 130.81, 98.0];
const MELODY_SEQ = [440.0, 523.25, 659.25, 523.25, 493.88, 587.33, 659.25, 493.88, 523.25, 659.25, 783.99, 659.25, 587.33, 523.25, 493.88, 392.0];
const PENTATONIC_ORBS = [523.25, 587.33, 659.25, 783.99, 880.0];

/**
 * Inicializa o reanuda el contexto de Web Audio tras la primera interacción del usuario.
 */
function initAudio() {
  if (!audioCtx) {
    audioCtx = new (window.AudioContext || window.webkitAudioContext)();
  }
  if (audioCtx.state === 'suspended') {
    audioCtx.resume();
  }
}

/**
 * Genera un tono sintetizado con envolvente de ganancia y deslizamiento opcional de frecuencia.
 */
function playTone(freq, type, duration, vol = 0.12, slideTo = null) {
  if (isMuted || !audioCtx || freq <= 0) return;
  const osc = audioCtx.createOscillator();
  const gain = audioCtx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, audioCtx.currentTime);
  if (slideTo) {
    osc.frequency.exponentialRampToValueAtTime(slideTo, audioCtx.currentTime + duration);
  }
  gain.gain.setValueAtTime(vol, audioCtx.currentTime);
  gain.gain.exponentialRampToValueAtTime(0.001, audioCtx.currentTime + duration);

  osc.connect(gain);
  gain.connect(audioCtx.destination);
  osc.start();
  osc.stop(audioCtx.currentTime + duration);
}

// Disparadores de efectos de sonido (SFX)
const SFX = {
  orb: (comboLevel = 1) => {
    const note = PENTATONIC_ORBS[Math.min(comboLevel - 1, PENTATONIC_ORBS.length - 1)];
    playTone(note, 'sine', 0.09, 0.09, note * 1.25);
  },
  chargeReady: (charges) => {
    const base = charges >= MAX_CHARGES ? 880 : 660;
    playTone(base, 'triangle', 0.14, 0.12, base * 1.35);
  },
  chestSpawn:() => { playTone(587.33, 'sine', 0.12, 0.12); setTimeout(() => playTone(880, 'sine', 0.2, 0.12), 90); },
  dash:      () => playTone(260, 'triangle', 0.16, 0.14, 680),
  superDash: () => { playTone(320, 'sawtooth', 0.22, 0.14, 960); setTimeout(() => playTone(640, 'triangle', 0.25, 0.14, 1280), 90); },
  enemyKill: () => { playTone(320, 'square', 0.08, 0.12, 640); setTimeout(() => playTone(880, 'square', 0.14, 0.12), 70); },
  key:       () => { playTone(523, 'triangle', 0.1, 0.14); setTimeout(() => playTone(784, 'triangle', 0.18, 0.14), 80); },
  chest:     () => { playTone(440, 'square', 0.09, 0.1); setTimeout(() => playTone(659, 'square', 0.09, 0.1), 80); setTimeout(() => playTone(880, 'square', 0.2, 0.12), 160); },
  powerup:   () => playTone(350, 'sine', 0.25, 0.14, 920),
  bump:      () => playTone(140, 'sawtooth', 0.09, 0.09, 80),
  hurt:      () => playTone(220, 'sawtooth', 0.28, 0.16, 65),
  nextRoom:  () => { playTone(440, 'triangle', 0.1, 0.12); setTimeout(() => playTone(660, 'triangle', 0.16, 0.12), 90); },
  victory:   () => { [523, 659, 784, 1046].forEach((f, i) => setTimeout(() => playTone(f, 'triangle', 0.22, 0.15), i * 110)); },
  defeat:    () => { [330, 277, 220, 165].forEach((f, i) => setTimeout(() => playTone(f, 'sawtooth', 0.24, 0.14), i * 130)); }
};

/**
 * Actualiza el secuenciador chiptune dinámico; acelera el tempo cuando queda poco O2.
 */
function updateBackgroundMusic(dt) {
  if (!gameStarted || isGameOver || isPaused || isMuted || !audioCtx) return;
  const stepDuration = (!isTutorial && timeLeft <= 10.0) ? 0.14 : 0.20;
  musicTimer += dt;
  if (musicTimer >= stepDuration) {
    musicTimer -= stepDuration;
    const idx = musicStep % 16;
    const bassFreq = BASS_SEQ[idx];
    const melFreq = MELODY_SEQ[idx];

    if (bassFreq > 0) {
      playTone(bassFreq, 'triangle', stepDuration * 0.9, 0.042, bassFreq * 0.98);
    }
    if (melFreq > 0) {
      playTone(melFreq, 'sine', stepDuration * 0.75, 0.025);
    }
    musicStep++;
  }
}
/**
 * ============================================================================
 * MÓDULO DE CONTROL DEL JUGADOR E INTERFAZ (input.js)
 * Gestiona las entradas por teclado (WASD/Flechas/Espacio/Atajos), los gestos
 * táctiles en dispositivos móviles (swipe y doble toque) y los botones de UI.
 * ============================================================================
 */

/**
 * Alterna el modo de pantalla completa del navegador.
 */
function toggleFullscreen() {
  if (!document.fullscreenElement) {
    document.documentElement.requestFullscreen().catch(() => {});
  } else {
    document.exitFullscreen().catch(() => {});
  }
}

/**
 * Alterna el estado de pausa durante una partida activa.
 */
function togglePause() {
  if (!gameStarted || isGameOver) return;
  isPaused = !isPaused;
  syncBgMusicState();
  document.getElementById('pause-screen').classList.toggle('hidden', !isPaused);
  if (!isPaused) {
    lastTime = performance.now();
  }
}

/**
 * Registra la siguiente dirección deseada por el jugador para giro anticipado.
 */
function setDirection(newDir) {
  if (!gameStarted || isGameOver || isPaused) return;
  player.nextDir = newDir;
  if (!player.moving) {
    player.dir = newDir;
    player.moving = true;
  }
}

// Controles de teclado
window.addEventListener('keydown', e => {
  if (e.key === 'Escape' || e.key === 'p' || e.key === 'P') {
    togglePause();
    return;
  }
  if (isPaused) return;

  if (e.key === 'm' || e.key === 'M') {
    document.getElementById('mute-btn').click();
    return;
  }
  if (e.key === 'f' || e.key === 'F') {
    toggleFullscreen();
    return;
  }
  if (!gameStarted && (e.key === 'Enter' || e.key === ' ')) {
    startGame();
    return;
  }
  if (isGameOver && (e.key === 'r' || e.key === 'R')) {
    restartGame();
    return;
  }
  if (e.key === ' ') {
    e.preventDefault();
    triggerDash();
    return;
  }

  if (e.key === 'ArrowUp' || e.key === 'w' || e.key === 'W') setDirection({ x: 0, y: -1 });
  else if (e.key === 'ArrowDown' || e.key === 's' || e.key === 'S') setDirection({ x: 0, y: 1 });
  else if (e.key === 'ArrowLeft' || e.key === 'a' || e.key === 'A') setDirection({ x: -1, y: 0 });
  else if (e.key === 'ArrowRight' || e.key === 'd' || e.key === 'D') setDirection({ x: 1, y: 0 });
});

// Controles táctiles instantáneos para móvil (detección continua en touchmove + doble toque para Dash)
let touchStartX = 0;
let touchStartY = 0;
let lastTapTime = 0;
let swipeTriggeredThisTouch = false;

window.addEventListener('touchstart', e => {
  if (isPaused || e.touches.length === 0) return;
  touchStartX = e.touches[0].clientX;
  touchStartY = e.touches[0].clientY;
  swipeTriggeredThisTouch = false;

  const now = performance.now();
  if (now - lastTapTime < 260) {
    triggerDash();
    lastTapTime = 0;
  } else {
    lastTapTime = now;
  }
}, { passive: true });

window.addEventListener('touchmove', e => {
  if (isPaused || !gameStarted || isGameOver || e.touches.length === 0) return;
  const curX = e.touches[0].clientX;
  const curY = e.touches[0].clientY;
  const dx = curX - touchStartX;
  const dy = curY - touchStartY;
  const dist = Math.max(Math.abs(dx), Math.abs(dy));

  // Umbral corto (14px): cambia de dirección al instante sin esperar a levantar el dedo
  if (dist > 14) {
    if (Math.abs(dx) > Math.abs(dy)) {
      setDirection(dx > 0 ? { x: 1, y: 0 } : { x: -1, y: 0 });
    } else {
      setDirection(dy > 0 ? { x: 0, y: 1 } : { x: 0, y: -1 });
    }
    // Reancla el origen para poder encadenar otro giro sin levantar el pulgar
    touchStartX = curX;
    touchStartY = curY;
    swipeTriggeredThisTouch = true;
    lastTapTime = 0; // Evita que un deslizamiento se confunda con doble toque
  }
}, { passive: true });

// Eventos de botones del HUD y pantallas superpuestas
document.getElementById('mute-btn').addEventListener('click', () => {
  isMuted = !isMuted;
  document.getElementById('mute-btn').textContent = isMuted ? '🔇' : '🔊';
  syncBgMusicState();
});

document.getElementById('fullscreen-btn').addEventListener('click', toggleFullscreen);

document.getElementById('customize-btn').addEventListener('click', () => {
  renderCustomizeMenu();
  document.getElementById('start-screen').classList.add('hidden');
  document.getElementById('customize-screen').classList.remove('hidden');
});

document.getElementById('back-from-custom-btn').addEventListener('click', () => {
  document.getElementById('customize-screen').classList.add('hidden');
  document.getElementById('start-screen').classList.remove('hidden');
});

document.getElementById('start-btn').addEventListener('click', startGame);
document.getElementById('tutorial-btn').addEventListener('click', startTutorial);
document.getElementById('restart-btn').addEventListener('click', restartGame);

document.getElementById('pause-btn').addEventListener('click', togglePause);
document.getElementById('resume-btn').addEventListener('click', togglePause);

document.getElementById('pause-restart-btn').addEventListener('click', () => {
  isPaused = false;
  document.getElementById('pause-screen').classList.add('hidden');
  isTutorial ? startTutorial() : restartGame();
});

document.getElementById('menu-btn').addEventListener('click', () => {
  isPaused = false;
  isTutorial = false;
  gameStarted = false;
  isGameOver = false;
  const banner = document.getElementById('powerup-banner');
  banner.classList.add('hidden');
  banner.classList.remove('tutorial-tip');
  document.getElementById('pause-screen').classList.add('hidden');
  document.getElementById('gameover-screen').classList.add('hidden');
  document.getElementById('danger-vignette').classList.remove('low-time');
  document.getElementById('start-screen').classList.remove('hidden');
  loadRoom('small');
  updateHUD();
  syncBgMusicState();
});

document.getElementById('continue-btn').addEventListener('click', () => {
  endlessMode = true;
  isGameOver = false;
  timeLeft += 15.0;
  document.getElementById('gameover-screen').classList.add('hidden');
  updateHUD();
  loadRoom(pickNextRoomType());
  syncBgMusicState();
});

document.getElementById('tutorial-menu-btn')?.addEventListener('click', () => {
  document.getElementById('tutorial-menu-btn').classList.add('hidden');
  document.getElementById('restart-btn').classList.remove('hidden');
  document.getElementById('menu-btn').click();
});
/**
 * ============================================================================
 * MOTOR PRINCIPAL Y FÍSICAS DE JUEGO (game.js)
 * Gestiona el lienzo HTML5 Canvas, la carga de sprites, el estado de la
 * partida, el movimiento en cuadrícula, colisiones, enemigos y el bucle 60 FPS.
 * ============================================================================
 */

const canvas = document.getElementById('gameCanvas');
const ctx = canvas.getContext('2d');

// ==========================================
// 1. CARGA DE SPRITES Y RECURSOS GRÁFICOS
// ==========================================
const pillImg = new Image();
pillImg.src = 'assets/Pastilla.png';
let pillLoaded = false;
pillImg.onload = () => { pillLoaded = true; };

const mariaImg = new Image();
mariaImg.src = 'assets/Maria.png';
let mariaLoaded = false;
mariaImg.onload = () => { mariaLoaded = true; };

const cigarImg = new Image();
cigarImg.src = 'assets/Cigarro.png';
let cigarLoaded = false;
cigarImg.onload = () => { cigarLoaded = true; };

const mushroomImg = new Image();
mushroomImg.src = 'assets/Seta.png';
let mushroomLoaded = false;
mushroomImg.onload = () => { mushroomLoaded = true; };

const tilesetImg = new Image();
tilesetImg.src = 'assets/CosmicLilac_Tiles.png';
let tilesetLoaded = false;
tilesetImg.onload = () => { tilesetLoaded = true; };

const playerImg = new Image();
playerImg.src = 'assets/PlayerCharacter.png';
let playerLoaded = false;
playerImg.onload = () => { playerLoaded = true; };

const enemiesImg = new Image();
enemiesImg.src = 'assets/Enemies.png';
let enemiesLoaded = false;
enemiesImg.onload = () => { enemiesLoaded = true; };

// ==========================================
// 2. ESCALADO DINÁMICO A PANTALLA COMPLETA
// ==========================================
const BASE_LOGICAL_HEIGHT = 600;

/**
 * Ajusta la resolución lógica del canvas para que tanto el alto base
 * como el ancho completo de la sala actual quepan siempre en pantalla.
 */
function resizeCanvas() {
  const aspect = window.innerWidth / window.innerHeight;
  const roomCols = (typeof currentGrid !== 'undefined' && currentGrid.length > 0)
    ? currentGrid[0].length
    : 13;

  // Ancho mínimo necesario para que la sala entera + margen quepan en móvil vertical
  const minRoomWidth = (roomCols + 0.5) * TILE_SIZE;
  const requiredHeightForWidth = Math.ceil(minRoomWidth / aspect);

  canvas.height = Math.max(BASE_LOGICAL_HEIGHT, requiredHeightForWidth);
  canvas.width = Math.ceil(canvas.height * aspect);
}

window.addEventListener('resize', resizeCanvas);
resizeCanvas();

// ==========================================
// 3. COORDENADAS DEL TILESET Y DIBUJO DE TILES
// ==========================================
const SPRITE_SIZE = 16;
const TILE_SIZE = 48;

const SPRITES = {
  wallTopLeft:      { col: 0, row: 0 },
  wallTop:          { col: 1, row: 0 },
  wallTopRight:     { col: 3, row: 0 },
  wallLeft:         { col: 0, row: 1 },
  wallRight:        { col: 3, row: 1 },
  wallBottomLeft:   { col: 0, row: 3 },
  wallBottom:       { col: 1, row: 3 },
  wallBottomRight:  { col: 3, row: 3 },

  frontWall1:       { col: 1, row: 1 },
  frontWall2:       { col: 4, row: 2 },
  frontWall3:       { col: 5, row: 2 },
  frontWall4:       { col: 6, row: 0 },

  exitCornerLeft:   { col: 1, row: 1 },
  exitCornerRight:  { col: 1, row: 1 },

  entryCornerLeft:  { col: 5, row: 3 },
  entryCornerRight: { col: 4, row: 3 },

  innerGrate:       { col: 4, row: 0 },

  floorClean1:      { col: 2, row: 2 },
  floorClean2:      { col: 6, row: 3 },
  floorClean3:      { col: 7, row: 3 },

  floorShadowTop:   { col: 7, row: 1 },
  floorShadowLeft:  { col: 9, row: 2 },
  floorShadowTL:    { col: 9, row: 1 },

  doorOpen:         { col: 0, row: 4 },
  doorClosed:       { col: 0, row: 5 },

  spaceStar1:       { col: 0, row: 6 },
  spaceStar2:       { col: 9, row: 5 },
  spaceStar3:       { col: 1, row: 5 },

  chest:            { col: 12, row: 4 },
  spikes:           { col: 8, row: 6 }
};

/**
 * Dibuja un recorte del tileset activo en las coordenadas indicadas.
 */
function drawSprite(spriteKey, dx, dy, size = TILE_SIZE) {
  if (!tilesetLoaded) return;
  const s = SPRITES[spriteKey];
  ctx.drawImage(
    tilesetImg,
    s.col * SPRITE_SIZE, s.row * SPRITE_SIZE, SPRITE_SIZE, SPRITE_SIZE,
    dx, dy, size, size
  );
}

// Aplica los ajustes visuales guardados en ui.js al arrancar
applyTileset(saveData.selectedTileset);
applyCharacter(saveData.selectedCharacter);

// ==========================================
// 4. ESTADO DEL JUEGO, CARGAS Y ENTIDADES
// ==========================================
const TARGET_ROOMS = 10;
const MAX_CHARGES = 5;
const ORBS_PER_CHARGE = 6;
const MAX_CHARGE_UNITS = ORBS_PER_CHARGE * MAX_CHARGES;

const TUTORIAL_TEXTS = [
  '1/4 MOVIMIENTO: WASD/Flechas. Pilla el PASE de la escotilla y sal.',
  '2/4 RACHA Y CARGA: Ve pillando pastillas seguidas para subir la racha y cargar el DASH.',
  '3/4 DASH: ESPACIO (o doble toque) para reventar invasores y esquivar pinchos.',
  '4/4 SOBREDOSIS Y ALMACÉN: Llena 5/5 cargas, desata SOBREDOSIS y saquea el almacén.'
];

let endlessMode = false;
let gameStarted = false;
let isGameOver = false;
let isPaused = false;
let isTutorial = false;

let currentRoomType = 'small';
let currentGrid = [];
let boostMap = {};
let enemies = [];
let traps = [];
let chest = null;

let particles = [];
let floatingTexts = [];
let playerTrail = [];
let itemPopAnim = null;
let shakeTimer = 0;
let shakeIntensity = 0;
let roomFlashTimer = 0;

let hasKey = false;
let doorOpen = false;
let pointsLeft = 0;
let roomCount = 1;
let lives = 3;
let score = 0;
let chargeUnits = ORBS_PER_CHARGE;
let combo = 1;
let comboTimer = 0;
let timeLeft = 35.0;
let lastTime = 0;
let globalTimer = 0;

const player = {
  col: 0,
  row: 0,
  x: 0,
  y: 0,
  size: 28,
  baseSpeed: 256,
  dashSpeed: 500,
  superDashSpeed: 580,
  dir: { x: 0, y: -1 },
  nextDir: { x: 0, y: -1 },
  moving: true,
  dashTimer: 0,
  isSuperDash: false,
  overdriveTimer: 0,
  invulnTimer: 0,
  shieldTimer: 0,
  magnetTimer: 0
};

function getDashCharges() {
  return Math.floor(chargeUnits / ORBS_PER_CHARGE);
}

function pickNextRoomType() {
  const weightedPool = [
    ...Array(5).fill('small'),
    ...Array(5).fill('corridor'),
    ...Array(5).fill('narrow'),
    ...Array(14).fill('special')
  ];
  return weightedPool[Math.floor(Math.random() * weightedPool.length)];
}

function triggerShake(duration = 0.15, intensity = 6) {
  shakeTimer = duration;
  shakeIntensity = intensity;
}

function spawnParticles(x, y, color, count = 6, speed = 130) {
  for (let i = 0; i < count; i++) {
    const angle = (Math.PI * 2 * i) / count + (Math.random() - 0.5) * 0.6;
    const vel = speed * (0.5 + Math.random() * 0.7);
    particles.push({
      x,
      y,
      vx: Math.cos(angle) * vel,
      vy: Math.sin(angle) * vel,
      life: 0.35 + Math.random() * 0.2,
      maxLife: 0.55,
      size: 3 + Math.random() * 3,
      color
    });
  }
}

function spawnFloatingText(x, y, text, color = '#fff3d6') {
  floatingTexts.push({
    x,
    y,
    text,
    color,
    life: 0.85,
    maxLife: 0.85
  });
}

function spawnItemObtainedAnim(kind) {
  itemPopAnim = {
    kind,
    timer: 0,
    duration: 0.75
  };
}

/**
 * Añade unidades de energía y dispara retroalimentación visual/sonora al completar una carga.
 */
function addChargeUnits(amount) {
  const prevCharges = getDashCharges();
  chargeUnits = Math.min(MAX_CHARGE_UNITS, chargeUnits + amount);
  const newCharges = getDashCharges();

  if (newCharges > prevCharges) {
    SFX.chargeReady(newCharges);
    const px = player.x + player.size / 2;
    const py = player.y + player.size / 2;
    const color = newCharges >= MAX_CHARGES ? '#ffd700' : '#00f0ff';
    spawnParticles(px, py, color, 12, 145);
    spawnFloatingText(
      px,
      py - 14,
      newCharges >= MAX_CHARGES ? '¡SOBREDOSIS LISTA (5/5)!' : `¡DASH x${newCharges} LISTO!`,
      color
    );
  }
}

function onDashFinish() {
  if (player.isSuperDash) {
    player.isSuperDash = false;
    const px = player.x + player.size / 2;
    const py = player.y + player.size / 2;
    const banner = document.getElementById('powerup-banner');
    banner.classList.remove('hidden');

    if (lives < 3) {
      lives++;
      banner.textContent = '¡SÚPER DASH: +1 VIDA RESTAURADA ♥!';
      spawnFloatingText(px, py - 12, '+1 VIDA ♥', '#ff3366');
      spawnParticles(px, py, '#ff3366', 14, 150);
    } else {
      player.shieldTimer = 3.0;
      banner.textContent = '¡SÚPER DASH: ESCUDO DE ENERGÍA (3s)!';
      spawnFloatingText(px, py - 12, 'ESCUDO (3s)', '#ffd700');
      spawnParticles(px, py, '#ffd700', 14, 150);
    }
    updateHUD();
    setTimeout(() => {
      if (!isTutorial && player.shieldTimer <= 0) banner.classList.add('hidden');
    }, 2200);
  }
}

/**
 * Ejecuta el Dash ofensivo o activa el estado de Sobredosis si las 5 cargas están llenas.
 */
function triggerDash() {
  if (!gameStarted || isGameOver || isPaused || player.dashTimer > 0) return;
  const charges = getDashCharges();
  if (charges <= 0) {
    SFX.bump();
    return;
  }

  if (!player.moving) {
    player.dir = { ...player.nextDir };
    player.moving = true;
  }

  const px = player.x + player.size / 2;
  const py = player.y + player.size / 2;

  if (charges >= MAX_CHARGES) {
    saveData.overdriveCount++;
    persistSaveData();
    chargeUnits = 0;
    player.overdriveTimer = 3.5;
    SFX.superDash();
    triggerShake(0.18, 6);
    spawnParticles(px, py, '#ffd700', 18, 190);
    spawnFloatingText(px, py - 10, '¡SOBREDOSIS (3.5s)!', '#ffd700');
  } else {
    chargeUnits -= ORBS_PER_CHARGE;
    player.isSuperDash = false;
    player.dashTimer = 0.21;
    SFX.dash();
    spawnParticles(px, py, '#00f0ff', 10, 150);
  }

  updateHUD();
}

// ==========================================
// 5. GESTIÓN DE SALAS Y FLUJO DE PARTIDA
// ==========================================
function isTileBlocked(col, row) {
  if (row < 0 || row >= currentGrid.length || col < 0 || col >= currentGrid[0].length) return true;
  const tile = currentGrid[row][col];
  return tile === 1 || tile === 9 || (tile === 4 && !doorOpen);
}

function getCellCenter(col, row) {
  return {
    x: col * TILE_SIZE + (TILE_SIZE - player.size) / 2,
    y: row * TILE_SIZE + (TILE_SIZE - player.size) / 2
  };
}

/**
 * Carga una plantilla de sala desde ROOM_TEMPLATES e instancia jugador, enemigos y objetos.
 */
function loadRoom(type, fixedIndex = null) {
  const validType = ROOM_TEMPLATES[type] ? type : 'small';
  currentRoomType = validType;
  boostMap = {};

  const variants = ROOM_TEMPLATES[validType];
  const idx = fixedIndex !== null ? fixedIndex : Math.floor(Math.random() * variants.length);
  const template = variants[idx];
  currentGrid = template.map(row => [...row]);
  enemies = [];
  traps = [];
  chest = null;
  playerTrail = [];
  hasKey = false;
  doorOpen = false;
  pointsLeft = 0;
  roomFlashTimer = gameStarted ? 0.22 : 0;

  if (chargeUnits < ORBS_PER_CHARGE) {
    chargeUnits = ORBS_PER_CHARGE;
  }

  for (let r = 0; r < currentGrid.length; r++) {
    for (let c = 0; c < currentGrid[r].length; c++) {
      const tile = currentGrid[r][c];
      if (tile === 5) {
        player.col = c;
        player.row = r;
        const pos = getCellCenter(c, r);
        player.x = pos.x;
        player.y = pos.y;
        player.dir = { x: 0, y: -1 };
        player.nextDir = { x: 0, y: -1 };
        player.moving = true;
        currentGrid[r][c] = 0;
      } else if (tile === 2) {
        pointsLeft++;
      } else if (tile === 6) {
        traps.push({ col: c, row: r });
        currentGrid[r][c] = 0;
      } else if (tile === 7) {
        enemies.push({
          type: 0,
          x: c * TILE_SIZE + 8,
          y: r * TILE_SIZE + 8,
          size: 32,
          vx: 95 * (Math.random() < 0.5 ? 1 : -1),
          vy: 0
        });
        currentGrid[r][c] = 0;
      } else if (tile === 10) {
        enemies.push({
          type: 1,
          x: c * TILE_SIZE + 8,
          y: r * TILE_SIZE + 8,
          size: 32,
          vx: 0,
          vy: 105 * (Math.random() < 0.5 ? 1 : -1)
        });
        currentGrid[r][c] = 0;
      } else if (tile === 8) {
        const kinds = ['maria', 'cigarro', 'seta'];
        boostMap[`${r},${c}`] = kinds[Math.floor(Math.random() * kinds.length)];
      }
    }
  }

  const banner = document.getElementById('powerup-banner');
  if (validType === 'tutorial') {
    banner.classList.remove('hidden');
    banner.classList.add('tutorial-tip');
    banner.textContent = TUTORIAL_TEXTS[idx] || '';
  } else {
    banner.classList.remove('tutorial-tip');
  }
  resizeCanvas();
}

function startGame() {
  initAudio();
  gameStarted = true;
  isTutorial = false;
  isPaused = false;
  document.getElementById('start-screen').classList.add('hidden');
  restartGame();
  bgMusic.currentTime = 0;
  syncBgMusicState();
}

function startTutorial() {
  initAudio();
  bgMusic.pause();
  gameStarted = true;
  isTutorial = true;
  isPaused = false;
  isGameOver = false;
  endlessMode = false;
  roomCount = 1;
  lives = 3;
  score = 0;
  chargeUnits = ORBS_PER_CHARGE;
  combo = 1;
  comboTimer = 0;
  timeLeft = 99.0;
  particles = [];
  floatingTexts = [];
  playerTrail = [];
  itemPopAnim = null;
  player.dashTimer = 0;
  player.isSuperDash = false;
  player.invulnTimer = 0;
  player.shieldTimer = 0;
  player.magnetTimer = 0;
  player.overdriveTimer = 0;
  document.getElementById('start-screen').classList.add('hidden');
  document.getElementById('gameover-screen').classList.add('hidden');
  document.getElementById('pause-screen').classList.add('hidden');
  document.getElementById('danger-vignette').classList.remove('low-time');
  loadRoom('tutorial', 0);
  updateHUD();
}

function restartGame() {
  initAudio();
  if (isTutorial) {
    startTutorial();
    return;
  }
  roomCount = 1;
  lives = 3;
  score = 0;
  chargeUnits = ORBS_PER_CHARGE;
  combo = 1;
  comboTimer = 0;
  timeLeft = 35.0;
  endlessMode = false;
  isGameOver = false;
  isPaused = false;
  particles = [];
  floatingTexts = [];
  playerTrail = [];
  itemPopAnim = null;
  player.dashTimer = 0;
  player.isSuperDash = false;
  player.invulnTimer = 0;
  player.shieldTimer = 0;
  player.magnetTimer = 0;
  player.overdriveTimer = 0;
  const banner = document.getElementById('powerup-banner');
  banner.classList.add('hidden');
  banner.classList.remove('tutorial-tip');
  document.getElementById('gameover-screen').classList.add('hidden');
  document.getElementById('continue-btn').classList.add('hidden');
  document.getElementById('restart-btn').classList.remove('hidden');
  document.getElementById('danger-vignette').classList.remove('low-time');
  loadRoom('small');
  updateHUD();
  bgMusic.currentTime = 0;
  syncBgMusicState();
}

/**
 * Aplica el efecto especial del potenciador recogido (hoja, cigarro o seta).
 */
function triggerItemOrb(kind = 'maria') {
  SFX.powerup();
  spawnItemObtainedAnim(kind);
  const banner = document.getElementById('powerup-banner');
  banner.classList.remove('hidden');
  const px = player.x + player.size / 2;
  const py = player.y;

  addChargeUnits(ORBS_PER_CHARGE);
  if (kind === 'maria') {
    timeLeft += 4.5;
    banner.textContent = 'HOJA VERDE: +1 CARGA Y +4.5s DE CALMA';
    spawnFloatingText(px, py, '+1 CARGA  +4.5s', '#39e56b');
  } else if (kind === 'cigarro') {
    player.magnetTimer = 5.0;
    banner.textContent = 'CIGARRO CON HUMO: +1 CARGA E IMÁN DE PASTILLAS (5s)';
    spawnFloatingText(px, py, '+1 CARGA  IMÁN', '#ffae38');
  } else {
    player.shieldTimer = 5.0;
    banner.textContent = 'SETA CÓSMICA: +1 CARGA Y ESCUDO TRIPPY (5s)';
    spawnFloatingText(px, py, '+1 CARGA  ESCUDO', '#ffd700');
  }
  spawnParticles(px, py, '#00f0ff', 10, 140);

  setTimeout(() => {
    if (!isTutorial && player.shieldTimer <= 0 && player.magnetTimer <= 0) {
      banner.classList.add('hidden');
    } else if (isTutorial) {
      banner.textContent = TUTORIAL_TEXTS[roomCount - 1] || '';
    }
  }, 2200);
}

/**
 * Gestiona el daño recibido por enemigos o trampas cuando el jugador no es invulnerable.
 */
function damagePlayer() {
  if (player.invulnTimer > 0 || player.shieldTimer > 0 || player.dashTimer > 0 || player.overdriveTimer > 0) return;
  SFX.hurt();
  triggerShake(0.22, 8);
  combo = 1;
  comboTimer = 0;
  player.invulnTimer = 1.5;

  const px = player.x + player.size / 2;
  const py = player.y + player.size / 2;
  spawnParticles(px, py, '#ff2a6d', 12, 160);

  if (isTutorial) {
    spawnFloatingText(px, py - 10, '¡GOLPE BLOQUEADO (TUTORIAL)!', '#ffd700');
    updateHUD();
    return;
  }

  lives--;
  timeLeft = Math.max(0, timeLeft - 2.0);
  spawnFloatingText(px, py - 10, '-1 ♥  -2.0s', '#ff3366');
  updateHUD();

  if (lives <= 0) {
    endGame(false, 'Te has quedado sin vidas.');
  }
}

// ==========================================
// 6. BUCLE DE ACTUALIZACIÓN Y FÍSICAS (UPDATE)
// ==========================================
function update(dt) {
  if (!gameStarted || isGameOver || isPaused) return;

  globalTimer += dt;
  updateBackgroundMusic(dt);

  if (!isTutorial) {
    timeLeft = Math.max(0, timeLeft - dt);
    document.getElementById('danger-vignette').classList.toggle('low-time', timeLeft <= 10.0);

    if (timeLeft <= 0) {
      endGame(false, 'Se ha agotado el tiempo de oxígeno.');
      return;
    }
  }

  if (shakeTimer > 0) shakeTimer -= dt;
  if (roomFlashTimer > 0) roomFlashTimer -= dt;
  if (player.invulnTimer > 0) player.invulnTimer -= dt;
  if (player.shieldTimer > 0) player.shieldTimer -= dt;
  if (player.magnetTimer > 0) player.magnetTimer -= dt;

  if (player.dashTimer > 0) {
    player.dashTimer -= dt;
    if (player.dashTimer <= 0) {
      player.dashTimer = 0;
      onDashFinish();
    }
  }

  if (combo > 1) {
    comboTimer -= dt;
    if (comboTimer <= 0) combo = 1;
  }

  for (let i = particles.length - 1; i >= 0; i--) {
    const p = particles[i];
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.life -= dt;
    if (p.life <= 0) particles.splice(i, 1);
  }

  for (let i = floatingTexts.length - 1; i >= 0; i--) {
    const ft = floatingTexts[i];
    ft.y -= 36 * dt;
    ft.life -= dt;
    if (ft.life <= 0) floatingTexts.splice(i, 1);
  }

  const charges = getDashCharges();
  if (player.moving && Math.floor(globalTimer * 42) % 2 === 0) {
    playerTrail.push({
      x: player.x,
      y: player.y,
      dir: { ...player.dir },
      alpha: player.dashTimer > 0 || player.overdriveTimer > 0 ? 0.65 : (charges > 0 ? 0.42 : 0.22),
      chargeState: player.overdriveTimer > 0 || charges >= MAX_CHARGES ? 'super' : (charges > 0 || player.dashTimer > 0 ? 'ready' : 'empty')
    });
    if (playerTrail.length > 5) playerTrail.shift();
  }
  for (let i = playerTrail.length - 1; i >= 0; i--) {
    playerTrail[i].alpha -= dt * 1.7;
    if (playerTrail[i].alpha <= 0) playerTrail.splice(i, 1);
  }

  if (player.overdriveTimer > 0) {
    player.overdriveTimer -= dt;
    if (player.overdriveTimer <= 0) {
      player.overdriveTimer = 0;
      if (lives < 3) {
        lives++;
        spawnFloatingText(player.x + player.size / 2, player.y - 12, '+1 VIDA ♥', '#ff3366');
      }
    }
  }

  const currentSpeed = player.dashTimer > 0
    ? player.dashSpeed
    : (player.overdriveTimer > 0 ? 375 : player.baseSpeed);

  // Movimiento sobre cuadrícula con giro anticipado y colisión contra muros
  if (player.moving) {
    if (player.nextDir.x === -player.dir.x && player.nextDir.y === -player.dir.y) {
      player.dir = { ...player.nextDir };
    }

    const targetCol = player.col + player.dir.x;
    const targetRow = player.row + player.dir.y;

    if (isTileBlocked(targetCol, targetRow)) {
      const altCol = player.col + player.nextDir.x;
      const altRow = player.row + player.nextDir.y;

      if (!isTileBlocked(altCol, altRow)) {
        player.dir = { ...player.nextDir };
      } else {
        const snapPos = getCellCenter(player.col, player.row);
        player.x = snapPos.x;
        player.y = snapPos.y;
        player.moving = false;

        if (player.overdriveTimer > 0) {
          SFX.bump();
          return;
        }

        SFX.bump();
        triggerShake(0.12, 4);
        score = Math.max(0, score - 20);
        combo = 1;
        comboTimer = 0;

        if (player.dashTimer > 0) {
          player.dashTimer = 0;
          onDashFinish();
        }
        player.invulnTimer = 0.25;

        const px = player.x + player.size / 2;
        const py = player.y + player.size / 2;
        spawnParticles(px, py, '#ff9900', 6, 110);
        spawnFloatingText(px, py - 8, '-20', '#ff9900');
      }
    } else {
      const targetPos = getCellCenter(targetCol, targetRow);
      const dx = targetPos.x - player.x;
      const dy = targetPos.y - player.y;
      const dist = Math.hypot(dx, dy);
      const step = currentSpeed * dt;

      if (step >= dist) {
        player.col = targetCol;
        player.row = targetRow;
        player.x = targetPos.x;
        player.y = targetPos.y;

        const nextCol = player.col + player.nextDir.x;
        const nextRow = player.row + player.nextDir.y;
        if (!isTileBlocked(nextCol, nextRow)) {
          player.dir = { ...player.nextDir };
        }
      } else {
        player.x += (dx / dist) * step;
        player.y += (dy / dist) * step;
      }
    }
  }

  const centerCol = player.col;
  const centerRow = player.row;
  const pCenterX = player.x + player.size / 2;
  const pCenterY = player.y + player.size / 2;

  // Absorción automática de pastillas en área (imán o sobredosis)
  if (player.magnetTimer > 0 || player.overdriveTimer > 0) {
    let absorbedCount = 0;
    for (let r = Math.max(0, centerRow - 2); r <= Math.min(currentGrid.length - 1, centerRow + 2); r++) {
      for (let c = Math.max(0, centerCol - 2); c <= Math.min(currentGrid[0].length - 1, centerCol + 2); c++) {
        if (currentGrid[r][c] === 2) {
          currentGrid[r][c] = 0;
          const pts = 10 * combo;
          score += pts;
          pointsLeft--;
          absorbedCount++;
          spawnParticles(c * TILE_SIZE + 24, r * TILE_SIZE + 24, '#fff3d6', 4, 90);
        }
      }
    }
    if (absorbedCount > 0) {
      combo = Math.min(5, combo + 1);
      comboTimer = 1.3;
      SFX.orb(combo);
      if (player.overdriveTimer <= 0) {
        addChargeUnits(absorbedCount);
      }
    }
  }

  // Interacción con casillas del mapa
  const currentTile = currentGrid[centerRow][centerCol];
  if (currentTile === 2) {
    currentGrid[centerRow][centerCol] = 0;
    const pts = 10 * combo;
    score += pts;
    pointsLeft--;
    SFX.orb(combo);
    addChargeUnits(1);

    spawnParticles(pCenterX, pCenterY, '#fff3d6', 5, 100);
    spawnFloatingText(pCenterX, pCenterY - 10, combo > 1 ? `+${pts} (x${combo})` : `+${pts}`, '#fff3d6');

    combo = Math.min(5, combo + 1);
    comboTimer = 1.3;
  } else if (currentTile === 3) {
    currentGrid[centerRow][centerCol] = 0;
    hasKey = true;
    doorOpen = true;
    SFX.key();
    spawnParticles(pCenterX, pCenterY, '#ffd700', 10, 140);
    spawnFloatingText(pCenterX, pCenterY - 12, '¡PASE COGIDO! ESCOTILLA ABIERTA', '#ffd700');
  } else if (currentTile === 8) {
    const kind = boostMap[`${centerRow},${centerCol}`] || 'maria';
    delete boostMap[`${centerRow},${centerCol}`];
    currentGrid[centerRow][centerCol] = 0;
    triggerItemOrb(kind);
  } else if (currentTile === 4 && doorOpen) {
    if (isTutorial) {
      if (roomCount >= ROOM_TEMPLATES.tutorial.length) {
        isTutorial = false;
        const banner = document.getElementById('powerup-banner');
        banner.classList.add('hidden');
        banner.classList.remove('tutorial-tip');
        endGame(true, '¡Prueba rápida completada! Ya tienes el control.', true);
        return;
      }
      roomCount++;
      SFX.nextRoom();
      loadRoom('tutorial', roomCount - 1);
      updateHUD();
      return;
    }

    score += 50;
    if (!endlessMode && roomCount >= TARGET_ROOMS) {
      updateHUD();
      endGame(true, '¡Aguantaste 10 sectores sin quedarte sin aire ni que te maten antes!');
      return;
    }

    const roomHeight = currentGrid.length;
    const roomTimeBonus = roomHeight >= 20 ? 9.0 : (roomHeight >= 14 ? 7.0 : 4.5);
    roomCount++;
    timeLeft += roomTimeBonus;
    SFX.nextRoom();

    loadRoom(pickNextRoomType());
    spawnFloatingText(player.x + player.size / 2, player.y - 10, `+${roomTimeBonus.toFixed(1)}s`, '#00f0ff');
    updateHUD();
    return;
  }

  // Aparición y apertura del cofre/almacén al limpiar todas las pastillas
  if (pointsLeft === 0 && !chest && currentRoomType !== 'tutorial') {
    const doorCol = currentGrid[1].indexOf(4);
    chest = { col: doorCol !== -1 ? doorCol : centerCol, row: 2, collected: false };
    SFX.chestSpawn();
    spawnParticles(chest.col * TILE_SIZE + 24, chest.row * TILE_SIZE + 24, '#ffd700', 14, 140);
    spawnFloatingText(pCenterX, pCenterY - 14, '¡ALMACÉN ABIERTO!', '#ffd700');
  } else if (pointsLeft === 0 && !chest && currentRoomType === 'tutorial' && roomCount === 4) {
    const doorCol = currentGrid[1].indexOf(4);
    chest = { col: doorCol !== -1 ? doorCol : centerCol, row: 2, collected: false };
    SFX.chestSpawn();
    spawnParticles(chest.col * TILE_SIZE + 24, chest.row * TILE_SIZE + 24, '#ffd700', 14, 140);
    spawnFloatingText(pCenterX, pCenterY - 14, '¡ALMACÉN ABIERTO!', '#ffd700');
  }

  if (chest && !chest.collected && centerCol === chest.col && centerRow === chest.row) {
    chest.collected = true;
    const isLargeRoom = currentGrid.length >= 14;
    const bonusTime = isLargeRoom ? 10.0 : 7.0;
    timeLeft += bonusTime;
    SFX.chest();

    const banner = document.getElementById('powerup-banner');
    banner.classList.remove('hidden');

    if (lives < 3) {
      lives++;
      score += isLargeRoom ? 250 : 150;
      if (isLargeRoom) addChargeUnits(ORBS_PER_CHARGE);
      banner.textContent = isLargeRoom
        ? `¡COFRE GRANDE: +1 VIDA ♥, +1 DASH Y +${bonusTime}s!`
        : `¡COFRE: +1 VIDA ♥ Y +${bonusTime}s!`;
      spawnFloatingText(pCenterX, pCenterY - 12, `+1 ♥  +${bonusTime}s`, '#00ff88');
    } else {
      score += isLargeRoom ? 500 : 350;
      addChargeUnits(isLargeRoom ? ORBS_PER_CHARGE * 2 : ORBS_PER_CHARGE);
      banner.textContent = isLargeRoom
        ? `¡COFRE GRANDE: +500 PTS, +2 DASH Y +${bonusTime}s!`
        : `¡COFRE COMPLETO: +350 PTS, +1 DASH Y +${bonusTime}s!`;
      spawnFloatingText(pCenterX, pCenterY - 12, `+${isLargeRoom ? 500 : 350}  +${bonusTime}s`, '#ffd700');
    }
    spawnParticles(pCenterX, pCenterY, '#ffd700', 16, 170);
    setTimeout(() => {
      if (!isTutorial) banner.classList.add('hidden');
      else banner.textContent = TUTORIAL_TEXTS[roomCount - 1] || '';
    }, 2400);
  }

  // Patrulla de enemigos y colisiones
  for (let i = enemies.length - 1; i >= 0; i--) {
    const en = enemies[i];
    if (en.vx !== 0) {
      const nextEnX = en.x + en.vx * dt;
      const checkCol = Math.floor((en.vx > 0 ? nextEnX + en.size : nextEnX) / TILE_SIZE);
      const checkRow = Math.floor((en.y + en.size / 2) / TILE_SIZE);
      if (!isTileBlocked(checkCol, checkRow)) {
        en.x = nextEnX;
      } else {
        en.vx *= -1;
      }
    }

    if (en.vy !== 0) {
      const nextEnY = en.y + en.vy * dt;
      const checkCol = Math.floor((en.x + en.size / 2) / TILE_SIZE);
      const checkRow = Math.floor((en.vy > 0 ? nextEnY + en.size : nextEnY) / TILE_SIZE);
      if (!isTileBlocked(checkCol, checkRow)) {
        en.y = nextEnY;
      } else {
        en.vy *= -1;
      }
    }

    const hitEnemy =
      player.x < en.x + en.size &&
      player.x + player.size > en.x &&
      player.y < en.y + en.size &&
      player.y + player.size > en.y;

    if (hitEnemy) {
      if (player.dashTimer > 0 || player.shieldTimer > 0 || player.overdriveTimer > 0) {
        SFX.enemyKill();
        triggerShake(0.14, 5);
        score += 100;
        timeLeft += 1.5;
        const ex = en.x + en.size / 2;
        const ey = en.y + en.size / 2;
        spawnParticles(ex, ey, en.type === 0 ? '#ff99b8' : '#00f0ff', 14, 180);
        spawnFloatingText(ex, ey - 10, '+100  +1.5s', '#00ff88');
        enemies.splice(i, 1);
      } else {
        damagePlayer();
      }
    }
  }

  // Trampas cíclicas de pinchos
  const trapPhase = globalTimer % 3.0;
  if (trapPhase >= 2.2) {
    for (const tr of traps) {
      if (tr.col === centerCol && tr.row === centerRow) {
        damagePlayer();
      }
    }
  }

  updateHUD();

  if (itemPopAnim) {
    itemPopAnim.timer += dt;
    if (itemPopAnim.timer >= itemPopAnim.duration) {
      itemPopAnim = null;
    }
  }
}

// ==========================================
// 7. RENDERIZADO EN CANVAS (DRAW)
// ==========================================
function drawPlayerSpriteAt(px, py, dir, alpha = 1, chargeState = 'empty') {
  if (!playerLoaded) return;
  const frameW = playerImg.width / 6;
  const frameH = playerImg.height / 3;
  const walkFrame = player.moving ? Math.floor(globalTimer * 12) % 6 : 0;

  let animRow = 2;
  let flipLeft = false;
  if (dir.y > 0) animRow = 0;
  else if (dir.y < 0) animRow = 2;
  else if (dir.x > 0) animRow = 1;
  else if (dir.x < 0) {
    animRow = 1;
    flipLeft = true;
  }

  const drawSize = 44;
  const drawX = px + player.size / 2 - drawSize / 2;
  const drawY = py + player.size / 2 - drawSize / 2 - 4;

  ctx.save();
  ctx.globalAlpha = alpha;
  if (chargeState === 'super') {
    ctx.filter = 'brightness(1.5) sepia(1) saturate(4) hue-rotate(5deg)';
  } else if (chargeState === 'ready') {
    ctx.filter = 'brightness(1.45) hue-rotate(155deg)';
  }

  if (flipLeft) {
    ctx.translate(drawX + drawSize, drawY);
    ctx.scale(-1, 1);
    ctx.drawImage(playerImg, walkFrame * frameW, animRow * frameH, frameW, frameH, 0, 0, drawSize, drawSize);
  } else {
    ctx.drawImage(playerImg, walkFrame * frameW, animRow * frameH, frameW, frameH, drawX, drawY, drawSize, drawSize);
  }
  ctx.restore();
}

function draw() {
  const activeBg = (TILESET_DEFS[saveData.selectedTileset] || TILESET_DEFS.lilac).bgColor;
  ctx.fillStyle = activeBg;
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.imageSmoothingEnabled = false;

  const rows = currentGrid.length;
  const cols = currentGrid[0].length;

  const visibleCols = Math.ceil(canvas.width / TILE_SIZE) + 2;
  const padCols = Math.max(1, Math.ceil((visibleCols - cols) / 2));

  const topPad = 1.5;
  const totalW = (cols + padCols * 2) * TILE_SIZE;
  const totalH = (rows + topPad) * TILE_SIZE;
  const offsetX = padCols * TILE_SIZE;
  const offsetY = topPad * TILE_SIZE;

  let camX = -(canvas.width - totalW) / 2;
  let camY = (totalH <= canvas.height)
    ? -(canvas.height - totalH) / 2
    : (player.y + offsetY + player.size / 2) - canvas.height / 2;

  if (totalH > canvas.height) camY = Math.max(0, Math.min(camY, totalH - canvas.height));

  if (shakeTimer > 0) {
    camX += (Math.random() - 0.5) * shakeIntensity * 2;
    camY += (Math.random() - 0.5) * shakeIntensity * 2;
  }

  ctx.save();
  ctx.translate(-camX, -camY);

  // 0. Decoración espacial exterior
  for (let er = -2; er < rows + 2; er++) {
    for (let ec = -padCols; ec < cols + padCols; ec++) {
      const isOutsideRoom = (er < 0 || er >= rows || ec < 0 || ec >= cols || currentGrid[er][ec] === 9);
      if (isOutsideRoom && tilesetLoaded) {
        const hash = Math.abs((er * 17 + ec * 31) % 11);
        const dx = (ec + padCols) * TILE_SIZE;
        const dy = (er + topPad) * TILE_SIZE;
        if (hash === 0) drawSprite('spaceStar1', dx, dy);
        else if (hash === 3) drawSprite('spaceStar2', dx, dy);
        else if (hash === 7) drawSprite('spaceStar3', dx, dy);
      }
    }
  }

  ctx.translate(offsetX, offsetY);

  const entryCol = currentGrid[rows - 1].indexOf(0);
  const exitCol = currentGrid[1].indexOf(4);

  // 1. Mapa y objetos
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const tile = currentGrid[r][c];
      if (tile === 9) continue;

      const x = c * TILE_SIZE;
      const y = r * TILE_SIZE;

      const isTopRoof = (r === 0);
      const isFrontWallRow = (r === 1);
      const isBottomWall = (r === rows - 2);
      const isBottomTunnel = (r === rows - 1);
      const isLeft = (c === 0);
      const isRight = (c === cols - 1);

      if (tile === 1) {
        if (tilesetLoaded) {
          if (isBottomTunnel) drawSprite(c < entryCol ? 'wallLeft' : 'wallRight', x, y);
          else if (isTopRoof && isLeft) drawSprite('wallTopLeft', x, y);
          else if (isTopRoof && isRight) drawSprite('wallTopRight', x, y);
          else if (isTopRoof) drawSprite('wallTop', x, y);
          else if (isBottomWall && isLeft) drawSprite('wallBottomLeft', x, y);
          else if (isBottomWall && isRight) drawSprite('wallBottomRight', x, y);
          else if (isBottomWall && c === entryCol - 1) drawSprite('entryCornerLeft', x, y);
          else if (isBottomWall && c === entryCol + 1) drawSprite('entryCornerRight', x, y);
          else if (isBottomWall) drawSprite('wallBottom', x, y);
          else if (isLeft) drawSprite('wallLeft', x, y);
          else if (isRight) drawSprite('wallRight', x, y);
          else if (isFrontWallRow) {
            if (c === exitCol - 1) drawSprite('exitCornerLeft', x, y);
            else if (c === exitCol + 1) drawSprite('exitCornerRight', x, y);
            else {
              const wallHash = (c * 13 + r * 7) % 4;
              if (wallHash === 0) drawSprite('frontWall1', x, y);
              else if (wallHash === 1) drawSprite('frontWall2', x, y);
              else if (wallHash === 2) drawSprite('frontWall3', x, y);
              else drawSprite('frontWall4', x, y);
            }
          } else {
            drawSprite('innerGrate', x, y);
          }
        }
        continue;
      }

      const inTopShadow = (r === 2);
      const inLeftShadow = (c === 1 && r >= 2 && r <= rows - 3);

      if (tilesetLoaded) {
        if (inTopShadow && inLeftShadow) drawSprite('floorShadowTL', x, y);
        else if (inTopShadow) drawSprite('floorShadowTop', x, y);
        else if (inLeftShadow) drawSprite('floorShadowLeft', x, y);
        else {
          const floorHash = (r * 19 + c * 29) % 10;
          if (floorHash === 0) drawSprite('floorClean2', x, y);
          else if (floorHash === 1) drawSprite('floorClean3', x, y);
          else drawSprite('floorClean1', x, y);
        }
      }

      if (tile === 2) {
        if (pillLoaded) {
          const prevSmooth = ctx.imageSmoothingEnabled;
          ctx.imageSmoothingEnabled = false;
          ctx.drawImage(pillImg, x + 12, y + 12, 24, 24);
          ctx.imageSmoothingEnabled = prevSmooth;
        } else {
          ctx.fillStyle = '#ff66e6';
          ctx.beginPath();
          ctx.arc(x + TILE_SIZE / 2, y + TILE_SIZE / 2, 5, 0, Math.PI * 2);
          ctx.fill();
        }
      } else if (tile === 3) {
        const pulse = Math.sin(globalTimer * 6) * 2;
        ctx.fillStyle = '#18215d';
        ctx.fillRect(x + 11 - pulse / 2, y + 11 - pulse / 2, 26 + pulse, 26 + pulse);
        ctx.fillStyle = '#ffd700';
        ctx.fillRect(x + 14 - pulse / 2, y + 14 - pulse / 2, 20 + pulse, 20 + pulse);
      } else if (tile === 4) {
        if (tilesetLoaded) drawSprite(doorOpen ? 'doorOpen' : 'doorClosed', x, y);
      } else if (tile === 8) {
        const kind = boostMap[`${r},${c}`] || 'maria';
        const bob = Math.sin(globalTimer * 5 + r + c) * 2.5;
        const img =
          kind === 'maria' ? (mariaLoaded ? mariaImg : null) :
          kind === 'cigarro' ? (cigarLoaded ? cigarImg : null) :
          (mushroomLoaded ? mushroomImg : null);

        if (img) {
          const prevSmooth = ctx.imageSmoothingEnabled;
          ctx.imageSmoothingEnabled = false;
          ctx.drawImage(img, x + 8, y + 8 + bob, 32, 32);
          ctx.imageSmoothingEnabled = prevSmooth;
        } else {
          ctx.fillStyle = kind === 'maria' ? '#39e56b' : (kind === 'cigarro' ? '#ffae38' : '#d966ff');
          ctx.beginPath();
          ctx.arc(x + TILE_SIZE / 2, y + TILE_SIZE / 2 + bob, 10, 0, Math.PI * 2);
          ctx.fill();
        }
      }
    }
  }

  // 2. Trampas
  const trapPhase = globalTimer % 3.0;
  for (const tr of traps) {
    const x = tr.col * TILE_SIZE;
    const y = tr.row * TILE_SIZE;
    if (trapPhase < 1.5) {
      ctx.fillStyle = 'rgba(24, 33, 93, 0.35)';
      ctx.fillRect(x + 8, y + 8, TILE_SIZE - 16, TILE_SIZE - 16);
    } else if (trapPhase < 2.2) {
      ctx.fillStyle = 'rgba(255, 153, 0, 0.7)';
      ctx.fillRect(x + 6, y + 6, TILE_SIZE - 12, TILE_SIZE - 12);
    } else {
      ctx.fillStyle = 'rgba(255, 23, 68, 0.45)';
      ctx.fillRect(x + 4, y + 4, TILE_SIZE - 8, TILE_SIZE - 8);
      if (tilesetLoaded) drawSprite('spikes', x, y);
    }
  }

  // 3. Cofre / almacén
  if (chest && !chest.collected) {
    const cx = chest.col * TILE_SIZE;
    const cy = chest.row * TILE_SIZE;
    if (tilesetLoaded) drawSprite('chest', cx, cy);
  }

  // 4. Enemigos animados
  const enemyFrame = Math.floor(globalTimer * 9) % 5;
  for (const en of enemies) {
    if (enemiesLoaded) {
      const frameW = enemiesImg.width / 5;
      const frameH = enemiesImg.height / 2;
      const drawSize = 44;
      const drawX = en.x + en.size / 2 - drawSize / 2;
      const drawY = en.y + en.size / 2 - drawSize / 2;

      ctx.save();
      const flip = (en.type === 1 && en.vx > 0) || (en.type === 0 && en.vx < 0);
      if (flip) {
        ctx.translate(drawX + drawSize, drawY);
        ctx.scale(-1, 1);
        ctx.drawImage(enemiesImg, enemyFrame * frameW, en.type * frameH, frameW, frameH, 0, 0, drawSize, drawSize);
      } else {
        ctx.drawImage(enemiesImg, enemyFrame * frameW, en.type * frameH, frameW, frameH, drawX, drawY, drawSize, drawSize);
      }
      ctx.restore();
    }
  }

  // 5. Estela de movimiento
  for (const tr of playerTrail) {
    drawPlayerSpriteAt(tr.x, tr.y, tr.dir, tr.alpha, tr.chargeState);
  }

  // 6. Aro indicador bajo los pies del jugador
  const charges = getDashCharges();
  const footX = player.x + player.size / 2;
  const footY = player.y + player.size - 1;
  if (charges > 0 || player.dashTimer > 0 || player.overdriveTimer > 0) {
    const pulseR = 13 + Math.sin(globalTimer * 9) * 2.5;
    ctx.save();
    ctx.strokeStyle = charges >= MAX_CHARGES || player.overdriveTimer > 0 ? '#ffd700' : '#00f0ff';
    ctx.lineWidth = charges >= MAX_CHARGES || player.overdriveTimer > 0 ? 3 : 2;
    ctx.beginPath();
    ctx.ellipse(footX, footY, pulseR, pulseR * 0.45, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }

  // 7. Jugador animado
  const blink = player.invulnTimer > 0 && Math.floor(player.invulnTimer * 15) % 2 === 0;
  if (!blink) {
    if (player.shieldTimer > 0 || player.dashTimer > 0 || player.overdriveTimer > 0) {
      ctx.strokeStyle = player.overdriveTimer > 0 || player.shieldTimer > 0 ? '#ffd700' : '#00f0ff';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(player.x + player.size / 2, player.y + player.size / 2, 23, 0, Math.PI * 2);
      ctx.stroke();
    }
    drawPlayerSpriteAt(player.x, player.y, player.dir, 1, player.overdriveTimer > 0 ? 'super' : 'empty');
  }

  // 8. Partículas
  for (const p of particles) {
    ctx.save();
    ctx.globalAlpha = Math.max(0, p.life / p.maxLife);
    ctx.fillStyle = p.color;
    ctx.fillRect(p.x - p.size / 2, p.y - p.size / 2, p.size, p.size);
    ctx.restore();
  }

  // 9. Textos flotantes
  ctx.font = 'bold 15px "Silkscreen", monospace';
  ctx.textAlign = 'center';
  for (const ft of floatingTexts) {
    ctx.save();
    ctx.globalAlpha = Math.max(0, ft.life / ft.maxLife);
    ctx.fillStyle = '#090c26';
    ctx.fillText(ft.text, ft.x + 2, ft.y + 2);
    ctx.fillStyle = ft.color;
    ctx.fillText(ft.text, ft.x, ft.y);
    ctx.restore();
  }

  ctx.restore();

  // 10. Destello al cambiar de sala
  if (roomFlashTimer > 0) {
    ctx.save();
    ctx.fillStyle = `rgba(0, 240, 255, ${(roomFlashTimer / 0.22) * 0.35})`;
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.restore();
  }

  // 11. Animación central de ítem obtenido
  if (itemPopAnim) {
    const progress = Math.min(1, itemPopAnim.timer / itemPopAnim.duration);
    const alpha = progress < 0.25
      ? (progress / 0.25) * 0.65
      : (1 - (progress - 0.25) / 0.75) * 0.65;

    const scale = 0.65 + progress * 1.15;
    const baseSize = 145;
    const drawSize = baseSize * scale;

    const img =
      itemPopAnim.kind === 'maria' ? (mariaLoaded ? mariaImg : null) :
      itemPopAnim.kind === 'cigarro' ? (cigarLoaded ? cigarImg : null) :
      (mushroomLoaded ? mushroomImg : null);

    const glowColor =
      itemPopAnim.kind === 'maria' ? 'rgba(57, 229, 107, 0.38)' :
      itemPopAnim.kind === 'cigarro' ? 'rgba(255, 174, 56, 0.38)' :
      'rgba(217, 102, 255, 0.38)';

    const cx = canvas.width / 2;
    const cy = canvas.height / 2;

    ctx.save();
    ctx.globalAlpha = Math.max(0, alpha);

    const grad = ctx.createRadialGradient(cx, cy, drawSize * 0.12, cx, cy, drawSize * 0.95);
    grad.addColorStop(0, glowColor);
    grad.addColorStop(1, 'rgba(0, 0, 0, 0)');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(cx, cy, drawSize * 0.95, 0, Math.PI * 2);
    ctx.fill();

    if (img) {
      ctx.imageSmoothingEnabled = false;
      ctx.drawImage(img, cx - drawSize / 2, cy - drawSize / 2, drawSize, drawSize);
    }
    ctx.restore();
  }
}

// ==========================================
// 8. BUCLE PRINCIPAL (60 FPS)
// ==========================================
function loop(timestamp) {
  const dt = (timestamp - lastTime) / 1000;
  lastTime = timestamp;
  if (dt < 0.1) update(dt);
  draw();
  requestAnimationFrame(loop);
}

// Inicialización del juego
loadRoom('small');
updateHUD();
requestAnimationFrame(loop);
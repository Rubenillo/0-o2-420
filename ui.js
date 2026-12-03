/**
 * ============================================================================
 * MÓDULO DE INTERFAZ Y PERSISTENCIA (ui.js)
 * Gestiona el guardado en localStorage, la personalización de personajes y
 * tilesets, la actualización del HUD superior y las pantallas de estado.
 * ============================================================================
 */

const SAVE_KEY = 'zeroO2420Save_v1';

// Definición de tilesets desbloqueables
const TILESET_DEFS = {
  lilac: {
    name: 'Cosmic Lilac',
    src: 'assets/CosmicLilac_Tiles.png',
    bgColor: '#18215d',
    reqText: 'Inicial',
    isUnlocked: (s) => true
  },
  blue: {
    name: 'Sector Azul',
    src: 'assets/CosmicBlue_Tiles.png',
    bgColor: '#111a3d',
    reqText: '3 salas o 500 pts',
    isUnlocked: (s) => s.bestRooms >= 3 || s.bestScore >= 500
  },
  green: {
    name: 'Bio-Verde',
    src: 'assets/CosmicGreen_Tiles.png',
    bgColor: '#e7dea2',
    reqText: '6 salas o 1500 pts',
    isUnlocked: (s) => s.bestRooms >= 6 || s.bestScore >= 1500
  },
  sepia: {
    name: 'Archivo Sepia',
    src: 'assets/CosmicSepia_Tiles.png',
    bgColor: '#4b342a',
    reqText: '10 salas o 3000 pts',
    isUnlocked: (s) => s.bestRooms >= 10 || s.bestScore >= 3000
  },
  bw: {
    name: 'Noir B&N',
    src: 'assets/CosmicBW_Tiles.png',
    bgColor: '#252525',
    reqText: '8 salas o 2 Sobredosis',
    isUnlocked: (s) => s.bestRooms >= 8 || s.overdriveCount >= 2
  }
};

// Definición de personajes jugables desbloqueables
const CHARACTER_DEFS = {
  astronaut: {
    name: 'Astronauta',
    src: 'assets/PlayerCharacter.png',
    reqText: 'Inicial',
    isUnlocked: (s) => true
  },
  alienCat: {
    name: 'Gato Alien',
    src: 'assets/AlienCat.png',
    reqText: '8 salas o 3000 pts',
    isUnlocked: (s) => s.bestRooms >= 8 || s.bestScore >= 3000
  },
  greyAlien: {
    name: 'Alien Fumeta',
    src: 'assets/GreyAlien.png',
    reqText: '10 salas o 5000 pts',
    isUnlocked: (s) => s.bestRooms >= 10 || s.bestScore >= 5000
  },
  xenomorph: {
    name: 'Xenomorfo',
    src: 'assets/Xenomorph.png',
    reqText: '15 salas o 5 Sobredosis',
    isUnlocked: (s) => s.bestRooms >= 15 || s.overdriveCount >= 5
  }
};

/**
 * Carga el progreso y selecciones guardadas del navegador.
 */
function loadSaveData() {
  const legacyBest = Number(localStorage.getItem('roomRushBest') || 0);
  try {
    const raw = JSON.parse(localStorage.getItem(SAVE_KEY) || '{}');
    return {
      bestScore: Math.max(legacyBest, Number(raw.bestScore || 0)),
      bestRooms: Number(raw.bestRooms || 0),
      overdriveCount: Number(raw.overdriveCount || 0),
      selectedTileset: TILESET_DEFS[raw.selectedTileset] ? raw.selectedTileset : 'lilac',
      selectedCharacter: CHARACTER_DEFS[raw.selectedCharacter] ? raw.selectedCharacter : 'astronaut'
    };
  } catch {
    return {
      bestScore: legacyBest,
      bestRooms: 0,
      overdriveCount: 0,
      selectedTileset: 'lilac',
      selectedCharacter: 'astronaut'
    };
  }
}

let saveData = loadSaveData();

/**
 * Guarda el estado actual de récords y selecciones en localStorage.
 */
function persistSaveData() {
  if (!TILESET_DEFS[saveData.selectedTileset].isUnlocked(saveData)) {
    saveData.selectedTileset = 'lilac';
  }
  if (!CHARACTER_DEFS[saveData.selectedCharacter].isUnlocked(saveData)) {
    saveData.selectedCharacter = 'astronaut';
  }
  localStorage.setItem(SAVE_KEY, JSON.stringify(saveData));
  localStorage.setItem('roomRushBest', saveData.bestScore);
}

/**
 * Aplica el tileset seleccionado y actualiza el color de fondo acorde.
 */
function applyTileset(key) {
  const def = TILESET_DEFS[key] || TILESET_DEFS.lilac;
  saveData.selectedTileset = TILESET_DEFS[key] ? key : 'lilac';
  tilesetLoaded = false;
  tilesetImg.src = def.src;
  document.body.style.backgroundColor = def.bgColor;
  canvas.style.backgroundColor = def.bgColor;
  persistSaveData();
}

/**
 * Aplica el spritesheet del personaje seleccionado.
 */
function applyCharacter(key) {
  const def = CHARACTER_DEFS[key] || CHARACTER_DEFS.astronaut;
  saveData.selectedCharacter = CHARACTER_DEFS[key] ? key : 'astronaut';
  playerLoaded = false;
  playerImg.src = def.src;
  persistSaveData();
}

/**
 * Renderiza dinámicamente la lista de personajes y tilesets en el menú de personalización.
 */
function renderCustomizeMenu() {
  const charList = document.getElementById('char-list');
  const tileList = document.getElementById('tileset-list');
  const statsEl = document.getElementById('unlock-stats');
  if (!charList || !tileList) return;

  charList.innerHTML = '';
  for (const [key, def] of Object.entries(CHARACTER_DEFS)) {
    const unlocked = def.isUnlocked(saveData);
    const active = saveData.selectedCharacter === key;
    const row = document.createElement('div');
    row.className = `unlock-item ${active ? 'selected' : ''} ${!unlocked ? 'locked' : ''}`;
    row.innerHTML = `
      <div>
        <strong>${def.name}</strong>
        <span class="unlock-req">${unlocked ? 'DESBLOQUEADO' : 'REQ: ' + def.reqText}</span>
      </div>
      <button class="small-btn ${active ? 'active-btn' : ''}" ${!unlocked ? 'disabled' : ''}>
        ${active ? 'ACTIVO' : (unlocked ? 'USAR' : 'BLOQ.')}
      </button>
    `;
    const btn = row.querySelector('button');
    if (unlocked) {
      btn.addEventListener('click', () => {
        applyCharacter(key);
        renderCustomizeMenu();
      });
    }
    charList.appendChild(row);
  }

  tileList.innerHTML = '';
  for (const [key, def] of Object.entries(TILESET_DEFS)) {
    const unlocked = def.isUnlocked(saveData);
    const active = saveData.selectedTileset === key;
    const row = document.createElement('div');
    row.className = `unlock-item ${active ? 'selected' : ''} ${!unlocked ? 'locked' : ''}`;
    row.innerHTML = `
      <div>
        <strong>${def.name}</strong>
        <span class="unlock-req">${unlocked ? 'DESBLOQUEADO' : 'REQ: ' + def.reqText}</span>
      </div>
      <button class="small-btn ${active ? 'active-btn' : ''}" ${!unlocked ? 'disabled' : ''}>
        ${active ? 'ACTIVO' : (unlocked ? 'USAR' : 'BLOQ.')}
      </button>
    `;
    const btn = row.querySelector('button');
    if (unlocked) {
      btn.addEventListener('click', () => {
        applyTileset(key);
        renderCustomizeMenu();
      });
    }
    tileList.appendChild(row);
  }

  if (statsEl) {
    statsEl.textContent = `RÉCORD: ${saveData.bestScore} PTS · MÁX. SALAS: ${saveData.bestRooms} · SOBREDOSIS: ${saveData.overdriveCount}`;
  }
}

/**
 * Actualiza todos los indicadores del HUD superior y la barra de cargas.
 */
function updateHUD() {
  document.getElementById('hud-room').textContent = isTutorial
    ? `TUT ${roomCount}/4`
    : (endlessMode ? `${roomCount}` : `${roomCount}/${TARGET_ROOMS}`);

  document.getElementById('hud-lives').textContent = isTutorial
    ? '♥♥♥ (INMORTAL)'
    : '♥'.repeat(Math.max(0, lives)) + '♡'.repeat(Math.max(0, 3 - lives));

  document.getElementById('hud-score').textContent = score;

  const timerChip = document.getElementById('hud-timer');
  timerChip.querySelector('strong').textContent = isTutorial ? '∞' : timeLeft.toFixed(1) + 's';
  timerChip.classList.toggle('urgent', !isTutorial && timeLeft <= 10.0);

  const comboChip = document.getElementById('hud-combo');
  if (combo > 1) {
    comboChip.classList.remove('hidden');
    comboChip.querySelector('strong').textContent = `x${combo}`;
  } else {
    comboChip.classList.add('hidden');
  }

  const charges = getDashCharges();
  const pct = (chargeUnits / MAX_CHARGE_UNITS) * 100;
  const barContainer = document.getElementById('energy-bar-container');
  const barFill = document.getElementById('energy-bar-fill');
  const barLabel = document.getElementById('energy-bar-label');

  barFill.style.width = `${pct}%`;
  barContainer.classList.toggle('has-charge', charges > 0 && charges < MAX_CHARGES);
  barContainer.classList.toggle('super-ready', charges >= MAX_CHARGES);

  if (charges >= MAX_CHARGES) {
    barLabel.textContent = `¡ESPACIO: SOBREDOSIS LISTA (${MAX_CHARGES}/${MAX_CHARGES})!`;
  } else if (charges > 0) {
    barLabel.textContent = `¡ESPACIO: DASH LISTO! (${charges}/${MAX_CHARGES} CARGAS)`;
  } else {
    barLabel.textContent = `CARGANDO DASH: ${chargeUnits}/${ORBS_PER_CHARGE} PASTILLAS`;
  }
}

/**
 * Muestra la pantalla de fin de partida (victoria, derrota o fin de tutorial)
 * y actualiza los récords persistentes.
 */
function endGame(isVictory, reasonText, isTutorialFinish = false) {
  isGameOver = true;
  syncBgMusicState();
  document.getElementById('danger-vignette').classList.remove('low-time');

  const roomsCleared = isVictory ? TARGET_ROOMS : Math.max(0, roomCount - 1);
  saveData.bestScore = Math.max(saveData.bestScore, score);
  saveData.bestRooms = Math.max(saveData.bestRooms, roomsCleared);
  persistSaveData();
  const best = saveData.bestScore;

  const screen = document.getElementById('gameover-screen');
  screen.classList.remove('hidden', 'victory', 'defeat');
  screen.classList.add(isVictory ? 'victory' : 'defeat');

  document.getElementById('end-title').textContent = isTutorialFinish
    ? '¡PRUEBA COMPLETADA!'
    : (isVictory ? '¡SOBREVIVISTE LO SUFICIENTE!' : 'SE ACABÓ LA FIESTA');
  document.getElementById('end-reason').textContent = reasonText;
  document.getElementById('final-rooms').textContent = isVictory ? TARGET_ROOMS : roomCount - 1;
  document.getElementById('final-score').textContent = score;
  document.getElementById('best-score').textContent = best;

  const contBtn = document.getElementById('continue-btn');
  const restartBtn = document.getElementById('restart-btn');
  const tutMenuBtn = document.getElementById('tutorial-menu-btn');

  if (isTutorialFinish) {
    restartBtn.classList.add('hidden');
    contBtn.classList.add('hidden');
    if (tutMenuBtn) tutMenuBtn.classList.remove('hidden');
    SFX.victory();
  } else {
    restartBtn.classList.remove('hidden');
    if (tutMenuBtn) tutMenuBtn.classList.add('hidden');
    if (isVictory) {
      contBtn.classList.remove('hidden');
      SFX.victory();
    } else {
      contBtn.classList.add('hidden');
      SFX.defeat();
    }
  }
  syncBgMusicState();
}
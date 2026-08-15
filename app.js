(() => {
  'use strict';

  const APP_VERSION = '2.0.0';
  const STORAGE_KEY = 'sparkforge-worlds-ai.current.v2';
  const WORLDS_KEY = 'sparkforge-worlds-ai.library.v2';
  const SETTINGS_KEY = 'sparkforge-worlds-ai.settings.v2';
  const FIREBASE_KEY = 'sparkforge-worlds-ai.firebase.v1';
  const MAX_WORLD_SIZE = 32;
  const MAX_HEIGHT = 9;
  const FIREBASE_VERSION = '12.17.1';

  const $ = (selector, root = document) => root.querySelector(selector);
  const $$ = (selector, root = document) => [...root.querySelectorAll(selector)];
  const clamp = (value, min, max) => Math.max(min, Math.min(max, value));
  const lerp = (a, b, t) => a + (b - a) * t;
  const deepClone = value => typeof structuredClone === 'function'
    ? structuredClone(value)
    : JSON.parse(JSON.stringify(value));
  const uid = prefix => `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`;
  const nowIso = () => new Date().toISOString();
  const escapeHtml = value => String(value ?? '').replace(/[&<>'"]/g, char => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', "'": '&#39;', '"': '&quot;'
  })[char]);
  const sleep = ms => new Promise(resolve => setTimeout(resolve, ms));

  const BLOCKS = {
    grass:   { name: 'Grass',    icon: '🌱', top: '#70c75a', left: '#4c963e', right: '#3f8035', side: '#8a5b35', walkable: true },
    dirt:    { name: 'Dirt',     icon: '🟫', top: '#9b6842', left: '#764b2e', right: '#654027', side: '#7a4d2e', walkable: true },
    stone:   { name: 'Stone',    icon: '🪨', top: '#a7abb4', left: '#7d828c', right: '#686e78', side: '#777d87', walkable: true },
    sand:    { name: 'Sand',     icon: '🏖️', top: '#efd47d', left: '#c4a956', right: '#ad9147', side: '#c4a95a', walkable: true },
    wood:    { name: 'Wood',     icon: '🪵', top: '#c47a3d', left: '#925226', right: '#7b421d', side: '#9e5a2c', walkable: true },
    leaves:  { name: 'Leaves',   icon: '🍃', top: '#48ae61', left: '#2f8245', right: '#276d3a', side: '#327f45', walkable: true },
    brick:   { name: 'Brick',    icon: '🧱', top: '#d66c58', left: '#a54c40', right: '#8c3e34', side: '#a64f43', walkable: true },
    ice:     { name: 'Ice',      icon: '🧊', top: '#a6ecff', left: '#69bfdc', right: '#50a9c7', side: '#6dc4df', walkable: true, slippery: true },
    snow:    { name: 'Snow',     icon: '❄️', top: '#f5fbff', left: '#c6e4ef', right: '#afd3df', side: '#c8e5ed', walkable: true },
    candy:   { name: 'Candy',    icon: '🍬', top: '#ff8ec4', left: '#d95f9a', right: '#bc4a82', side: '#d25c96', walkable: true },
    metal:   { name: 'Metal',    icon: '🔩', top: '#8fa5b6', left: '#657989', right: '#526675', side: '#637887', walkable: true },
    crystal: { name: 'Crystal',  icon: '💎', top: '#7ee9f5', left: '#3eb4cb', right: '#2b92ae', side: '#42b7ca', walkable: true, glow: true },
    cloud:   { name: 'Cloud',    icon: '☁️', top: '#ffffff', left: '#dfe9f4', right: '#cbd9e9', side: '#dfe8f2', walkable: true },
    lava:    { name: 'Lava',     icon: '🌋', top: '#ff7138', left: '#d84028', right: '#b93223', side: '#d64128', walkable: true, hazard: true, animated: true },
    water:   { name: 'Water',    icon: '💧', top: '#48b9ef', left: '#248bc5', right: '#1677ad', side: '#268cc4', walkable: true, slow: true, animated: true },
    void:    { name: 'Air',      icon: '🫧', top: 'transparent', left: 'transparent', right: 'transparent', side: 'transparent', walkable: false }
  };

  const ENTITY_TYPES = {
    spawn:      { name: 'Hero Start', icon: '🟢', group: 'Game', unique: true, hint: 'Where the hero starts' },
    goal:       { name: 'Finish Flag', icon: '🚩', group: 'Game', unique: true, hint: 'Reach this to win' },
    checkpoint: { name: 'Checkpoint', icon: '🏁', group: 'Game', hint: 'Save the respawn spot' },
    star:       { name: 'Star', icon: '⭐', group: 'Collect', collectible: true, hint: 'A shiny quest item' },
    coin:       { name: 'Coin', icon: '🪙', group: 'Collect', collectible: true, hint: 'Adds to the coin score' },
    gem:        { name: 'Gem', icon: '💎', group: 'Collect', collectible: true, hint: 'A rare treasure' },
    key:        { name: 'Key', icon: '🔑', group: 'Collect', collectible: true, hint: 'Unlocks doors' },
    friend:     { name: 'Friend', icon: '🙂', group: 'Characters', hint: 'Talks to the hero' },
    pet:        { name: 'Pet', icon: '🐶', group: 'Characters', hint: 'Can be rescued and follow' },
    slime:      { name: 'Slime', icon: '🟢', group: 'Enemies', enemy: true, hint: 'Bounces after the hero' },
    robot:      { name: 'Robot', icon: '🤖', group: 'Enemies', enemy: true, hint: 'Guards an area' },
    bat:        { name: 'Bat', icon: '🦇', group: 'Enemies', enemy: true, hint: 'Flies around quickly' },
    chest:      { name: 'Treasure Chest', icon: '🧰', group: 'Adventure', hint: 'Open it for a reward' },
    door:       { name: 'Locked Door', icon: '🚪', group: 'Adventure', hint: 'Needs a key' },
    portal:     { name: 'Magic Portal', icon: '🌀', group: 'Adventure', hint: 'Links to another portal' },
    jumpPad:    { name: 'Jump Pad', icon: '⏫', group: 'Obby', hint: 'Launches the hero' },
    spike:      { name: 'Spikes', icon: '🔺', group: 'Obby', hazard: true, hint: 'Ouch! Avoid these' },
    sign:       { name: 'Sign', icon: '🪧', group: 'Adventure', hint: 'Shows a message' },
    tree:       { name: 'Block Tree', icon: '🌳', group: 'Decor', hint: 'Quickly plants a tree' },
    flower:     { name: 'Flowers', icon: '🌼', group: 'Decor', hint: 'Bright world decoration' },
    torch:      { name: 'Glow Torch', icon: '🔥', group: 'Decor', hint: 'A glowing decoration' }
  };

  const THEMES = {
    meadow: { name: 'Sunny Meadow', skyTop: '#74c7ff', skyBottom: '#e8f8ff', horizon: '#8cd26d', sun: '#fff3a8', weather: 'clear' },
    island: { name: 'Treasure Island', skyTop: '#49b8f2', skyBottom: '#d6f6ff', horizon: '#4fbf8a', sun: '#fff0a1', weather: 'clear' },
    forest: { name: 'Mystic Forest', skyTop: '#5ba4bd', skyBottom: '#ccebd6', horizon: '#3a7b58', sun: '#f6e6a4', weather: 'fireflies' },
    candy:  { name: 'Candy Kingdom', skyTop: '#b79cff', skyBottom: '#ffe0f3', horizon: '#ff8bbb', sun: '#fff5be', weather: 'sparkles' },
    ice:    { name: 'Frozen World', skyTop: '#8ecdeb', skyBottom: '#f2fbff', horizon: '#b8e6f4', sun: '#ffffff', weather: 'snow' },
    lava:   { name: 'Volcano Zone', skyTop: '#49294d', skyBottom: '#f07a45', horizon: '#58332e', sun: '#ffbd55', weather: 'ash' },
    space:  { name: 'Space Base', skyTop: '#11132f', skyBottom: '#342b67', horizon: '#1d2449', sun: '#a9d9ff', weather: 'stars' },
    sky:    { name: 'Sky Obby', skyTop: '#58b9f8', skyBottom: '#e5f8ff', horizon: '#bfe9ff', sun: '#fff5b9', weather: 'clouds' },
    dungeon:{ name: 'Monster Dungeon', skyTop: '#251f35', skyBottom: '#51455e', horizon: '#2d2937', sun: '#c0b1df', weather: 'dust' }
  };

  const TEMPLATES = [
    { id: 'blockQuest', name: 'Block Quest', icon: '🏰', description: 'Build, collect stars and finish a quest.', bg: 'linear-gradient(145deg,#7ed7ff,#78cf6a)' },
    { id: 'obby', name: 'Sky Obby', icon: '☁️', description: 'Jump across floating platforms and checkpoints.', bg: 'linear-gradient(145deg,#77c8ff,#e4f8ff)' },
    { id: 'petRescue', name: 'Pet Rescue', icon: '🐶', description: 'Find the lost pets and bring them home.', bg: 'linear-gradient(145deg,#aee37b,#ffe79b)' },
    { id: 'treasureIsland', name: 'Treasure Island', icon: '🏝️', description: 'Keys, chests, pirates and hidden gems.', bg: 'linear-gradient(145deg,#52c7f4,#f4d36f)' },
    { id: 'monsterMaze', name: 'Monster Maze', icon: '👾', description: 'Escape a maze full of silly monsters.', bg: 'linear-gradient(145deg,#6650a5,#d56b9d)' },
    { id: 'spaceBase', name: 'Space Base', icon: '🚀', description: 'Explore a moon base and repair the portal.', bg: 'linear-gradient(145deg,#24264e,#7266bb)' },
    { id: 'candyRace', name: 'Candy Race', icon: '🍭', description: 'Race through a bright candy obstacle course.', bg: 'linear-gradient(145deg,#ff9cc8,#b8a1ff)' },
    { id: 'blank', name: 'Blank Sandbox', icon: '🧱', description: 'Start with flat grass and invent anything.', bg: 'linear-gradient(145deg,#8ed46e,#c2ec95)' }
  ];

  const dom = {};
  const state = {
    world: null,
    activeTab: 'build',
    tool: 'add',
    selectedBlock: 'grass',
    selectedEntityType: 'star',
    selectedEntityId: null,
    selectedCell: null,
    brushSize: 1,
    camera: { rotation: 0, zoom: 1, offsetX: 0, offsetY: 0 },
    canvas: { width: 0, height: 0, dpr: 1, tileW: 62, tileH: 31, blockH: 28, pickTiles: [], pickEntities: [] },
    pointer: { x: 0, y: 0, down: false, panning: false, startX: 0, startY: 0, lastX: 0, lastY: 0, strokeCells: new Set(), transaction: null },
    undo: [],
    redo: [],
    dirty: false,
    sound: true,
    particles: [],
    ambient: [],
    play: null,
    keys: Object.create(null),
    mobileKeys: Object.create(null),
    lastFrame: performance.now(),
    aiResult: null,
    aiBusy: false,
    speechRecognition: null,
    firebase: { bridge: null, config: null, user: null, connected: false, error: null },
    accountMenu: null,
    playOnly: false,
    bootWorld: null,
    testMode: new URLSearchParams(location.search).has('selftest')
  };

  function safeJsonParse(text, fallback = null) {
    try { return JSON.parse(text); } catch { return fallback; }
  }

  function safeStorageGet(key, fallback = null) {
    try { return safeJsonParse(localStorage.getItem(key), fallback); } catch { return fallback; }
  }

  function safeStorageSet(key, value) {
    try { localStorage.setItem(key, JSON.stringify(value)); return true; } catch { return false; }
  }

  function downloadFile(filename, content, type = 'application/octet-stream') {
    const blob = content instanceof Blob ? content : new Blob([content], { type });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = filename;
    document.body.appendChild(link);
    link.click();
    link.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  function slugify(value) {
    return String(value || 'sparkforge-world')
      .trim().toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 60) || 'sparkforge-world';
  }

  function seededRandom(seedText) {
    let seed = 2166136261;
    for (const char of String(seedText)) {
      seed ^= char.charCodeAt(0);
      seed = Math.imul(seed, 16777619);
    }
    return () => {
      seed += 0x6D2B79F5;
      let value = seed;
      value = Math.imul(value ^ value >>> 15, value | 1);
      value ^= value + Math.imul(value ^ value >>> 7, value | 61);
      return ((value ^ value >>> 14) >>> 0) / 4294967296;
    };
  }

  function createBaseWorld(options = {}) {
    const size = clamp(Number(options.size) || 20, 10, MAX_WORLD_SIZE);
    const baseBlock = options.baseBlock || 'grass';
    const baseHeight = clamp(Number(options.baseHeight ?? 2), 0, MAX_HEIGHT);
    const blocks = Array.from({ length: size * size }, () => {
      if (baseHeight <= 0) return [];
      const column = [];
      for (let z = 0; z < baseHeight; z++) column.push(z === baseHeight - 1 ? baseBlock : 'dirt');
      return column;
    });

    return {
      format: 'SparkForgeWorld',
      version: 2,
      appVersion: APP_VERSION,
      id: options.id || uid('world'),
      name: options.name || 'My Block Adventure',
      author: options.author || 'Little Builder',
      createdAt: options.createdAt || nowIso(),
      updatedAt: nowIso(),
      size,
      theme: options.theme || 'meadow',
      weather: options.weather || THEMES[options.theme || 'meadow']?.weather || 'clear',
      timeOfDay: options.timeOfDay ?? 0.25,
      blocks,
      entities: [],
      behaviours: [],
      avatar: {
        skin: '#f0b989', shirt: '#6350e8', trousers: '#33518f', hair: '#5b3825', hat: 'cap', face: 'smile',
        ...options.avatar
      },
      rules: {
        gameMode: 'adventure',
        mission: 'Collect 5 stars and reach the finish flag!',
        collectType: 'star',
        collectTarget: 5,
        mustReachGoal: true,
        hearts: 5,
        timeLimit: 0,
        enemiesHurt: true,
        voidRespawn: true,
        allowPlayBuilding: false,
        petTarget: 0,
        winMessage: 'Amazing! You completed the world!',
        ...options.rules
      },
      story: {
        intro: 'Welcome, builder! Your adventure starts now.',
        ending: 'The world is safe because of you!',
        ...options.story
      },
      coverArt: options.coverArt || null,
      metadata: { template: options.template || 'blank' }
    };
  }

  function cellIndex(world, x, y) { return y * world.size + x; }
  function inBounds(world, x, y) { return x >= 0 && y >= 0 && x < world.size && y < world.size; }
  function getColumn(world, x, y) {
    if (!inBounds(world, x, y)) return [];
    return world.blocks[cellIndex(world, x, y)] || [];
  }
  function columnHeight(world, x, y) { return getColumn(world, x, y).length; }
  function topBlock(world, x, y) {
    const column = getColumn(world, x, y);
    return column[column.length - 1] || 'void';
  }
  function setColumn(world, x, y, blocks) {
    if (!inBounds(world, x, y)) return;
    world.blocks[cellIndex(world, x, y)] = blocks.slice(0, MAX_HEIGHT).filter(id => BLOCKS[id] && id !== 'void');
  }
  function makeColumn(height, top = 'grass', fill = 'dirt') {
    const output = [];
    for (let z = 0; z < clamp(Math.round(height), 0, MAX_HEIGHT); z++) output.push(z === height - 1 ? top : fill);
    if (output.length && output.length !== height) output[output.length - 1] = top;
    return output;
  }
  function setHeight(world, x, y, height, top = null, fill = 'dirt') {
    if (!inBounds(world, x, y)) return;
    const existingTop = top || topBlock(world, x, y) || 'grass';
    setColumn(world, x, y, makeColumn(clamp(Math.round(height), 0, MAX_HEIGHT), existingTop, fill));
  }
  function setTop(world, x, y, block) {
    if (!inBounds(world, x, y) || !BLOCKS[block] || block === 'void') return;
    const column = getColumn(world, x, y).slice();
    if (column.length) column[column.length - 1] = block;
    else column.push(block);
    setColumn(world, x, y, column);
  }
  function addBlock(world, x, y, block) {
    if (!inBounds(world, x, y) || !BLOCKS[block] || block === 'void') return false;
    const column = getColumn(world, x, y).slice();
    if (column.length >= MAX_HEIGHT) return false;
    column.push(block);
    setColumn(world, x, y, column);
    return true;
  }
  function removeBlock(world, x, y) {
    if (!inBounds(world, x, y)) return false;
    const column = getColumn(world, x, y).slice();
    if (!column.length) return false;
    column.pop();
    setColumn(world, x, y, column);
    return true;
  }

  function addEntity(world, type, x, y, extra = {}) {
    if (!ENTITY_TYPES[type] || !inBounds(world, Math.floor(x), Math.floor(y))) return null;
    if (ENTITY_TYPES[type].unique) world.entities = world.entities.filter(entity => entity.type !== type);
    const entity = {
      id: uid(type), type, x: clamp(Number(x), 0, world.size - 0.001), y: clamp(Number(y), 0, world.size - 0.001),
      name: ENTITY_TYPES[type].name,
      dialogue: type === 'friend' ? 'Hello! Can you help me with a quest?' : type === 'sign' ? 'Adventure this way!' : '',
      colour: type === 'friend' ? '#ff7cae' : type === 'pet' ? '#d58b43' : null,
      behaviour: ENTITY_TYPES[type].enemy ? 'chase' : 'idle',
      speed: type === 'bat' ? 1.3 : type === 'robot' ? 0.7 : 0.9,
      reward: type === 'chest' ? 'gem' : null,
      portalGroup: type === 'portal' ? 'A' : null,
      ...extra
    };
    world.entities.push(entity);
    return entity;
  }

  function carveCircle(world, cx, cy, radius, height, top = 'grass', fill = 'dirt') {
    const minX = Math.floor(cx - radius), maxX = Math.ceil(cx + radius);
    const minY = Math.floor(cy - radius), maxY = Math.ceil(cy + radius);
    for (let y = minY; y <= maxY; y++) {
      for (let x = minX; x <= maxX; x++) {
        if (!inBounds(world, x, y)) continue;
        const d = Math.hypot(x - cx, y - cy);
        if (d <= radius + 0.15) setHeight(world, x, y, height, top, fill);
      }
    }
  }

  function addHill(world, cx, cy, radius, extraHeight = 3, block = 'grass') {
    for (let y = Math.floor(cy - radius); y <= Math.ceil(cy + radius); y++) {
      for (let x = Math.floor(cx - radius); x <= Math.ceil(cx + radius); x++) {
        if (!inBounds(world, x, y)) continue;
        const d = Math.hypot(x - cx, y - cy);
        if (d > radius) continue;
        const lift = Math.max(1, Math.round((1 - d / radius) * extraHeight));
        setHeight(world, x, y, columnHeight(world, x, y) + lift, block, block === 'stone' ? 'stone' : 'dirt');
      }
    }
  }

  function addLake(world, cx, cy, radius, block = 'water') {
    for (let y = Math.floor(cy - radius); y <= Math.ceil(cy + radius); y++) {
      for (let x = Math.floor(cx - radius); x <= Math.ceil(cx + radius); x++) {
        if (!inBounds(world, x, y)) continue;
        const d = Math.hypot(x - cx, y - cy);
        if (d <= radius) {
          const current = Math.max(1, columnHeight(world, x, y));
          setHeight(world, x, y, Math.max(1, current - 1), block, block === 'lava' ? 'stone' : 'sand');
        }
      }
    }
  }

  function addRect(world, x1, y1, x2, y2, height, block = 'stone', hollow = false) {
    const minX = Math.min(x1, x2), maxX = Math.max(x1, x2);
    const minY = Math.min(y1, y2), maxY = Math.max(y1, y2);
    for (let y = minY; y <= maxY; y++) {
      for (let x = minX; x <= maxX; x++) {
        if (hollow && x > minX && x < maxX && y > minY && y < maxY) continue;
        setHeight(world, x, y, height, block, block);
      }
    }
  }

  function addWall(world, x1, y1, x2, y2, height, block = 'brick') {
    const steps = Math.max(Math.abs(x2 - x1), Math.abs(y2 - y1), 1);
    for (let i = 0; i <= steps; i++) {
      const x = Math.round(lerp(x1, x2, i / steps));
      const y = Math.round(lerp(y1, y2, i / steps));
      setHeight(world, x, y, height, block, block);
    }
  }

  function plantTree(world, x, y, height = 3) {
    const base = columnHeight(world, x, y);
    if (!base) return;
    const trunk = getColumn(world, x, y).slice();
    while (trunk.length < Math.min(MAX_HEIGHT, base + height)) trunk.push('wood');
    setColumn(world, x, y, trunk);
    const crownZ = Math.min(MAX_HEIGHT, base + height + 1);
    for (let dy = -1; dy <= 1; dy++) {
      for (let dx = -1; dx <= 1; dx++) {
        if (!inBounds(world, x + dx, y + dy) || (Math.abs(dx) + Math.abs(dy) > 1 && height < 4)) continue;
        const column = getColumn(world, x + dx, y + dy).slice();
        while (column.length < crownZ) column.push('leaves');
        setColumn(world, x + dx, y + dy, column);
      }
    }
  }

  function addPath(world, points, width = 1, block = 'sand') {
    for (let p = 0; p < points.length - 1; p++) {
      const [x1, y1] = points[p], [x2, y2] = points[p + 1];
      const steps = Math.max(Math.abs(x2 - x1), Math.abs(y2 - y1), 1) * 2;
      for (let i = 0; i <= steps; i++) {
        const x = Math.round(lerp(x1, x2, i / steps));
        const y = Math.round(lerp(y1, y2, i / steps));
        for (let oy = -width + 1; oy < width; oy++) {
          for (let ox = -width + 1; ox < width; ox++) setTop(world, x + ox, y + oy, block);
        }
      }
    }
  }

  function addCastle(world, cx, cy, size = 7, block = 'brick') {
    const half = Math.floor(size / 2);
    const left = cx - half, right = cx + half, top = cy - half, bottom = cy + half;
    addRect(world, left, top, right, bottom, 4, block, true);
    for (const [x, y] of [[left, top], [right, top], [left, bottom], [right, bottom]]) {
      addRect(world, x - 1, y - 1, x + 1, y + 1, 5, block, false);
    }
    addPath(world, [[cx, bottom], [cx, Math.min(world.size - 1, bottom + 5)]], 1, 'stone');
    addEntity(world, 'door', cx, bottom, { name: 'Castle Door' });
  }

  function addMaze(world, x0, y0, width, height, block = 'stone', seed = 'maze') {
    const random = seededRandom(seed);
    const cellsW = Math.floor((width - 1) / 2), cellsH = Math.floor((height - 1) / 2);
    const visited = Array.from({ length: cellsH }, () => Array(cellsW).fill(false));
    const maze = Array.from({ length: height }, () => Array(width).fill(true));
    const stack = [[0, 0]];
    visited[0][0] = true;
    maze[1][1] = false;
    const dirs = [[1,0],[-1,0],[0,1],[0,-1]];
    while (stack.length) {
      const [cx, cy] = stack[stack.length - 1];
      const choices = dirs.map(([dx,dy]) => [cx + dx, cy + dy, dx, dy])
        .filter(([nx,ny]) => nx >= 0 && ny >= 0 && nx < cellsW && ny < cellsH && !visited[ny][nx]);
      if (!choices.length) { stack.pop(); continue; }
      const chosen = choices[Math.floor(random() * choices.length)];
      const [nx, ny, dx, dy] = chosen;
      visited[ny][nx] = true;
      maze[cy * 2 + 1 + dy][cx * 2 + 1 + dx] = false;
      maze[ny * 2 + 1][nx * 2 + 1] = false;
      stack.push([nx, ny]);
    }
    maze[1][0] = false;
    maze[height - 2][width - 1] = false;
    for (let y = 0; y < height; y++) {
      for (let x = 0; x < width; x++) {
        if (maze[y][x]) setHeight(world, x0 + x, y0 + y, 4, block, block);
        else setHeight(world, x0 + x, y0 + y, 2, 'stone', 'dirt');
      }
    }
  }

  function scatterEntities(world, type, count, random, predicate = null) {
    let attempts = 0, placed = 0;
    while (placed < count && attempts++ < count * 80) {
      const x = Math.floor(random() * world.size);
      const y = Math.floor(random() * world.size);
      if (!columnHeight(world, x, y) || world.entities.some(entity => Math.hypot(entity.x - x, entity.y - y) < 1.2)) continue;
      if (predicate && !predicate(x, y)) continue;
      addEntity(world, type, x + .5, y + .5);
      placed++;
    }
  }

  function generateTemplate(templateId, seed = `${templateId}-${Date.now()}`) {
    const random = seededRandom(seed);
    let world;

    if (templateId === 'blank') {
      world = createBaseWorld({ name: 'My Block Sandbox', template: templateId, size: 20, theme: 'meadow', baseHeight: 2 });
      addEntity(world, 'spawn', 5.5, 10.5);
      addEntity(world, 'goal', 15.5, 10.5);
      world.rules.collectTarget = 0;
      world.rules.mission = 'Build anything, then reach the flag!';
      return world;
    }

    if (templateId === 'blockQuest') {
      world = createBaseWorld({ name: 'Castle Star Quest', template: templateId, size: 22, theme: 'meadow', baseHeight: 2 });
      addHill(world, 5, 5, 3.7, 2, 'grass');
      addHill(world, 17, 16, 3.5, 2, 'grass');
      addLake(world, 15, 5, 2.3, 'water');
      addPath(world, [[2,18],[8,14],[11,11],[16,12],[19,7]], 1, 'sand');
      addCastle(world, 11, 10, 7, 'brick');
      [[3,3],[18,3],[4,17],[18,18]].forEach(([x,y]) => plantTree(world,x,y,3));
      addEntity(world, 'spawn', 2.5, 18.5);
      addEntity(world, 'goal', 11.5, 10.5);
      addEntity(world, 'friend', 8.5, 14.5, { name: 'Milo', dialogue: 'The castle flag only glows after you collect all five stars!' });
      [[4.5,5.5],[18.5,4.5],[5.5,16.5],[16.5,17.5],[11.5,7.5]].forEach(([x,y]) => addEntity(world,'star',x,y));
      addEntity(world, 'slime', 14.5, 13.5);
      addEntity(world, 'slime', 7.5, 8.5);
      world.rules = { ...world.rules, mission: 'Collect 5 stars and conquer the castle!', collectType: 'star', collectTarget: 5 };
      world.story.intro = 'Milo needs your help to wake the castle flag.';
      return world;
    }

    if (templateId === 'obby') {
      world = createBaseWorld({ name: 'Cloud Jump Obby', template: templateId, size: 24, theme: 'sky', baseHeight: 0,
        rules: { gameMode: 'obby', mission: 'Jump across the clouds and reach the rainbow flag!', collectTarget: 0, mustReachGoal: true, hearts: 5 } });
      carveCircle(world, 3, 20, 2.5, 3, 'cloud', 'cloud');
      const platforms = [
        [6,18,2,3],[9,16,2,4],[12,18,1.8,5],[15,15,2,4],[18,12,2,5],[15,9,1.7,6],[11,8,2,5],[8,5,2,6],[4,3,2.5,5]
      ];
      platforms.forEach(([x,y,r,h], index) => {
        carveCircle(world,x,y,r,h,index % 3 === 1 ? 'crystal' : 'cloud', index % 3 === 1 ? 'crystal' : 'cloud');
        if (index === 2 || index === 5) addEntity(world,'checkpoint',x+.5,y+.5,{ name: `Checkpoint ${index === 2 ? 1 : 2}` });
        if (index === 1 || index === 4 || index === 7) addEntity(world,'jumpPad',x+.5,y+.5);
      });
      addEntity(world,'spawn',3.5,20.5);
      addEntity(world,'goal',4.5,3.5);
      addEntity(world,'star',9.5,16.5);
      addEntity(world,'star',18.5,12.5);
      addEntity(world,'star',8.5,5.5);
      world.rules.collectTarget = 0;
      return world;
    }

    if (templateId === 'petRescue') {
      world = createBaseWorld({ name: 'Lost Pet Rescue', template: templateId, size: 22, theme: 'forest', baseHeight: 2,
        rules: { gameMode: 'rescue', mission: 'Find 3 lost pets and bring them to the glowing flag!', collectType: 'star', collectTarget: 0, petTarget: 3 } });
      addPath(world, [[2,11],[7,10],[11,13],[16,10],[19,11]], 1, 'sand');
      addLake(world, 11, 6, 2.7, 'water');
      addHill(world, 17, 4, 3.5, 2, 'grass');
      addHill(world, 5, 17, 3.2, 2, 'grass');
      [[3,3],[6,4],[18,4],[4,15],[17,16],[13,18],[8,7],[15,7]].forEach(([x,y]) => plantTree(world,x,y,3 + (random() > .7 ? 1 : 0)));
      addEntity(world,'spawn',2.5,11.5);
      addEntity(world,'goal',19.5,11.5);
      addEntity(world,'friend',4.5,10.5,{ name:'Ranger Bea', dialogue:'Three pets wandered into the forest. Walk close to them and they will follow you!' });
      addEntity(world,'pet',6.5,17.5,{ name:'Biscuit', colour:'#c98542' });
      addEntity(world,'pet',17.5,4.5,{ name:'Pixel', colour:'#b7a4da' });
      addEntity(world,'pet',13.5,7.5,{ name:'Noodle', colour:'#e0a15c' });
      addEntity(world,'slime',11.5,15.5);
      return world;
    }

    if (templateId === 'treasureIsland') {
      world = createBaseWorld({ name: 'Pirate Treasure Island', template: templateId, size: 24, theme: 'island', baseHeight: 1,
        rules: { mission: 'Find the golden key, open the chest and reach the boat flag!', collectType: 'gem', collectTarget: 4 } });
      for (let y = 0; y < world.size; y++) {
        for (let x = 0; x < world.size; x++) {
          const edge = Math.min(x,y,world.size-1-x,world.size-1-y);
          if (edge < 3 && random() > edge / 3) setHeight(world,x,y,1,'water','sand');
          else if (edge < 5) setHeight(world,x,y,2,'sand','sand');
          else setHeight(world,x,y,2 + (random() > .92 ? 1 : 0),'grass','dirt');
        }
      }
      addHill(world,12,11,5,3,'grass');
      addLake(world,9,14,2,'water');
      addPath(world,[[3,18],[8,15],[12,11],[17,8],[20,4]],1,'sand');
      [[5,5],[18,5],[6,17],[17,17],[12,5]].forEach(([x,y])=>plantTree(world,x,y,4));
      addEntity(world,'spawn',3.5,18.5);
      addEntity(world,'goal',20.5,4.5,{ name:'Escape Boat' });
      addEntity(world,'friend',5.5,17.5,{ name:'Captain Coco', dialogue:'Arrr! The key is hidden high on the island. Three gems wake the treasure chest.' });
      addEntity(world,'key',12.5,11.5);
      addEntity(world,'chest',18.5,8.5,{ name:'Golden Chest', reward:'gem' });
      [[7.5,7.5],[15.5,15.5],[19.5,12.5]].forEach(([x,y])=>addEntity(world,'gem',x,y));
      addEntity(world,'slime',14.5,12.5,{ name:'Jelly Pirate' });
      addEntity(world,'bat',10.5,6.5,{ name:'Cave Bat' });
      return world;
    }

    if (templateId === 'monsterMaze') {
      world = createBaseWorld({ name: 'Monster Maze Escape', template: templateId, size: 23, theme: 'dungeon', baseHeight: 1,
        rules: { gameMode: 'survival', mission: 'Find 4 crystals and escape the monster maze!', collectType: 'gem', collectTarget: 4, hearts: 6 } });
      addMaze(world,2,2,19,19,'stone',seed);
      addEntity(world,'spawn',2.5,3.5);
      addEntity(world,'goal',20.5,19.5);
      [[5.5,5.5],[17.5,5.5],[5.5,17.5],[17.5,17.5]].forEach(([x,y])=>addEntity(world,'gem',x,y));
      [[10.5,5.5],[14.5,10.5],[8.5,14.5],[17.5,14.5]].forEach(([x,y],i)=>addEntity(world,i%2?'robot':'slime',x,y));
      addEntity(world,'checkpoint',11.5,11.5);
      return world;
    }

    if (templateId === 'spaceBase') {
      world = createBaseWorld({ name: 'Moon Base Mission', template: templateId, size: 22, theme: 'space', baseBlock: 'stone', baseHeight: 2,
        rules: { mission: 'Collect 4 power crystals and repair the star portal!', collectType: 'gem', collectTarget: 4 } });
      for (let i = 0; i < 12; i++) addLake(world,Math.floor(random()*20)+1,Math.floor(random()*20)+1,random()*1.4+.5,'stone');
      addRect(world,7,7,14,14,3,'metal',true);
      addRect(world,9,9,12,12,3,'crystal',false);
      addPath(world,[[2,18],[7,14],[10,10],[15,6],[19,3]],1,'metal');
      addEntity(world,'spawn',2.5,18.5);
      addEntity(world,'goal',11.5,10.5,{ name:'Star Portal' });
      addEntity(world,'friend',7.5,14.5,{ name:'Nova', dialogue:'The portal needs four power crystals. Watch out for the guard robots!' });
      [[4.5,4.5],[18.5,4.5],[4.5,17.5],[18.5,17.5]].forEach(([x,y])=>addEntity(world,'gem',x,y));
      addEntity(world,'robot',15.5,11.5);
      addEntity(world,'robot',9.5,5.5);
      return world;
    }

    if (templateId === 'candyRace') {
      world = createBaseWorld({ name: 'Candy Dash', template: templateId, size: 24, theme: 'candy', baseHeight: 1,
        rules: { gameMode: 'obby', mission: 'Race through Candy Land and reach the giant lollipop!', collectTarget: 0, timeLimit: 90 } });
      carveCircle(world,3,20,2.5,2,'candy','candy');
      const course = [[6,18,3],[9,15,4],[12,18,3],[15,15,5],[18,12,4],[15,9,3],[12,6,5],[8,5,4],[4,3,3]];
      course.forEach(([x,y,h],i)=>{
        carveCircle(world,x,y,1.8,h,i%2?'candy':'cloud',i%2?'candy':'cloud');
        if(i===2||i===5)addEntity(world,'checkpoint',x+.5,y+.5);
        if(i===1||i===4||i===7)addEntity(world,'jumpPad',x+.5,y+.5);
        if(i%2===0)addEntity(world,'coin',x+.5,y+.5);
      });
      addEntity(world,'spawn',3.5,20.5);
      addEntity(world,'goal',4.5,3.5,{name:'Giant Lollipop'});
      return world;
    }

    return generateTemplate('blank', seed);
  }

  // ---------------------------------------------------------------------------
  // World validation, history, persistence and friendly feedback
  // ---------------------------------------------------------------------------

  function normaliseWorld(input) {
    if (!input || typeof input !== 'object') throw new Error('That file does not contain a SparkForge world.');
    const source = deepClone(input);
    const size = clamp(Math.round(Number(source.size) || 20), 10, MAX_WORLD_SIZE);
    const world = createBaseWorld({
      id: typeof source.id === 'string' ? source.id : uid('world'),
      name: String(source.name || 'Imported World').slice(0, 40),
      author: String(source.author || 'Little Builder').slice(0, 32),
      createdAt: source.createdAt || nowIso(),
      size,
      theme: THEMES[source.theme] ? source.theme : 'meadow',
      weather: String(source.weather || '').slice(0, 24),
      timeOfDay: clamp(Number(source.timeOfDay ?? .25), 0, 1),
      avatar: source.avatar,
      rules: source.rules,
      story: source.story,
      coverArt: typeof source.coverArt === 'string' && source.coverArt.startsWith('data:image/') ? source.coverArt : null,
      template: source.metadata?.template || 'imported'
    });

    if (Array.isArray(source.blocks)) {
      for (let i = 0; i < size * size; i++) {
        const raw = Array.isArray(source.blocks[i]) ? source.blocks[i] : [];
        world.blocks[i] = raw.slice(0, MAX_HEIGHT).filter(block => BLOCKS[block] && block !== 'void');
      }
    }

    world.entities = Array.isArray(source.entities) ? source.entities.slice(0, 350).flatMap(raw => {
      if (!raw || !ENTITY_TYPES[raw.type]) return [];
      const x = clamp(Number(raw.x) || .5, .15, size - .15);
      const y = clamp(Number(raw.y) || .5, .15, size - .15);
      return [{
        id: typeof raw.id === 'string' ? raw.id : uid('entity'),
        type: raw.type,
        x, y,
        name: String(raw.name || ENTITY_TYPES[raw.type].name).slice(0, 40),
        dialogue: String(raw.dialogue || '').slice(0, 500),
        message: String(raw.message || '').slice(0, 500),
        colour: /^#[0-9a-f]{6}$/i.test(raw.colour || '') ? raw.colour : undefined,
        reward: ENTITY_TYPES[raw.reward] ? raw.reward : (['star','coin','gem','key'].includes(raw.reward) ? raw.reward : undefined),
        link: String(raw.link || '').slice(0, 30),
        locked: raw.locked !== false,
        speed: clamp(Number(raw.speed) || 1, .2, 3),
        range: clamp(Number(raw.range) || 4, 1, 12),
        patrol: Array.isArray(raw.patrol) ? raw.patrol.slice(0, 12) : undefined
      }];
    }) : [];

    const uniqueSeen = new Set();
    world.entities = world.entities.filter(entity => {
      if (!ENTITY_TYPES[entity.type].unique) return true;
      if (uniqueSeen.has(entity.type)) return false;
      uniqueSeen.add(entity.type);
      return true;
    });

    world.behaviours = Array.isArray(source.behaviours) ? source.behaviours.slice(0, 40).map(raw => ({
      id: typeof raw?.id === 'string' ? raw.id : uid('rule'),
      trigger: ['collect','touch','talk','timer','start','allPets'].includes(raw?.trigger) ? raw.trigger : 'collect',
      subject: String(raw?.subject || 'star').slice(0, 30),
      action: ['message','openDoor','spawn','win','weather','give'].includes(raw?.action) ? raw.action : 'message',
      value: String(raw?.value || 'Great job!').slice(0, 250),
      once: raw?.once !== false
    })) : [];

    world.format = 'SparkForgeWorld';
    world.version = 2;
    world.appVersion = APP_VERSION;
    world.updatedAt = nowIso();
    return world;
  }

  function ensureEssentialEntities(world) {
    if (!world.entities.some(entity => entity.type === 'spawn')) addEntity(world, 'spawn', 2.5, world.size - 3.5);
    if (world.rules.mustReachGoal && !world.entities.some(entity => entity.type === 'goal')) addEntity(world, 'goal', world.size - 3.5, 2.5);
  }

  function snapshotWorld() {
    return deepClone(state.world);
  }

  function updateHistoryButtons() {
    if (!dom.undoButton) return;
    dom.undoButton.disabled = state.undo.length === 0 || Boolean(state.play);
    dom.redoButton.disabled = state.redo.length === 0 || Boolean(state.play);
  }

  function commitHistory(before, label = 'Change world') {
    if (!before || JSON.stringify(before) === JSON.stringify(state.world)) return false;
    state.undo.push({ world: before, label });
    if (state.undo.length > 40) state.undo.shift();
    state.redo.length = 0;
    markDirty();
    updateHistoryButtons();
    return true;
  }

  function performWorldChange(label, callback) {
    if (!state.world || state.play) return false;
    const before = snapshotWorld();
    callback();
    state.world.updatedAt = nowIso();
    const changed = commitHistory(before, label);
    if (changed) {
      renderActivePanel();
      renderInspector();
    }
    return changed;
  }

  function undo() {
    if (!state.undo.length || state.play) return;
    const item = state.undo.pop();
    state.redo.push({ world: snapshotWorld(), label: item.label });
    state.world = normaliseWorld(item.world);
    state.selectedEntityId = null;
    state.selectedCell = null;
    markDirty();
    refreshAllUi();
    toast(`Undid: ${item.label}`, '↶');
  }

  function redo() {
    if (!state.redo.length || state.play) return;
    const item = state.redo.pop();
    state.undo.push({ world: snapshotWorld(), label: item.label });
    state.world = normaliseWorld(item.world);
    state.selectedEntityId = null;
    state.selectedCell = null;
    markDirty();
    refreshAllUi();
    toast(`Redid: ${item.label}`, '↷');
  }

  let saveTimer = 0;
  function markDirty() {
    if (!state.world) return;
    state.dirty = true;
    if (dom.saveState) {
      dom.saveState.textContent = 'Saving…';
      dom.saveState.className = 'save-state saving';
    }
    clearTimeout(saveTimer);
    saveTimer = window.setTimeout(() => saveCurrentWorld(false), 650);
  }

  function localWorlds() {
    const items = safeStorageGet(WORLDS_KEY, []);
    return Array.isArray(items) ? items : [];
  }

  function saveCurrentWorld(showToast = true) {
    if (!state.world) return false;
    state.world.name = String(dom.projectTitle?.value || state.world.name || 'My World').trim().slice(0, 40) || 'My World';
    state.world.updatedAt = nowIso();
    const clean = normaliseWorld(state.world);
    state.world = clean;
    const savedCurrent = safeStorageSet(STORAGE_KEY, clean);
    const library = localWorlds();
    const summary = {
      id: clean.id,
      name: clean.name,
      updatedAt: clean.updatedAt,
      theme: clean.theme,
      coverArt: clean.coverArt || null,
      world: clean
    };
    const at = library.findIndex(item => item?.id === clean.id);
    if (at >= 0) library[at] = summary; else library.unshift(summary);
    library.sort((a,b) => String(b.updatedAt).localeCompare(String(a.updatedAt)));
    const savedLibrary = safeStorageSet(WORLDS_KEY, library.slice(0, 24));
    state.dirty = !(savedCurrent && savedLibrary);
    if (dom.saveState) {
      dom.saveState.textContent = savedCurrent ? 'Saved on this device' : 'Browser storage is full';
      dom.saveState.className = `save-state${savedCurrent ? '' : ' saving'}`;
    }
    updateWelcomeContinue();
    if (showToast) toast(savedCurrent ? 'World saved on this device.' : 'Could not save. Export the world instead.', savedCurrent ? '💾' : '⚠️');
    return savedCurrent;
  }

  async function saveToCloud(showToast = true) {
    if (!state.firebase.bridge || !state.firebase.user) {
      openParentSetup('cloud');
      return false;
    }
    saveCurrentWorld(false);
    try {
      setSaveState('Saving privately to Google…', 'saving');
      await state.firebase.bridge.saveWorld(state.world);
      setSaveState('Private cloud save complete', 'cloud');
      if (showToast) toast('Saved privately to your Google account.', '☁️');
      return true;
    } catch (error) {
      setSaveState('Cloud save failed; device copy is safe', 'saving');
      toast(readableError(error), '⚠️');
      return false;
    }
  }

  function setSaveState(text, kind = '') {
    if (!dom.saveState) return;
    dom.saveState.textContent = text;
    dom.saveState.className = `save-state ${kind}`.trim();
  }

  function deleteLocalWorld(id) {
    const worlds = localWorlds().filter(item => item?.id !== id);
    safeStorageSet(WORLDS_KEY, worlds);
    renderActivePanel();
    updateWelcomeContinue();
    toast('World removed from this device.', '🗑️');
  }

  function loadWorld(world, options = {}) {
    try {
      state.world = normaliseWorld(world);
      ensureEssentialEntities(state.world);
      state.undo.length = 0;
      state.redo.length = 0;
      state.selectedEntityId = null;
      state.selectedCell = null;
      state.play = null;
      if (dom.projectTitle) dom.projectTitle.value = state.world.name;
      fitCamera();
      refreshAllUi();
      if (options.save !== false) saveCurrentWorld(false);
      if (options.closeWelcome !== false) closeWelcome();
      if (options.toast) toast(options.toast, '🌍');
      return true;
    } catch (error) {
      toast(readableError(error), '⚠️');
      return false;
    }
  }

  function newWorldFromTemplate(templateId) {
    const seed = `${templateId}-${Date.now()}`;
    const world = generateTemplate(templateId, seed);
    loadWorld(world, { toast: `${world.name} is ready to remix!` });
  }

  function readableError(error) {
    const message = String(error?.message || error || 'Something went wrong.');
    if (/popup-closed/i.test(message)) return 'Google sign-in was closed before it finished.';
    if (/popup-blocked/i.test(message)) return 'The browser blocked the Google sign-in window.';
    if (/network/i.test(message)) return 'Could not reach Google. Check the internet connection.';
    if (/permission-denied/i.test(message)) return 'Google cloud access was denied. Check the Firebase rules.';
    if (/billing/i.test(message)) return 'This AI image feature needs Firebase Blaze billing enabled by the parent.';
    return message.replace(/^Firebase:\s*/i, '').slice(0, 240);
  }

  function toast(message, icon = '✨', timeout = 3300) {
    if (!dom.toastStack) return;
    const item = document.createElement('div');
    item.className = 'toast';
    item.innerHTML = `<span>${escapeHtml(icon)}</span><div>${escapeHtml(message)}</div>`;
    dom.toastStack.appendChild(item);
    requestAnimationFrame(() => item.classList.add('show'));
    setTimeout(() => {
      item.classList.remove('show');
      setTimeout(() => item.remove(), 220);
    }, timeout);
  }

  function beep(kind = 'click') {
    if (!state.sound) return;
    try {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      state.audioContext ||= new AudioCtx();
      const ctx = state.audioContext;
      const oscillator = ctx.createOscillator();
      const gain = ctx.createGain();
      const presets = {
        click: [320, .035, 'sine'], place: [430, .055, 'square'], collect: [790, .11, 'sine'],
        jump: [360, .10, 'triangle'], hurt: [115, .16, 'sawtooth'], win: [620, .32, 'triangle'], ai: [520, .20, 'sine']
      };
      const [frequency, length, type] = presets[kind] || presets.click;
      oscillator.type = type;
      oscillator.frequency.setValueAtTime(frequency, ctx.currentTime);
      if (kind === 'collect' || kind === 'win') oscillator.frequency.exponentialRampToValueAtTime(frequency * 1.55, ctx.currentTime + length);
      if (kind === 'jump') oscillator.frequency.exponentialRampToValueAtTime(frequency * 1.8, ctx.currentTime + length);
      gain.gain.setValueAtTime(.0001, ctx.currentTime);
      gain.gain.exponentialRampToValueAtTime(.07, ctx.currentTime + .01);
      gain.gain.exponentialRampToValueAtTime(.0001, ctx.currentTime + length);
      oscillator.connect(gain).connect(ctx.destination);
      oscillator.start(); oscillator.stop(ctx.currentTime + length + .02);
    } catch { /* Sound is optional. */ }
  }

  function burst(x, y, emoji = '✨', count = 9) {
    for (let i = 0; i < count; i++) {
      const angle = Math.random() * Math.PI * 2;
      const speed = 18 + Math.random() * 45;
      state.particles.push({ x, y, vx: Math.cos(angle) * speed, vy: Math.sin(angle) * speed - 30, life: .6 + Math.random() * .45, emoji, size: 11 + Math.random() * 8 });
    }
  }

  function updateParticles(dt) {
    for (const particle of state.particles) {
      particle.life -= dt;
      particle.x += particle.vx * dt;
      particle.y += particle.vy * dt;
      particle.vy += 65 * dt;
    }
    state.particles = state.particles.filter(particle => particle.life > 0);
  }

  // ---------------------------------------------------------------------------
  // Isometric canvas renderer
  // ---------------------------------------------------------------------------

  function rotatePoint(x, y, size = state.world?.size || 20) {
    switch ((state.camera.rotation % 4 + 4) % 4) {
      case 1: return { x: y, y: size - x };
      case 2: return { x: size - x, y: size - y };
      case 3: return { x: size - y, y: x };
      default: return { x, y };
    }
  }

  function projectPoint(x, y, z = 0) {
    const rotated = rotatePoint(x, y);
    const zoom = state.camera.zoom;
    return {
      x: (rotated.x - rotated.y) * state.canvas.tileW * .5 * zoom + state.camera.offsetX,
      y: (rotated.x + rotated.y) * state.canvas.tileH * .5 * zoom - z * state.canvas.blockH * zoom + state.camera.offsetY
    };
  }

  function cellDepth(x, y) {
    const p = rotatePoint(x + .5, y + .5);
    return p.x + p.y;
  }

  function polygon(ctx, points, fill, stroke = null, lineWidth = 1) {
    if (!points.length) return;
    ctx.beginPath();
    ctx.moveTo(points[0].x, points[0].y);
    for (let i = 1; i < points.length; i++) ctx.lineTo(points[i].x, points[i].y);
    ctx.closePath();
    if (fill) { ctx.fillStyle = fill; ctx.fill(); }
    if (stroke) { ctx.strokeStyle = stroke; ctx.lineWidth = lineWidth; ctx.stroke(); }
  }

  function tint(hex, amount) {
    const match = /^#([0-9a-f]{6})$/i.exec(hex || '');
    if (!match) return hex;
    const number = parseInt(match[1], 16);
    const r = clamp((number >> 16) + amount, 0, 255);
    const g = clamp(((number >> 8) & 255) + amount, 0, 255);
    const b = clamp((number & 255) + amount, 0, 255);
    return `rgb(${r},${g},${b})`;
  }

  function getViewFaceDirections() {
    // Original-world neighbours that sit in front of the two visible faces.
    switch ((state.camera.rotation % 4 + 4) % 4) {
      case 1: return [{ dx: -1, dy: 0 }, { dx: 0, dy: 1 }];
      case 2: return [{ dx: 0, dy: -1 }, { dx: -1, dy: 0 }];
      case 3: return [{ dx: 1, dy: 0 }, { dx: 0, dy: -1 }];
      default: return [{ dx: 0, dy: 1 }, { dx: 1, dy: 0 }];
    }
  }

  function drawSky(ctx, width, height, time) {
    const theme = THEMES[state.world?.theme] || THEMES.meadow;
    const day = clamp(state.world?.timeOfDay ?? .25, 0, 1);
    const nightFactor = Math.max(0, Math.cos((day - .5) * Math.PI * 2) * -.5 + .2);
    const gradient = ctx.createLinearGradient(0, 0, 0, height);
    gradient.addColorStop(0, nightFactor > .45 ? '#11152f' : theme.skyTop);
    gradient.addColorStop(.7, nightFactor > .45 ? '#34355f' : theme.skyBottom);
    gradient.addColorStop(1, nightFactor > .45 ? '#262845' : theme.horizon);
    ctx.fillStyle = gradient;
    ctx.fillRect(0, 0, width, height);

    const sunX = width * (.16 + day * .68);
    const sunY = height * (.20 - Math.sin(day * Math.PI) * .10);
    ctx.save();
    ctx.globalAlpha = nightFactor > .45 ? .8 : .95;
    ctx.shadowColor = nightFactor > .45 ? '#cfd7ff' : theme.sun;
    ctx.shadowBlur = 28;
    ctx.fillStyle = nightFactor > .45 ? '#dbe2ff' : theme.sun;
    ctx.beginPath(); ctx.arc(sunX, sunY, nightFactor > .45 ? 15 : 22, 0, Math.PI * 2); ctx.fill();
    ctx.restore();

    if (theme.weather === 'stars' || nightFactor > .45) {
      ctx.fillStyle = 'rgba(255,255,255,.78)';
      const seed = seededRandom(`${state.world?.id}-sky`);
      for (let i = 0; i < 80; i++) {
        const x = seed() * width, y = seed() * height * .65;
        const pulse = .4 + .6 * Math.sin(time * .002 + i);
        ctx.globalAlpha = .25 + pulse * .7;
        ctx.fillRect(x, y, 1 + seed() * 1.5, 1 + seed() * 1.5);
      }
      ctx.globalAlpha = 1;
    }

    ctx.fillStyle = nightFactor > .45 ? 'rgba(16,18,40,.18)' : 'rgba(255,255,255,.13)';
    for (let i = 0; i < 7; i++) {
      const x = ((i * 241 + time * .003 * (i % 2 ? 1 : -1)) % (width + 250)) - 120;
      const y = 55 + (i % 4) * 46;
      ctx.beginPath();
      ctx.ellipse(x, y, 55, 13, 0, 0, Math.PI * 2);
      ctx.ellipse(x + 35, y - 5, 38, 16, 0, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  function drawWeather(ctx, width, height, time) {
    const weather = state.play?.tempWeather || state.world?.weather || THEMES[state.world?.theme]?.weather || 'clear';
    const seed = seededRandom(`${state.world?.id}-${weather}`);
    ctx.save();
    if (weather === 'snow') {
      ctx.fillStyle = 'rgba(255,255,255,.88)';
      for (let i = 0; i < 70; i++) {
        const speed = 15 + seed() * 25;
        const x = (seed() * width + Math.sin(time * .0007 + i) * 22 + width) % width;
        const y = (seed() * height + time * .001 * speed) % height;
        ctx.beginPath(); ctx.arc(x, y, 1.5 + seed() * 2.5, 0, Math.PI * 2); ctx.fill();
      }
    } else if (weather === 'rain') {
      ctx.strokeStyle = 'rgba(210,235,255,.52)'; ctx.lineWidth = 1.3;
      for (let i = 0; i < 85; i++) {
        const x = (seed() * width + time * .015) % (width + 60) - 30;
        const y = (seed() * height + time * .09) % height;
        ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x - 7, y + 15); ctx.stroke();
      }
    } else if (['sparkles','fireflies','dust','ash'].includes(weather)) {
      const colours = { sparkles:'#fff5bf', fireflies:'#e5ff78', dust:'#e4d9bf', ash:'#d7bbb2' };
      ctx.fillStyle = colours[weather];
      for (let i = 0; i < 45; i++) {
        const x = (seed() * width + Math.sin(time * .0008 + i * 2) * 24 + width) % width;
        const y = (seed() * height + (weather === 'ash' ? time * .012 : -time * .006)) % height;
        ctx.globalAlpha = .2 + .65 * (0.5 + .5 * Math.sin(time * .003 + i));
        ctx.beginPath(); ctx.arc(x, y, 1 + seed() * 2, 0, Math.PI * 2); ctx.fill();
      }
    }
    ctx.restore();
  }

  function drawColumn(ctx, x, y, column, time) {
    const height = column.length;
    if (!height) return;
    const zoom = state.camera.zoom;
    const topZ = height;
    const p00 = projectPoint(x, y, topZ);
    const p10 = projectPoint(x + 1, y, topZ);
    const p11 = projectPoint(x + 1, y + 1, topZ);
    const p01 = projectPoint(x, y + 1, topZ);
    const ground00 = projectPoint(x, y, 0);
    const ground10 = projectPoint(x + 1, y, 0);
    const ground11 = projectPoint(x + 1, y + 1, 0);
    const ground01 = projectPoint(x, y + 1, 0);

    const topId = column[height - 1];
    const topDef = BLOCKS[topId] || BLOCKS.grass;
    const faceDef = BLOCKS[column[Math.max(0, height - 2)]] || topDef;
    const wave = topDef.animated ? Math.sin(time * .004 + x * .9 + y * 1.1) * 7 : 0;

    // Full side faces are deliberately drawn. Back-to-front column sorting lets
    // neighbouring columns hide them, while cliffs and holes remain visible.
    const [frontA, frontB] = getViewFaceDirections();
    const neighbourA = columnHeight(state.world, x + frontA.dx, y + frontA.dy);
    const neighbourB = columnHeight(state.world, x + frontB.dx, y + frontB.dy);
    const bottomA = Math.min(height, neighbourA);
    const bottomB = Math.min(height, neighbourB);

    if (height > bottomA) {
      // The p01/p11 edge is the screen-left face in the unrotated projection.
      const low01 = projectPoint(x, y + 1, bottomA);
      const low11 = projectPoint(x + 1, y + 1, bottomA);
      polygon(ctx, [p01,p11,low11,low01], tint(faceDef.left, Math.round(wave)), 'rgba(20,30,40,.11)', Math.max(.5, zoom));
    }
    if (height > bottomB) {
      const low10 = projectPoint(x + 1, y, bottomB);
      const low11 = projectPoint(x + 1, y + 1, bottomB);
      polygon(ctx, [p10,p11,low11,low10], tint(faceDef.right, Math.round(wave * .7)), 'rgba(20,30,40,.12)', Math.max(.5, zoom));
    }

    polygon(ctx, [p00,p10,p11,p01], tint(topDef.top, Math.round(wave)), 'rgba(30,36,55,.16)', Math.max(.6, zoom));

    // Block detail makes the world feel constructed rather than flat painted tiles.
    ctx.save();
    ctx.globalAlpha = .19;
    ctx.fillStyle = topId === 'grass' ? '#eaffbf' : topId === 'stone' ? '#ffffff' : '#3d3156';
    if (topId === 'grass' || topId === 'sand' || topId === 'stone' || topId === 'snow') {
      const center = projectPoint(x + .5, y + .5, topZ + .015);
      const r = Math.max(1, 2.2 * zoom);
      ctx.beginPath(); ctx.arc(center.x - 7 * zoom, center.y, r, 0, Math.PI * 2); ctx.fill();
      ctx.beginPath(); ctx.arc(center.x + 9 * zoom, center.y + 2 * zoom, r * .7, 0, Math.PI * 2); ctx.fill();
    }
    if (topId === 'brick' || topId === 'metal') {
      ctx.strokeStyle = 'rgba(255,255,255,.28)'; ctx.lineWidth = Math.max(.6, zoom);
      ctx.beginPath(); ctx.moveTo(lerp(p00.x,p01.x,.48),lerp(p00.y,p01.y,.48)); ctx.lineTo(lerp(p10.x,p11.x,.48),lerp(p10.y,p11.y,.48)); ctx.stroke();
    }
    ctx.restore();

    state.canvas.pickTiles.push({ x, y, z: height, points: [p00,p10,p11,p01], center: projectPoint(x+.5,y+.5,height), depth: cellDepth(x,y) });
  }

  function drawShadow(ctx, point, radius = 13, alpha = .18) {
    ctx.save();
    ctx.fillStyle = `rgba(18,20,36,${alpha})`;
    ctx.beginPath(); ctx.ellipse(point.x, point.y + 4, radius * state.camera.zoom, radius * .38 * state.camera.zoom, 0, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
  }

  function drawBlockPerson(ctx, point, avatar, scale = 1, moving = 0, facing = 1) {
    const z = state.camera.zoom * scale;
    const bob = Math.sin(moving) * 2.2 * z;
    const head = 18 * z, bodyW = 19 * z, bodyH = 22 * z;
    ctx.save();
    ctx.translate(point.x, point.y - bob);
    ctx.lineJoin = 'round';
    drawShadow(ctx, { x:0,y:0 }, 14 * scale, .2);
    const legShift = Math.sin(moving) * 3.5 * z;
    ctx.fillStyle = avatar.trousers || '#33518f';
    ctx.fillRect(-8*z, -20*z + legShift, 7*z, 18*z);
    ctx.fillRect(1*z, -20*z - legShift, 7*z, 18*z);
    ctx.fillStyle = '#2e2c45';
    ctx.fillRect(-9*z, -4*z + legShift, 8*z, 4*z);
    ctx.fillRect(1*z, -4*z - legShift, 8*z, 4*z);
    ctx.fillStyle = avatar.shirt || '#6350e8';
    ctx.fillRect(-bodyW/2, -42*z, bodyW, bodyH);
    ctx.fillStyle = avatar.skin || '#f0b989';
    ctx.fillRect(-bodyW/2 - 5*z, -40*z, 5*z, 18*z);
    ctx.fillRect(bodyW/2, -40*z, 5*z, 18*z);
    ctx.fillRect(-head/2, -61*z, head, head);
    ctx.fillStyle = avatar.hair || '#5b3825';
    ctx.fillRect(-head/2, -64*z, head, 6*z);
    ctx.fillRect(facing > 0 ? -head/2 : head/2-3*z, -59*z, 3*z, 8*z);
    if (avatar.hat && avatar.hat !== 'none') {
      ctx.fillStyle = avatar.hat === 'crown' ? '#ffd447' : avatar.shirt || '#6350e8';
      if (avatar.hat === 'crown') {
        polygon(ctx,[{x:-9*z,y:-64*z},{x:-7*z,y:-73*z},{x:-2*z,y:-68*z},{x:3*z,y:-74*z},{x:8*z,y:-64*z}],ctx.fillStyle);
      } else {
        ctx.fillRect(-11*z,-68*z,22*z,5*z);
        ctx.fillRect(facing > 0 ? 2*z : -14*z,-64*z,12*z,3*z);
      }
    }
    ctx.fillStyle = '#2c2940';
    const eyeY = -53*z;
    ctx.fillRect(-5*z,eyeY,2.5*z,2.5*z); ctx.fillRect(3*z,eyeY,2.5*z,2.5*z);
    if (avatar.face !== 'serious') {
      ctx.strokeStyle = '#7b3d3c'; ctx.lineWidth = Math.max(1,1.2*z); ctx.beginPath();
      ctx.arc(0,-48*z,4*z,0.15,Math.PI-.15); ctx.stroke();
    }
    ctx.restore();
  }

  function entityRuntimePosition(entity) {
    if (!state.play) return entity;
    return state.play.entities.find(item => item.id === entity.id) || entity;
  }

  function drawEntity(ctx, entity, time) {
    if (state.play?.removed.has(entity.id)) return;
    const runtime = entityRuntimePosition(entity);
    const x = runtime.x, y = runtime.y;
    const height = columnHeight(state.world, clamp(Math.floor(x),0,state.world.size-1), clamp(Math.floor(y),0,state.world.size-1));
    const bob = Math.sin(time * .004 + (entity.id?.length || 0)) * 2.2 * state.camera.zoom;
    const point = projectPoint(x, y, height + (entity.type === 'bat' ? 1.2 : .08));
    const zoom = state.camera.zoom;
    const def = ENTITY_TYPES[entity.type];
    if (!def) return;

    ctx.save();
    ctx.translate(point.x, point.y + bob);
    ctx.textAlign = 'center'; ctx.textBaseline = 'bottom';
    const isSelected = !state.play && state.selectedEntityId === entity.id;
    if (isSelected) {
      ctx.strokeStyle = '#ffe45a'; ctx.lineWidth = Math.max(2, 3 * zoom); ctx.setLineDash([5*zoom,4*zoom]);
      ctx.beginPath(); ctx.ellipse(0, 3*zoom, 22*zoom, 11*zoom, 0, 0, Math.PI*2); ctx.stroke(); ctx.setLineDash([]);
    }
    drawShadow(ctx, {x:0,y:0}, entity.type === 'door' ? 17 : 12, entity.type === 'portal' ? .10 : .17);

    if (entity.type === 'friend') {
      drawBlockPerson(ctx, {x:0,y:0}, { skin:'#e5ad7e', shirt:'#ff7d57', trousers:'#495785', hair:'#704325', hat:'none', face:'smile' }, .78, 0, 1);
    } else if (entity.type === 'pet') {
      const c = runtime.colour || entity.colour || '#c98542';
      ctx.fillStyle = c; ctx.fillRect(-12*zoom,-18*zoom,24*zoom,13*zoom); ctx.fillRect(6*zoom,-28*zoom,14*zoom,15*zoom);
      ctx.fillStyle = tint(c,-28); polygon(ctx,[{x:7*zoom,y:-27*zoom},{x:8*zoom,y:-37*zoom},{x:13*zoom,y:-28*zoom}],ctx.fillStyle);
      polygon(ctx,[{x:17*zoom,y:-27*zoom},{x:21*zoom,y:-36*zoom},{x:21*zoom,y:-24*zoom}],ctx.fillStyle);
      ctx.fillRect(-10*zoom,-7*zoom,5*zoom,9*zoom); ctx.fillRect(5*zoom,-7*zoom,5*zoom,9*zoom);
      ctx.fillStyle='#28243d'; ctx.fillRect(14*zoom,-23*zoom,2.5*zoom,2.5*zoom);
      ctx.strokeStyle=c;ctx.lineWidth=4*zoom;ctx.beginPath();ctx.moveTo(-10*zoom,-15*zoom);ctx.quadraticCurveTo(-20*zoom,-25*zoom,-14*zoom,-29*zoom);ctx.stroke();
    } else if (entity.type === 'slime') {
      ctx.fillStyle='#62cf68';ctx.beginPath();ctx.arc(0,-12*zoom,15*zoom,Math.PI,0);ctx.lineTo(15*zoom,0);ctx.lineTo(-15*zoom,0);ctx.closePath();ctx.fill();
      ctx.fillStyle='#1f3a2d';ctx.fillRect(-7*zoom,-15*zoom,3*zoom,4*zoom);ctx.fillRect(5*zoom,-15*zoom,3*zoom,4*zoom);
    } else if (entity.type === 'robot') {
      ctx.fillStyle='#76899a';ctx.fillRect(-13*zoom,-29*zoom,26*zoom,20*zoom);ctx.fillRect(-10*zoom,-9*zoom,8*zoom,11*zoom);ctx.fillRect(2*zoom,-9*zoom,8*zoom,11*zoom);
      ctx.fillStyle='#c7e9f2';ctx.fillRect(-9*zoom,-25*zoom,18*zoom,9*zoom);ctx.fillStyle='#ff5d76';ctx.fillRect(-6*zoom,-22*zoom,3*zoom,3*zoom);ctx.fillRect(4*zoom,-22*zoom,3*zoom,3*zoom);
      ctx.strokeStyle='#76899a';ctx.lineWidth=2*zoom;ctx.beginPath();ctx.moveTo(0,-29*zoom);ctx.lineTo(0,-38*zoom);ctx.stroke();ctx.fillStyle='#ffd44e';ctx.beginPath();ctx.arc(0,-39*zoom,3*zoom,0,Math.PI*2);ctx.fill();
    } else if (entity.type === 'bat') {
      ctx.fillStyle='#554178';polygon(ctx,[{x:0,y:-8*zoom},{x:-25*zoom,y:-22*zoom},{x:-18*zoom,y:-5*zoom},{x:-7*zoom,y:-13*zoom}],ctx.fillStyle);
      polygon(ctx,[{x:0,y:-8*zoom},{x:25*zoom,y:-22*zoom},{x:18*zoom,y:-5*zoom},{x:7*zoom,y:-13*zoom}],ctx.fillStyle);
      ctx.beginPath();ctx.arc(0,-11*zoom,9*zoom,0,Math.PI*2);ctx.fill();ctx.fillStyle='#ffdf5e';ctx.fillRect(-5*zoom,-13*zoom,2*zoom,2*zoom);ctx.fillRect(3*zoom,-13*zoom,2*zoom,2*zoom);
    } else if (entity.type === 'door') {
      ctx.fillStyle = runtime.open ? 'rgba(117,80,45,.35)' : '#985d32';ctx.fillRect(-15*zoom,-48*zoom,30*zoom,48*zoom);ctx.fillStyle='#70401e';ctx.fillRect(-11*zoom,-43*zoom,22*zoom,43*zoom);ctx.fillStyle='#ffd550';ctx.beginPath();ctx.arc(7*zoom,-22*zoom,2.5*zoom,0,Math.PI*2);ctx.fill();
    } else if (entity.type === 'portal') {
      ctx.strokeStyle='#8e5aff';ctx.lineWidth=6*zoom;ctx.shadowColor='#b79cff';ctx.shadowBlur=18*zoom;ctx.beginPath();ctx.ellipse(0,-24*zoom,15*zoom,25*zoom,0,0,Math.PI*2);ctx.stroke();ctx.strokeStyle='#69e8ff';ctx.lineWidth=2*zoom;ctx.beginPath();ctx.ellipse(0,-24*zoom,9*zoom,19*zoom,time*.002,0,Math.PI*2);ctx.stroke();
    } else if (entity.type === 'chest') {
      ctx.fillStyle=runtime.open?'#a47645':'#9f632e';ctx.fillRect(-16*zoom,-17*zoom,32*zoom,17*zoom);ctx.fillStyle='#d69a3d';ctx.fillRect(-16*zoom,-22*zoom,32*zoom,8*zoom);ctx.fillStyle='#ffd44c';ctx.fillRect(-3*zoom,-17*zoom,6*zoom,8*zoom);
    } else if (entity.type === 'checkpoint') {
      ctx.fillStyle='#6248e9';ctx.fillRect(-2*zoom,-46*zoom,4*zoom,46*zoom);ctx.fillStyle='#ffda51';polygon(ctx,[{x:2*zoom,y:-45*zoom},{x:24*zoom,y:-38*zoom},{x:2*zoom,y:-30*zoom}],ctx.fillStyle);
    } else if (entity.type === 'goal') {
      ctx.fillStyle='#4f3b2b';ctx.fillRect(-2*zoom,-54*zoom,4*zoom,54*zoom);ctx.fillStyle='#ff4f66';polygon(ctx,[{x:2*zoom,y:-53*zoom},{x:29*zoom,y:-45*zoom},{x:2*zoom,y:-35*zoom}],ctx.fillStyle);
    } else if (entity.type === 'spawn') {
      ctx.strokeStyle='#35dd7a';ctx.lineWidth=4*zoom;ctx.globalAlpha=.82;ctx.beginPath();ctx.ellipse(0,0,17*zoom,8*zoom,0,0,Math.PI*2);ctx.stroke();ctx.globalAlpha=1;
    } else if (entity.type === 'jumpPad') {
      ctx.fillStyle='#9b62ff';polygon(ctx,[{x:0,y:-10*zoom},{x:18*zoom,y:0},{x:0,y:10*zoom},{x:-18*zoom,y:0}],ctx.fillStyle);ctx.fillStyle='#fff';ctx.font=`${15*zoom}px sans-serif`;ctx.fillText('↑',0,7*zoom);
    } else if (entity.type === 'spike') {
      ctx.fillStyle='#d8dfe8';for(let i=-2;i<=2;i++)polygon(ctx,[{x:i*7*zoom,y:0},{x:(i*7+4)*zoom,y:-22*zoom},{x:(i*7+7)*zoom,y:0}],ctx.fillStyle);
    } else if (entity.type === 'sign') {
      ctx.fillStyle='#79502f';ctx.fillRect(-2*zoom,-32*zoom,4*zoom,32*zoom);ctx.fillStyle='#c98c4d';ctx.fillRect(-18*zoom,-37*zoom,36*zoom,18*zoom);ctx.fillStyle='#4a2d19';ctx.font=`${13*zoom}px sans-serif`;ctx.fillText('!',0,-20*zoom);
    } else if (entity.type === 'tree') {
      ctx.fillStyle='#80502c';ctx.fillRect(-5*zoom,-42*zoom,10*zoom,42*zoom);ctx.fillStyle='#43a85c';ctx.beginPath();ctx.arc(0,-52*zoom,22*zoom,0,Math.PI*2);ctx.fill();ctx.fillStyle='#58c36d';ctx.beginPath();ctx.arc(-12*zoom,-55*zoom,11*zoom,0,Math.PI*2);ctx.fill();
    } else if (entity.type === 'flower') {
      ctx.font=`${29*zoom}px sans-serif`;ctx.fillText('🌼',0,2*zoom);
    } else if (entity.type === 'torch') {
      ctx.fillStyle='#6d4225';ctx.fillRect(-2*zoom,-28*zoom,4*zoom,28*zoom);ctx.fillStyle='#ff8a36';ctx.shadowColor='#ffb13b';ctx.shadowBlur=14*zoom;ctx.beginPath();ctx.arc(0,-31*zoom,7*zoom,0,Math.PI*2);ctx.fill();
    } else {
      const icon = def.icon;
      const pulse = 1 + Math.sin(time*.005 + x+y)*.08;
      ctx.font = `${Math.max(16, 28*zoom*pulse)}px system-ui, sans-serif`;
      ctx.shadowColor = def.collectible ? '#fff4a1' : 'transparent'; ctx.shadowBlur = def.collectible ? 12*zoom : 0;
      ctx.fillText(icon, 0, 1*zoom);
    }
    ctx.restore();

    state.canvas.pickEntities.push({ id: entity.id, x: point.x - 25*zoom, y: point.y - 62*zoom, width: 50*zoom, height: 68*zoom, depth: cellDepth(x,y)+.5 });
  }

  function drawPlayer(ctx, time) {
    if (!state.play) return;
    const player = state.play.player;
    const ground = sampledHeight(player.x, player.y);
    const point = projectPoint(player.x, player.y, ground + player.z + .08);
    drawBlockPerson(ctx, point, state.world.avatar, 1, player.walkPhase, player.facing);
    state.play.screenPlayer = point;
  }

  function drawParticles(ctx) {
    ctx.save(); ctx.textAlign='center';ctx.textBaseline='middle';
    for (const particle of state.particles) {
      ctx.globalAlpha = clamp(particle.life*1.5,0,1);
      ctx.font = `${particle.size}px system-ui`;
      ctx.fillText(particle.emoji,particle.x,particle.y);
    }
    ctx.restore();
  }

  function drawSelectionCell(ctx) {
    if (state.play || !state.selectedCell) return;
    const {x,y} = state.selectedCell;
    if (!inBounds(state.world,x,y)) return;
    const z = columnHeight(state.world,x,y)+.03;
    const points=[projectPoint(x,y,z),projectPoint(x+1,y,z),projectPoint(x+1,y+1,z),projectPoint(x,y+1,z)];
    ctx.save();ctx.strokeStyle='#fff25a';ctx.lineWidth=Math.max(2,3*state.camera.zoom);ctx.setLineDash([7*state.camera.zoom,4*state.camera.zoom]);polygon(ctx,points,null,ctx.strokeStyle,ctx.lineWidth);ctx.restore();
  }

  function drawWorldFrame(timestamp) {
    if (!dom.worldCanvas || !state.world) return;
    const ctx = dom.worldCanvas.getContext('2d');
    const width = state.canvas.width, height = state.canvas.height;
    ctx.setTransform(state.canvas.dpr,0,0,state.canvas.dpr,0,0);
    ctx.clearRect(0,0,width,height);
    drawSky(ctx,width,height,timestamp);
    state.canvas.pickTiles=[];state.canvas.pickEntities=[];

    const cells=[];
    for(let y=0;y<state.world.size;y++)for(let x=0;x<state.world.size;x++)cells.push({x,y,depth:cellDepth(x,y)});
    cells.sort((a,b)=>a.depth-b.depth || a.y-b.y || a.x-b.x);

    const entitiesByCell = new Map();
    for(const entity of state.world.entities){
      const runtime=entityRuntimePosition(entity);const key=`${Math.floor(runtime.x)},${Math.floor(runtime.y)}`;
      if(!entitiesByCell.has(key))entitiesByCell.set(key,[]);entitiesByCell.get(key).push(entity);
    }

    let playerDrawn=false;
    const playerDepth=state.play?cellDepth(state.play.player.x,state.play.player.y)+.55:Infinity;
    for(const cell of cells){
      drawColumn(ctx,cell.x,cell.y,getColumn(state.world,cell.x,cell.y),timestamp);
      const entityList=entitiesByCell.get(`${cell.x},${cell.y}`)||[];
      entityList.sort((a,b)=>(a.type==='bat'?1:0)-(b.type==='bat'?1:0));
      for(const entity of entityList)drawEntity(ctx,entity,timestamp);
      if(state.play&&!playerDrawn&&cell.depth>=playerDepth-.5){drawPlayer(ctx,timestamp);playerDrawn=true;}
    }
    if(state.play&&!playerDrawn)drawPlayer(ctx,timestamp);
    drawSelectionCell(ctx);
    drawWeather(ctx,width,height,timestamp);
    drawParticles(ctx);
  }

  function resizeCanvas() {
    if (!dom.worldCanvas) return;
    const rect=dom.worldCanvas.getBoundingClientRect();
    const dpr=clamp(window.devicePixelRatio||1,1,2);
    const width=Math.max(1,Math.round(rect.width));const height=Math.max(1,Math.round(rect.height));
    if(state.canvas.width===width&&state.canvas.height===height&&state.canvas.dpr===dpr)return;
    state.canvas.width=width;state.canvas.height=height;state.canvas.dpr=dpr;
    dom.worldCanvas.width=Math.round(width*dpr);dom.worldCanvas.height=Math.round(height*dpr);
  }

  function fitCamera() {
    if (!state.world || !dom.worldCanvas) return;
    resizeCanvas();
    const width=state.canvas.width||800,height=state.canvas.height||600;
    const size=state.world.size;
    const maxH=Math.max(3,...state.world.blocks.map(column=>column.length));
    const worldWidth=size*state.canvas.tileW;
    const worldHeight=size*state.canvas.tileH+maxH*state.canvas.blockH;
    state.camera.zoom=clamp(Math.min((width-80)/worldWidth,(height-80)/worldHeight),.34,1.45);
    state.camera.offsetX=width/2;
    state.camera.offsetY=height*.50-size*state.canvas.tileH*.5*state.camera.zoom+maxH*state.canvas.blockH*.32*state.camera.zoom;
  }

  function zoomCamera(amount, anchorX=state.canvas.width/2, anchorY=state.canvas.height/2) {
    const old=state.camera.zoom;const next=clamp(old*amount,.28,2.35);
    if(next===old)return;
    const ratio=next/old;
    state.camera.offsetX=anchorX+(state.camera.offsetX-anchorX)*ratio;
    state.camera.offsetY=anchorY+(state.camera.offsetY-anchorY)*ratio;
    state.camera.zoom=next;
  }

  function rotateCamera(direction) {
    state.camera.rotation=(state.camera.rotation+direction+4)%4;
    fitCamera();
    beep('click');
  }

  function pointInPolygon(x,y,points){
    let inside=false;
    for(let i=0,j=points.length-1;i<points.length;j=i++){
      const xi=points[i].x,yi=points[i].y,xj=points[j].x,yj=points[j].y;
      const intersect=((yi>y)!==(yj>y))&&(x<(xj-xi)*(y-yi)/(yj-yi||.00001)+xi);
      if(intersect)inside=!inside;
    }
    return inside;
  }

  function pickAt(x,y){
    const entities=[...state.canvas.pickEntities].sort((a,b)=>b.depth-a.depth);
    for(const entity of entities)if(x>=entity.x&&x<=entity.x+entity.width&&y>=entity.y&&y<=entity.y+entity.height)return{kind:'entity',id:entity.id};
    const tiles=[...state.canvas.pickTiles].sort((a,b)=>b.depth-a.depth);
    for(const tile of tiles)if(pointInPolygon(x,y,tile.points))return{kind:'cell',x:tile.x,y:tile.y,z:tile.z,center:tile.center};
    return null;
  }

  // ---------------------------------------------------------------------------
  // Kid-facing editor panels and inspector
  // ---------------------------------------------------------------------------

  const PANEL_INFO = {
    build: ['Build with blocks', 'Stack, paint or smash blocks. Drag across the world to work faster.'],
    things: ['Add game things', 'Drop in treasure, friends, pets, monsters, portals and obby parts.'],
    characters: ['Make your hero', 'Choose the hero colours and style. No drawing or modelling needed.'],
    rules: ['Make the game rules', 'Choose the quest, difficulty and what happens during the adventure.'],
    ai: ['AI Magic Builder', 'Describe a game idea out loud or by typing. AI turns it into a playable world.'],
    worlds: ['My worlds', 'Save, copy, import, export or privately sync worlds with a parent Google account.']
  };

  function setActiveTab(tab) {
    if (!PANEL_INFO[tab] || state.play) return;
    state.activeTab = tab;
    $$('.nav-tab').forEach(button => button.classList.toggle('active', button.dataset.tab === tab));
    renderActivePanel();
    beep('click');
  }

  function renderActivePanel() {
    if (!state.world || !dom.panelHeader || !dom.panelContent) return;
    const [title, subtitle] = PANEL_INFO[state.activeTab] || PANEL_INFO.build;
    dom.panelHeader.innerHTML = `<h2>${escapeHtml(title)}</h2><p>${escapeHtml(subtitle)}</p>`;
    switch (state.activeTab) {
      case 'things': renderThingsPanel(); break;
      case 'characters': renderCharactersPanel(); break;
      case 'rules': renderRulesPanel(); break;
      case 'ai': renderAiPanel(); break;
      case 'worlds': renderWorldsPanel(); break;
      default: renderBuildPanel();
    }
  }

  function toolButton(id, icon, name, help) {
    return `<button class="tool-button ${state.tool===id?'active':''}" data-tool="${id}" type="button"><span class="tool-icon">${icon}</span><span><strong>${escapeHtml(name)}</strong><small>${escapeHtml(help)}</small></span></button>`;
  }

  function renderBuildPanel() {
    dom.panelContent.innerHTML = `
      <div class="tool-grid">
        ${toolButton('add','➕','Stack','Add this block on top')}
        ${toolButton('dig','⛏️','Smash','Remove the top block')}
        ${toolButton('paint','🖌️','Paint','Change the top block')}
        ${toolButton('select','👆','Grab','Select or move things')}
      </div>
      <div class="section-label"><h3>Pick a block</h3><span>${Object.keys(BLOCKS).length-1} kinds</span></div>
      <div class="block-palette">
        ${Object.entries(BLOCKS).filter(([id])=>id!=='void').map(([id,block])=>`
          <button class="block-swatch ${state.selectedBlock===id?'active':''}" data-block="${id}" type="button" title="${escapeHtml(block.name)}">
            <span class="block-cube" style="--block-color:${block.top}"></span><small>${escapeHtml(block.name)}</small>
          </button>`).join('')}
      </div>
      <div class="range-row"><label><span>Brush size</span><b id="brushValue">${state.brushSize} × ${state.brushSize}</b></label><input id="brushSize" type="range" min="1" max="5" value="${state.brushSize}"></div>
      <div class="section-label"><h3>Quick building</h3><span>One tap</span></div>
      <div class="inline-actions"><button class="secondary-action" data-quick="hill" type="button">⛰️ Add hill</button><button class="secondary-action" data-quick="tree" type="button">🌳 Forest</button></div>
      <div class="inline-actions"><button class="secondary-action" data-quick="flatten" type="button">🟩 Flatten</button><button class="secondary-action" data-quick="lake" type="button">💧 Add lake</button></div>
      <div class="section-label"><h3>World look</h3></div>
      <label class="form-field"><span>World style</span><select id="themeSelect">${Object.entries(THEMES).map(([id,item])=>`<option value="${id}" ${state.world.theme===id?'selected':''}>${escapeHtml(item.name)}</option>`).join('')}</select></label>
      <label class="form-field"><span>Weather</span><select id="weatherSelect">${['clear','rain','snow','sparkles','fireflies','dust','ash','stars','clouds'].map(id=>`<option value="${id}" ${state.world.weather===id?'selected':''}>${id[0].toUpperCase()+id.slice(1)}</option>`).join('')}</select></label>
      <div class="range-row"><label><span>Time of day</span><b>${timeLabel(state.world.timeOfDay)}</b></label><input id="timeOfDay" type="range" min="0" max="1" step="0.01" value="${state.world.timeOfDay}"></div>
      <button id="resizeWorldButton" class="secondary-action" type="button">↔ Resize this world</button>
    `;
    $$('[data-tool]',dom.panelContent).forEach(button=>button.addEventListener('click',()=>{state.tool=button.dataset.tool;renderActivePanel();updateStageHint();}));
    $$('[data-block]',dom.panelContent).forEach(button=>button.addEventListener('click',()=>{state.selectedBlock=button.dataset.block;if(state.tool==='select'||state.tool==='dig')state.tool='add';renderActivePanel();updateStageHint();beep('click');}));
    $('#brushSize',dom.panelContent)?.addEventListener('input',event=>{state.brushSize=Number(event.target.value);$('#brushValue',dom.panelContent).textContent=`${state.brushSize} × ${state.brushSize}`;});
    $$('[data-quick]',dom.panelContent).forEach(button=>button.addEventListener('click',()=>quickBuild(button.dataset.quick)));
    $('#themeSelect',dom.panelContent)?.addEventListener('change',event=>performWorldChange('Change world style',()=>{state.world.theme=event.target.value;state.world.weather=THEMES[event.target.value].weather;}));
    $('#weatherSelect',dom.panelContent)?.addEventListener('change',event=>performWorldChange('Change weather',()=>state.world.weather=event.target.value));
    $('#timeOfDay',dom.panelContent)?.addEventListener('change',event=>performWorldChange('Change time of day',()=>state.world.timeOfDay=Number(event.target.value)));
    $('#timeOfDay',dom.panelContent)?.addEventListener('input',event=>{state.world.timeOfDay=Number(event.target.value);event.target.previousElementSibling.querySelector('b').textContent=timeLabel(state.world.timeOfDay);markDirty();});
    $('#resizeWorldButton',dom.panelContent)?.addEventListener('click',openResizeWorld);
  }

  function timeLabel(value) {
    const hour=Math.round(clamp(Number(value),0,1)*24)%24;
    if(hour<5)return'Night';if(hour<8)return'Sunrise';if(hour<17)return'Day';if(hour<20)return'Sunset';return'Night';
  }

  function quickBuild(type) {
    const cx=state.selectedCell?.x??Math.floor(state.world.size/2);const cy=state.selectedCell?.y??Math.floor(state.world.size/2);
    performWorldChange(`Quick ${type}`,()=>{
      if(type==='hill')addHill(state.world,cx,cy,4,3,state.selectedBlock);
      if(type==='lake')addLake(state.world,cx,cy,3,'water');
      if(type==='tree')for(let i=0;i<14;i++){const a=Math.random()*Math.PI*2,r=2+Math.random()*6;plantTree(state.world,Math.round(cx+Math.cos(a)*r),Math.round(cy+Math.sin(a)*r),3+Math.floor(Math.random()*2));}
      if(type==='flatten')for(let y=0;y<state.world.size;y++)for(let x=0;x<state.world.size;x++)setHeight(state.world,x,y,2,state.selectedBlock,state.selectedBlock==='grass'?'dirt':state.selectedBlock);
    });
    toast(type==='flatten'?'World flattened!':'Added it near the selected block.','🧱');
  }

  function renderThingsPanel() {
    const groups=[...new Set(Object.values(ENTITY_TYPES).map(item=>item.group))];
    dom.panelContent.innerHTML = `
      <div class="notice"><strong>Drop mode:</strong> Pick something, then tap a block. You can move it later with Grab.</div>
      ${groups.map(group=>`<div class="section-label"><h3>${escapeHtml(group)}</h3></div><div class="object-grid">
        ${Object.entries(ENTITY_TYPES).filter(([,item])=>item.group===group).map(([id,item])=>`<button class="object-card ${state.selectedEntityType===id?'active':''}" data-entity-type="${id}" type="button"><span class="object-icon">${item.icon}</span><strong>${escapeHtml(item.name)}</strong><small>${escapeHtml(item.hint)}</small></button>`).join('')}
      </div>`).join('')}
    `;
    $$('[data-entity-type]',dom.panelContent).forEach(button=>button.addEventListener('click',()=>{
      state.selectedEntityType=button.dataset.entityType;state.tool='place';renderActivePanel();updateStageHint();beep('click');
    }));
  }

  const AVATAR_COLOURS=['#6350e8','#ff5f7e','#ff9c3f','#2fbf76','#32a9d8','#33518f','#29283e','#f0b989','#8b5a3c','#f7d05c','#8a63b8','#e7eef6','#6f4430','#c47a52'];
  function renderCharactersPanel() {
    const avatar=state.world.avatar;
    dom.panelContent.innerHTML=`
      <div class="avatar-preview"><canvas id="avatarPreview" class="avatar-canvas" width="300" height="340"></canvas></div>
      ${avatarColourSection('Shirt colour','shirt',avatar.shirt)}
      ${avatarColourSection('Trousers','trousers',avatar.trousers)}
      ${avatarColourSection('Hair','hair',avatar.hair)}
      ${avatarColourSection('Skin','skin',avatar.skin)}
      <label class="form-field"><span>Hat</span><select data-avatar="hat"><option value="cap" ${avatar.hat==='cap'?'selected':''}>Builder cap</option><option value="crown" ${avatar.hat==='crown'?'selected':''}>Adventure crown</option><option value="none" ${avatar.hat==='none'?'selected':''}>No hat</option></select></label>
      <label class="form-field"><span>Face</span><select data-avatar="face"><option value="smile" ${avatar.face==='smile'?'selected':''}>Big smile</option><option value="serious" ${avatar.face==='serious'?'selected':''}>Brave face</option></select></label>
      <button id="randomHeroButton" class="rainbow-action" type="button">🎲 Surprise hero</button>
    `;
    drawAvatarPreview();
    $$('[data-avatar-colour]',dom.panelContent).forEach(button=>button.addEventListener('click',()=>performWorldChange('Change hero',()=>state.world.avatar[button.dataset.avatarColour]=button.dataset.colour)));
    $$('[data-avatar]',dom.panelContent).forEach(input=>input.addEventListener('change',()=>performWorldChange('Change hero',()=>state.world.avatar[input.dataset.avatar]=input.value)));
    $('#randomHeroButton',dom.panelContent)?.addEventListener('click',()=>performWorldChange('Surprise hero',()=>{
      const pick=()=>AVATAR_COLOURS[Math.floor(Math.random()*AVATAR_COLOURS.length)];
      state.world.avatar.shirt=pick();state.world.avatar.trousers=pick();state.world.avatar.hair=pick();state.world.avatar.hat=['cap','crown','none'][Math.floor(Math.random()*3)];
    }));
  }

  function avatarColourSection(title,key,current){
    return `<div class="section-label"><h3>${escapeHtml(title)}</h3></div><div class="color-grid">${AVATAR_COLOURS.map(colour=>`<button class="color-dot ${current===colour?'active':''}" style="--color:${colour}" data-avatar-colour="${key}" data-colour="${colour}" type="button" aria-label="${title} ${colour}"></button>`).join('')}</div>`;
  }

  function drawAvatarPreview(){
    const canvas=$('#avatarPreview',dom.panelContent);if(!canvas)return;const ctx=canvas.getContext('2d');ctx.clearRect(0,0,canvas.width,canvas.height);
    ctx.save();ctx.translate(150,300);const old=state.camera.zoom;state.camera.zoom=2.25;drawBlockPerson(ctx,{x:0,y:0},state.world.avatar,1,0,1);state.camera.zoom=old;ctx.restore();
  }

  function renderRulesPanel() {
    const rules=state.world.rules;
    const modes=[['adventure','🗺️','Adventure','Explore, collect and finish a quest'],['obby','☁️','Obby','Jump through checkpoints'],['survival','👾','Monster Escape','Avoid enemies and find the exit'],['sandbox','🧱','Sandbox','Play and build freely']];
    dom.panelContent.innerHTML=`
      <div class="mode-grid">${modes.map(([id,icon,name,help])=>`<button class="choice-card ${rules.gameMode===id?'active':''}" data-mode="${id}" type="button"><span>${icon}</span><strong>${name}</strong><small>${help}</small></button>`).join('')}</div>
      <label class="form-field"><span>Quest shown to the player</span><textarea id="missionInput" maxlength="180">${escapeHtml(rules.mission)}</textarea></label>
      <div class="section-label"><h3>Winning</h3></div>
      <label class="form-field"><span>Treasure to collect</span><select id="collectType"><option value="none" ${rules.collectTarget===0?'selected':''}>Nothing required</option>${['star','coin','gem','key'].map(id=>`<option value="${id}" ${rules.collectType===id&&rules.collectTarget>0?'selected':''}>${ENTITY_TYPES[id].icon} ${ENTITY_TYPES[id].name}</option>`).join('')}</select></label>
      <div class="range-row"><label><span>How many?</span><b id="targetValue">${rules.collectTarget}</b></label><input id="collectTarget" type="range" min="0" max="20" value="${rules.collectTarget}"></div>
      ${toggleRow('mustReachGoal','Reach the finish flag','The quest only ends at the flag',rules.mustReachGoal)}
      <div class="section-label"><h3>Challenge</h3></div>
      <div class="range-row"><label><span>Hero hearts</span><b id="heartValue">${rules.hearts}</b></label><input id="heartCount" type="range" min="1" max="10" value="${rules.hearts}"></div>
      <label class="form-field"><span>Time limit</span><select id="timeLimit"><option value="0" ${!rules.timeLimit?'selected':''}>No timer</option>${[30,60,90,120,180].map(value=>`<option value="${value}" ${rules.timeLimit===value?'selected':''}>${value} seconds</option>`).join('')}</select></label>
      ${toggleRow('enemiesHurt','Monsters can hurt','Touching enemies removes a heart',rules.enemiesHurt)}
      ${toggleRow('voidRespawn','Falling respawns','Falling sends the hero to a checkpoint',rules.voidRespawn)}
      ${toggleRow('allowPlayBuilding','Build while playing','Minecraft-style blocks can be placed in play',rules.allowPlayBuilding)}
      <label class="form-field"><span>Message when the player wins</span><textarea id="winMessage" maxlength="180">${escapeHtml(rules.winMessage)}</textarea></label>
      <div class="section-label"><h3>No-code event rules</h3><span>${state.world.behaviours.length}</span></div>
      ${state.world.behaviours.length?state.world.behaviours.map(rule=>ruleCard(rule)).join(''):'<div class="notice">Add rules such as “When all pets are rescued, show a message” or “When a gem is collected, change the weather.”</div>'}
      <button id="addRuleButton" class="primary-action" type="button">＋ Add an event rule</button>
    `;
    $$('[data-mode]',dom.panelContent).forEach(button=>button.addEventListener('click',()=>performWorldChange('Change game mode',()=>state.world.rules.gameMode=button.dataset.mode)));
    $('#missionInput',dom.panelContent)?.addEventListener('change',event=>performWorldChange('Change quest',()=>state.world.rules.mission=event.target.value.trim().slice(0,180)));
    $('#collectType',dom.panelContent)?.addEventListener('change',event=>performWorldChange('Change treasure rule',()=>{if(event.target.value==='none')state.world.rules.collectTarget=0;else{state.world.rules.collectType=event.target.value;if(!state.world.rules.collectTarget)state.world.rules.collectTarget=3;}}));
    $('#collectTarget',dom.panelContent)?.addEventListener('input',event=>{$('#targetValue',dom.panelContent).textContent=event.target.value;});
    $('#collectTarget',dom.panelContent)?.addEventListener('change',event=>performWorldChange('Change treasure target',()=>state.world.rules.collectTarget=Number(event.target.value)));
    $('#heartCount',dom.panelContent)?.addEventListener('input',event=>{$('#heartValue',dom.panelContent).textContent=event.target.value;});
    $('#heartCount',dom.panelContent)?.addEventListener('change',event=>performWorldChange('Change hearts',()=>state.world.rules.hearts=Number(event.target.value)));
    $('#timeLimit',dom.panelContent)?.addEventListener('change',event=>performWorldChange('Change timer',()=>state.world.rules.timeLimit=Number(event.target.value)));
    $('#winMessage',dom.panelContent)?.addEventListener('change',event=>performWorldChange('Change win message',()=>state.world.rules.winMessage=event.target.value.trim().slice(0,180)));
    $$('[data-toggle-rule]',dom.panelContent).forEach(button=>button.addEventListener('click',()=>performWorldChange('Change game rule',()=>state.world.rules[button.dataset.toggleRule]=!state.world.rules[button.dataset.toggleRule])));
    $$('[data-delete-rule]',dom.panelContent).forEach(button=>button.addEventListener('click',()=>performWorldChange('Remove event rule',()=>state.world.behaviours=state.world.behaviours.filter(rule=>rule.id!==button.dataset.deleteRule))));
    $('#addRuleButton',dom.panelContent)?.addEventListener('click',openAddRule);
  }

  function toggleRow(key,title,help,on){
    return `<div class="toggle-row"><div class="toggle-copy"><strong>${escapeHtml(title)}</strong><small>${escapeHtml(help)}</small></div><button class="switch ${on?'on':''}" data-toggle-rule="${key}" type="button" aria-pressed="${on}"></button></div>`;
  }

  function ruleCard(rule){
    const triggerNames={collect:'collect',touch:'touch',talk:'talk to',timer:'the timer reaches',start:'the game starts',allPets:'all pets are rescued'};
    const actionNames={message:'show',openDoor:'open doors named',spawn:'spawn',win:'win with',weather:'change weather to',give:'give the player'};
    return `<div class="rule-card"><div class="rule-sentence">When <b>${escapeHtml(triggerNames[rule.trigger]||rule.trigger)}</b> <b>${escapeHtml(rule.subject)}</b>, ${escapeHtml(actionNames[rule.action]||rule.action)} <b>${escapeHtml(rule.value)}</b>.</div><div class="rule-actions"><button data-delete-rule="${rule.id}" type="button">Remove</button></div></div>`;
  }

  function openAddRule(){
    openModal(`
      <h2>Make an event rule</h2><p>Build a sentence. No code needed.</p>
      <label class="form-field"><span>When this happens…</span><select id="newRuleTrigger"><option value="collect">The hero collects</option><option value="touch">The hero touches</option><option value="talk">The hero talks to</option><option value="allPets">All pets are rescued</option><option value="start">The game starts</option><option value="timer">The timer reaches</option></select></label>
      <label class="form-field"><span>This thing or value…</span><input id="newRuleSubject" value="star" maxlength="30"></label>
      <label class="form-field"><span>Then…</span><select id="newRuleAction"><option value="message">Show a message</option><option value="openDoor">Open matching doors</option><option value="spawn">Spawn a thing</option><option value="weather">Change the weather</option><option value="give">Give an item</option><option value="win">Win the game</option></select></label>
      <label class="form-field"><span>Message, name or value</span><input id="newRuleValue" value="Amazing!" maxlength="250"></label>
      <button id="createRuleButton" class="primary-action" type="button">⚡ Add this rule</button>
    `,()=>$('#createRuleButton')?.addEventListener('click',()=>{
      const rule={id:uid('rule'),trigger:$('#newRuleTrigger').value,subject:$('#newRuleSubject').value.trim()||'star',action:$('#newRuleAction').value,value:$('#newRuleValue').value.trim()||'Amazing!',once:true};
      performWorldChange('Add event rule',()=>state.world.behaviours.push(rule));closeModal();toast('New event rule added.','⚡');
    }));
  }

  function renderAiPanel(){
    const connected=Boolean(state.firebase.bridge&&state.firebase.user);
    const configured=Boolean(state.firebase.config);
    const status=connected?`Gemini connected as ${state.firebase.user.displayName||state.firebase.user.email}`:configured?'AI configured · parent sign-in needed':'Safe demo AI · parent can connect Gemini';
    dom.panelContent.innerHTML=`
      <div class="ai-hero"><h3>✨ Tell it what to build</h3><p>Try a whole game, a new quest, a castle, an obby or a friendly character. Nothing is published online.</p><span class="ai-status ${connected?'connected':''}"><i></i>${escapeHtml(status)}</span></div>
      <div class="ai-prompt-wrap"><textarea id="aiPrompt" maxlength="800" placeholder="Make a floating sky obby with rainbow blocks, three checkpoints, a pet dragon and a silly robot boss…">${escapeHtml(state.aiPrompt||'')}</textarea><button id="voicePromptButton" class="voice-button" type="button" title="Say the idea out loud">🎤</button></div>
      <div class="prompt-chips"><button class="prompt-chip" data-prompt="Make a Minecraft-style castle adventure with keys, secret gems and friendly villagers." type="button">🏰 Castle quest</button><button class="prompt-chip" data-prompt="Make a Roblox-style sky obby with moving-feeling checkpoints, jump pads and a giant finish tower." type="button">☁️ Sky obby</button><button class="prompt-chip" data-prompt="Make a pet rescue game in a magical forest with silly slimes and hidden paths." type="button">🐶 Pet rescue</button><button class="prompt-chip" data-prompt="Make a space base survival game with crystals, robots and portals." type="button">🚀 Space mission</button></div>
      <div class="ai-action-grid">
        <button class="ai-action-card" data-ai-action="world" type="button"><span>🌍</span><strong>Make a whole world</strong><small>Replaces the current world</small></button>
        <button class="ai-action-card" data-ai-action="area" type="button"><span>🏗️</span><strong>Build something here</strong><small>Adds near the selected block</small></button>
        <button class="ai-action-card" data-ai-action="quest" type="button"><span>📜</span><strong>Invent a quest</strong><small>Story, mission and rules</small></button>
        <button class="ai-action-card" data-ai-action="character" type="button"><span>🙂</span><strong>Make a character</strong><small>Name and safe dialogue</small></button>
        <button class="ai-action-card" data-ai-action="surprise" type="button"><span>🎲</span><strong>Surprise me</strong><small>Instant playable idea</small></button>
        <button class="ai-action-card" data-ai-action="cover" type="button"><span>🎨</span><strong>Make cover art</strong><small>Gemini image generation</small></button>
      </div>
      ${state.aiBusy?'<div class="ai-result"><div class="ai-thinking">AI is building <span><i></i><i></i><i></i></span></div></div>':state.aiResult?`<div class="ai-result"><h4>${escapeHtml(state.aiResult.title||'AI finished')}</h4><p>${escapeHtml(state.aiResult.message||'The world has been updated.')}</p>${state.world.coverArt?`<img class="cover-preview" src="${state.world.coverArt}" alt="AI-generated cover art">`:''}</div>`:''}
      <button id="parentAiSetup" class="secondary-action" type="button">🔒 Parent: connect Google + Gemini</button>
      <div class="notice ${connected?'success':''}"><strong>${connected?'Private Gemini mode':'Demo mode'}:</strong> ${connected?'Prompts are sent through the parent Firebase project.':'The built-in idea generator works offline. Real Gemini is only enabled after parent setup.'}</div>
    `;
    $('#aiPrompt',dom.panelContent)?.addEventListener('input',event=>state.aiPrompt=event.target.value);
    $$('.prompt-chip',dom.panelContent).forEach(button=>button.addEventListener('click',()=>{state.aiPrompt=button.dataset.prompt;$('#aiPrompt',dom.panelContent).value=state.aiPrompt;}));
    $$('[data-ai-action]',dom.panelContent).forEach(button=>button.addEventListener('click',()=>runAiAction(button.dataset.aiAction)));
    $('#voicePromptButton',dom.panelContent)?.addEventListener('click',startVoicePrompt);
    $('#parentAiSetup',dom.panelContent)?.addEventListener('click',()=>openParentSetup('ai'));
  }

  function renderWorldsPanel(){
    const worlds=localWorlds();const connected=Boolean(state.firebase.user);
    dom.panelContent.innerHTML=`
      <div class="notice ${connected?'success':''}"><strong>${connected?'Google connected':'Private by default'}:</strong> ${connected?`Signed in as ${escapeHtml(state.firebase.user.displayName||state.firebase.user.email)}. Cloud worlds are private to this account.`:'Worlds stay in this browser until a parent connects Google or exports them.'}</div>
      <div class="inline-actions"><button id="saveDeviceButton" class="primary-action" type="button">💾 Save here</button><button id="saveCloudButton" class="secondary-action" type="button">☁️ ${connected?'Save cloud':'Connect'}</button></div>
      <div class="inline-actions"><button id="exportWorldButton" class="secondary-action" type="button">📦 World file</button><button id="exportGameButton" class="rainbow-action" type="button">🎮 Playable game</button></div>
      <div class="inline-actions"><button id="importWorldButton" class="secondary-action" type="button">📂 Import</button><button id="newWorldButton" class="secondary-action" type="button">＋ New world</button></div>
      <div class="section-label"><h3>On this device</h3><span>${worlds.length}</span></div>
      ${worlds.length?worlds.map(localWorldCard).join(''):'<div class="notice">No saved worlds yet. Press Save and this one will appear here.</div>'}
      <div id="cloudWorldArea"></div>
      <button id="parentWorldSetup" class="secondary-action" type="button">🔒 Parent settings</button>
    `;
    $('#saveDeviceButton',dom.panelContent)?.addEventListener('click',()=>saveCurrentWorld(true));
    $('#saveCloudButton',dom.panelContent)?.addEventListener('click',()=>connected?saveToCloud():openParentSetup('cloud'));
    $('#exportWorldButton',dom.panelContent)?.addEventListener('click',exportWorldFile);
    $('#exportGameButton',dom.panelContent)?.addEventListener('click',exportPlayableGame);
    $('#importWorldButton',dom.panelContent)?.addEventListener('click',()=>dom.projectImportInput.click());
    $('#newWorldButton',dom.panelContent)?.addEventListener('click',openWelcome);
    $('#parentWorldSetup',dom.panelContent)?.addEventListener('click',()=>openParentSetup('cloud'));
    $$('[data-load-local]',dom.panelContent).forEach(button=>button.addEventListener('click',()=>{const item=worlds.find(world=>world.id===button.dataset.loadLocal);if(item)loadWorld(item.world,{toast:`Loaded ${item.name}`});}));
    $$('[data-delete-local]',dom.panelContent).forEach(button=>button.addEventListener('click',()=>confirmAction('Remove this device copy?','The exported or cloud copy will not be removed.',()=>deleteLocalWorld(button.dataset.deleteLocal))));
    if(connected)loadCloudWorldCards();
  }

  function localWorldCard(item){
    const theme=THEMES[item.theme]||THEMES.meadow;
    return `<article class="world-card"><div class="world-thumb" style="background:linear-gradient(145deg,${theme.skyTop},${theme.horizon})">${item.coverArt?`<img src="${item.coverArt}" alt="">`:'🧊'}</div><div class="world-card-copy"><strong>${escapeHtml(item.name)}</strong><small>${new Date(item.updatedAt).toLocaleString()}</small></div><div class="world-card-actions"><button data-load-local="${item.id}" type="button" title="Open">▶</button><button data-delete-local="${item.id}" type="button" title="Remove">🗑</button></div></article>`;
  }

  async function loadCloudWorldCards(){
    const area=$('#cloudWorldArea',dom.panelContent);if(!area||!state.firebase.bridge)return;
    area.innerHTML='<div class="section-label"><h3>Private Google cloud</h3></div><div class="notice">Loading cloud worlds…</div>';
    try{
      const worlds=await state.firebase.bridge.listWorlds();
      if(!area.isConnected)return;
      area.innerHTML=`<div class="section-label"><h3>Private Google cloud</h3><span>${worlds.length}</span></div>${worlds.length?worlds.map(item=>`<article class="world-card"><div class="world-thumb">☁️</div><div class="world-card-copy"><strong>${escapeHtml(item.name)}</strong><small>${item.updatedAt?new Date(item.updatedAt).toLocaleString():'Cloud save'}</small></div><div class="world-card-actions"><button data-load-cloud="${item.id}" type="button">▶</button></div></article>`).join(''):'<div class="notice">No cloud worlds yet.</div>'}`;
      $$('[data-load-cloud]',area).forEach(button=>button.addEventListener('click',async()=>{try{const world=await state.firebase.bridge.loadWorld(button.dataset.loadCloud);if(world)loadWorld(world,{toast:'Loaded private cloud world'});}catch(error){toast(readableError(error),'⚠️');}}));
    }catch(error){area.innerHTML=`<div class="section-label"><h3>Private Google cloud</h3></div><div class="notice danger">${escapeHtml(readableError(error))}</div>`;}
  }

  function renderInspector(){
    if(!dom.inspectorContent||!state.world)return;
    const entity=state.selectedEntityId?state.world.entities.find(item=>item.id===state.selectedEntityId):null;
    if(entity){renderEntityInspector(entity);return;}
    if(state.selectedCell){renderCellInspector(state.selectedCell);return;}
    dom.inspectorContent.innerHTML='<div class="inspector-empty"><span class="big">👆</span><strong>Select something</strong><p>Use Grab, then tap a block, character, monster or game thing to change it.</p></div>';
  }

  function renderCellInspector(cell){
    const column=getColumn(state.world,cell.x,cell.y);const top=topBlock(state.world,cell.x,cell.y);const def=BLOCKS[top]||BLOCKS.void;
    dom.inspectorContent.innerHTML=`<div class="inspector-title"><span>${def.icon}</span><div><h3>${escapeHtml(def.name)} block</h3><small>X ${cell.x+1} · Y ${cell.y+1} · Height ${column.length}</small></div></div>
      <div class="range-row"><label><span>Block height</span><b id="cellHeightValue">${column.length}</b></label><input id="cellHeight" type="range" min="0" max="${MAX_HEIGHT}" value="${column.length}"></div>
      <label class="form-field"><span>Top block</span><select id="cellTop">${Object.entries(BLOCKS).filter(([id])=>id!=='void').map(([id,item])=>`<option value="${id}" ${id===top?'selected':''}>${item.icon} ${item.name}</option>`).join('')}</select></label>
      <div class="property-divider"></div><button id="copyCellButton" class="secondary-action" type="button">🧱 Use this block</button><button id="clearCellButton" class="danger-action" type="button">🫧 Clear this column</button>`;
    $('#cellHeight',dom.inspectorContent)?.addEventListener('input',event=>$('#cellHeightValue',dom.inspectorContent).textContent=event.target.value);
    $('#cellHeight',dom.inspectorContent)?.addEventListener('change',event=>performWorldChange('Change block height',()=>setHeight(state.world,cell.x,cell.y,Number(event.target.value),top)));
    $('#cellTop',dom.inspectorContent)?.addEventListener('change',event=>performWorldChange('Change top block',()=>setTop(state.world,cell.x,cell.y,event.target.value)));
    $('#copyCellButton',dom.inspectorContent)?.addEventListener('click',()=>{state.selectedBlock=top;state.activeTab='build';state.tool='add';setActiveTab('build');toast(`${def.name} selected.`,'🧱');});
    $('#clearCellButton',dom.inspectorContent)?.addEventListener('click',()=>performWorldChange('Clear column',()=>setColumn(state.world,cell.x,cell.y,[])));
  }

  function renderEntityInspector(entity){
    const def=ENTITY_TYPES[entity.type];
    const dialogueField=['friend','sign'].includes(entity.type)?`<label class="form-field"><span>${entity.type==='friend'?'What they say':'Sign message'}</span><textarea id="entityText" maxlength="500">${escapeHtml(entity.dialogue||entity.message||'')}</textarea></label>`:'';
    const rewardField=entity.type==='chest'?`<label class="form-field"><span>Reward inside</span><select id="entityReward">${['star','coin','gem','key'].map(id=>`<option value="${id}" ${entity.reward===id?'selected':''}>${ENTITY_TYPES[id].icon} ${ENTITY_TYPES[id].name}</option>`).join('')}</select></label>`:'';
    const portalField=entity.type==='portal'?`<label class="form-field"><span>Portal colour/name</span><input id="entityLink" maxlength="30" value="${escapeHtml(entity.link||'purple')}"></label><div class="form-help">Two portals with the same name connect together.</div>`:'';
    dom.inspectorContent.innerHTML=`<div class="inspector-title"><span>${def.icon}</span><div><h3>${escapeHtml(entity.name||def.name)}</h3><small>${escapeHtml(def.group)} · X ${entity.x.toFixed(1)} · Y ${entity.y.toFixed(1)}</small></div></div>
      <label class="form-field"><span>Name</span><input id="entityName" maxlength="40" value="${escapeHtml(entity.name||def.name)}"></label>${dialogueField}${rewardField}${portalField}
      ${def.enemy?`<div class="range-row"><label><span>Enemy speed</span><b>${Number(entity.speed||1).toFixed(1)}</b></label><input id="entitySpeed" type="range" min="0.2" max="3" step="0.1" value="${entity.speed||1}"></div>`:''}
      <div class="property-divider"></div><button id="duplicateEntityButton" class="secondary-action" type="button">⧉ Make a copy</button><button id="deleteEntityButton" class="danger-action" type="button">🗑 Remove ${escapeHtml(def.name)}</button>`;
    $('#entityName',dom.inspectorContent)?.addEventListener('change',event=>performWorldChange('Rename thing',()=>entity.name=event.target.value.trim().slice(0,40)||def.name));
    $('#entityText',dom.inspectorContent)?.addEventListener('change',event=>performWorldChange('Change message',()=>{if(entity.type==='friend')entity.dialogue=event.target.value.trim().slice(0,500);else entity.message=event.target.value.trim().slice(0,500);}));
    $('#entityReward',dom.inspectorContent)?.addEventListener('change',event=>performWorldChange('Change chest reward',()=>entity.reward=event.target.value));
    $('#entityLink',dom.inspectorContent)?.addEventListener('change',event=>performWorldChange('Change portal link',()=>entity.link=event.target.value.trim().slice(0,30)||'purple'));
    $('#entitySpeed',dom.inspectorContent)?.addEventListener('change',event=>performWorldChange('Change enemy speed',()=>entity.speed=Number(event.target.value)));
    $('#duplicateEntityButton',dom.inspectorContent)?.addEventListener('click',()=>performWorldChange('Copy thing',()=>{const copy=deepClone(entity);copy.id=uid('entity');copy.x=clamp(copy.x+1,0.5,state.world.size-.5);copy.y=clamp(copy.y+1,0.5,state.world.size-.5);state.world.entities.push(copy);state.selectedEntityId=copy.id;}));
    $('#deleteEntityButton',dom.inspectorContent)?.addEventListener('click',()=>performWorldChange('Remove thing',()=>{state.world.entities=state.world.entities.filter(item=>item.id!==entity.id);state.selectedEntityId=null;}));
  }

  function updateStageHint(){
    if(!dom.stageHintText)return;
    const hints={add:['🧱',`Tap blocks to stack ${BLOCKS[state.selectedBlock]?.name||'blocks'}. Drag to build fast.`],dig:['⛏️','Tap or drag to smash the top block.'],paint:['🖌️',`Paint the top with ${BLOCKS[state.selectedBlock]?.name||'this block'}.`],place:[ENTITY_TYPES[state.selectedEntityType]?.icon||'⭐',`Tap a block to place ${ENTITY_TYPES[state.selectedEntityType]?.name||'something'}.`],select:['👆','Tap a block or thing to select it. Drag a selected thing to move it.'],pan:['✋','Drag to move the camera.']};
    const [icon,text]=hints[state.tool]||hints.add;dom.stageHintIcon.textContent=icon;dom.stageHintText.textContent=text;
  }

  function refreshAllUi(){
    if(!state.world)return;
    if(dom.projectTitle)dom.projectTitle.value=state.world.name;
    renderActivePanel();renderInspector();updateStageHint();updateHistoryButtons();updateAccountUi();
  }

  // ---------------------------------------------------------------------------
  // Editor interaction: build, smash, paint, place, grab, pan and zoom
  // ---------------------------------------------------------------------------

  function canvasPosition(event){
    const rect=dom.worldCanvas.getBoundingClientRect();
    return{x:event.clientX-rect.left,y:event.clientY-rect.top};
  }

  function brushCells(cx,cy){
    const size=state.brushSize;const offset=Math.floor(size/2);const cells=[];
    for(let y=cy-offset;y<cy-offset+size;y++)for(let x=cx-offset;x<cx-offset+size;x++)if(inBounds(state.world,x,y))cells.push({x,y});
    return cells;
  }

  function beginPointerTransaction(label){
    if(!state.pointer.transaction)state.pointer.transaction={before:snapshotWorld(),label,changed:false};
  }

  function finishPointerTransaction(){
    const transaction=state.pointer.transaction;state.pointer.transaction=null;state.pointer.strokeCells.clear();
    if(transaction?.changed)commitHistory(transaction.before,transaction.label);
    renderInspector();updateHistoryButtons();
  }

  function applyBuildToPick(pick){
    if(!pick||pick.kind!=='cell'||state.play)return;
    const key=`${pick.x},${pick.y}`;
    if(state.pointer.strokeCells.has(key))return;
    state.pointer.strokeCells.add(key);
    const cells=brushCells(pick.x,pick.y);
    beginPointerTransaction(state.tool==='dig'?'Smash blocks':state.tool==='paint'?'Paint blocks':'Stack blocks');
    let changed=false;
    for(const cell of cells){
      if(state.tool==='add')changed=addBlock(state.world,cell.x,cell.y,state.selectedBlock)||changed;
      else if(state.tool==='dig')changed=removeBlock(state.world,cell.x,cell.y)||changed;
      else if(state.tool==='paint'){const before=topBlock(state.world,cell.x,cell.y);setTop(state.world,cell.x,cell.y,state.selectedBlock);changed=changed||before!==topBlock(state.world,cell.x,cell.y);}
    }
    if(changed){state.pointer.transaction.changed=true;state.world.updatedAt=nowIso();markDirty();beep(state.tool==='dig'?'click':'place');}
  }

  function placeEntityAt(pick){
    if(!pick||pick.kind!=='cell'||!ENTITY_TYPES[state.selectedEntityType])return;
    const type=state.selectedEntityType,def=ENTITY_TYPES[type];
    beginPointerTransaction(`Place ${def.name}`);
    if(def.unique)state.world.entities=state.world.entities.filter(entity=>entity.type!==type);
    if(type==='tree')plantTree(state.world,pick.x,pick.y,4);
    const entity=addEntity(state.world,type,pick.x+.5,pick.y+.5,{link:type==='portal'?'purple':undefined,reward:type==='chest'?'star':undefined});
    state.selectedEntityId=entity.id;state.selectedCell=null;state.pointer.transaction.changed=true;state.world.updatedAt=nowIso();markDirty();beep('place');renderInspector();
  }

  function selectPick(pick){
    if(!pick){state.selectedEntityId=null;state.selectedCell=null;renderInspector();updateSelectionCard();return;}
    if(pick.kind==='entity'){
      state.selectedEntityId=pick.id;state.selectedCell=null;
      const entity=state.world.entities.find(item=>item.id===pick.id);
      if(entity){beginPointerTransaction(`Move ${ENTITY_TYPES[entity.type]?.name||'thing'}`);state.pointer.draggingEntityId=entity.id;}
    }else{
      state.selectedEntityId=null;state.selectedCell={x:pick.x,y:pick.y};
    }
    renderInspector();updateSelectionCard();beep('click');
  }

  function moveDraggedEntity(pick){
    if(!state.pointer.draggingEntityId||!pick||pick.kind!=='cell')return;
    const entity=state.world.entities.find(item=>item.id===state.pointer.draggingEntityId);if(!entity)return;
    const nx=pick.x+.5,ny=pick.y+.5;
    if(Math.abs(entity.x-nx)<.01&&Math.abs(entity.y-ny)<.01)return;
    entity.x=nx;entity.y=ny;state.pointer.transaction.changed=true;state.world.updatedAt=nowIso();markDirty();renderInspector();
  }

  function updateSelectionCard(){
    if(!dom.selectionCard)return;
    const entity=state.selectedEntityId?state.world.entities.find(item=>item.id===state.selectedEntityId):null;
    if(entity){const def=ENTITY_TYPES[entity.type];dom.selectionCard.innerHTML=`<strong>${def.icon} ${escapeHtml(entity.name||def.name)}</strong><small>Drag to move · Change it on the right</small>`;dom.selectionCard.classList.remove('hidden');return;}
    if(state.selectedCell){const def=BLOCKS[topBlock(state.world,state.selectedCell.x,state.selectedCell.y)]||BLOCKS.void;dom.selectionCard.innerHTML=`<strong>${def.icon} ${escapeHtml(def.name)} block</strong><small>Height ${columnHeight(state.world,state.selectedCell.x,state.selectedCell.y)} · Change it on the right</small>`;dom.selectionCard.classList.remove('hidden');return;}
    dom.selectionCard.classList.add('hidden');
  }

  function onCanvasPointerDown(event){
    dom.worldCanvas.focus();
    const pos=canvasPosition(event);Object.assign(state.pointer,{down:true,startX:pos.x,startY:pos.y,lastX:pos.x,lastY:pos.y});
    const wantsPan=event.button===1||event.button===2||state.tool==='pan'||state.keys.Space||event.altKey;
    if(wantsPan){state.pointer.panning=true;dom.stage.classList.add('panning');dom.worldCanvas.setPointerCapture?.(event.pointerId);event.preventDefault();return;}
    if(state.play){if(event.pointerType==='mouse'&&event.button===0)playAction();return;}
    const pick=pickAt(pos.x,pos.y);
    if(state.tool==='place'){placeEntityAt(pick);finishPointerTransaction();}
    else if(state.tool==='select')selectPick(pick);
    else applyBuildToPick(pick);
    dom.worldCanvas.setPointerCapture?.(event.pointerId);event.preventDefault();
  }

  function onCanvasPointerMove(event){
    const pos=canvasPosition(event);state.pointer.x=pos.x;state.pointer.y=pos.y;
    if(!state.pointer.down)return;
    if(state.pointer.panning){state.camera.offsetX+=pos.x-state.pointer.lastX;state.camera.offsetY+=pos.y-state.pointer.lastY;state.pointer.lastX=pos.x;state.pointer.lastY=pos.y;return;}
    if(state.play)return;
    const pick=pickAt(pos.x,pos.y);
    if(state.tool==='select')moveDraggedEntity(pick);else if(['add','dig','paint'].includes(state.tool))applyBuildToPick(pick);
    state.pointer.lastX=pos.x;state.pointer.lastY=pos.y;
  }

  function onCanvasPointerUp(event){
    if(state.pointer.panning){state.pointer.panning=false;dom.stage.classList.remove('panning');}
    state.pointer.down=false;state.pointer.draggingEntityId=null;finishPointerTransaction();updateSelectionCard();
    try{dom.worldCanvas.releasePointerCapture?.(event.pointerId);}catch{}
  }

  function onCanvasWheel(event){
    const pos=canvasPosition(event);zoomCamera(event.deltaY<0?1.12:.89,pos.x,pos.y);event.preventDefault();
  }

  function openResizeWorld(){
    openModal(`<h2>Resize the world</h2><p>Bigger worlds give more room but use more device power. The limit is ${MAX_WORLD_SIZE} × ${MAX_WORLD_SIZE}.</p>
      <div class="range-row"><label><span>World size</span><b id="resizeValue">${state.world.size} × ${state.world.size}</b></label><input id="resizeRange" type="range" min="10" max="${MAX_WORLD_SIZE}" value="${state.world.size}"></div>
      <div class="notice warning">Making the world smaller removes anything outside the new edge.</div><button id="applyResizeButton" class="primary-action" type="button">Resize world</button>`,()=>{
      $('#resizeRange')?.addEventListener('input',event=>$('#resizeValue').textContent=`${event.target.value} × ${event.target.value}`);
      $('#applyResizeButton')?.addEventListener('click',()=>{const newSize=Number($('#resizeRange').value);performWorldChange('Resize world',()=>resizeWorldData(newSize));closeModal();fitCamera();toast(`World resized to ${newSize} × ${newSize}.`,'↔');});
    });
  }

  function resizeWorldData(newSize){
    newSize=clamp(Math.round(newSize),10,MAX_WORLD_SIZE);const old=state.world;const blocks=Array.from({length:newSize*newSize},()=>makeColumn(2,'grass','dirt'));
    const copySize=Math.min(old.size,newSize);
    for(let y=0;y<copySize;y++)for(let x=0;x<copySize;x++)blocks[y*newSize+x]=getColumn(old,x,y).slice();
    old.size=newSize;old.blocks=blocks;old.entities=old.entities.filter(entity=>entity.x<newSize&&entity.y<newSize).map(entity=>({...entity,x:clamp(entity.x,.5,newSize-.5),y:clamp(entity.y,.5,newSize-.5)}));
    state.selectedCell=null;state.selectedEntityId=null;ensureEssentialEntities(old);
  }

  function openModal(html,onOpen=null){
    dom.genericModalContent.innerHTML=html;dom.genericModal.classList.remove('hidden');requestAnimationFrame(()=>onOpen?.());
  }
  function closeModal(){dom.genericModal.classList.add('hidden');dom.genericModalContent.innerHTML='';}

  function confirmAction(title,message,onConfirm){
    openModal(`<h2>${escapeHtml(title)}</h2><p>${escapeHtml(message)}</p><div class="inline-actions"><button id="confirmCancel" class="secondary-action" type="button">Cancel</button><button id="confirmOkay" class="danger-action" type="button">Yes, do it</button></div>`,()=>{$('#confirmCancel')?.addEventListener('click',closeModal);$('#confirmOkay')?.addEventListener('click',()=>{closeModal();onConfirm();});});
  }

  function openWelcome(){
    renderTemplateGrid();dom.welcomeClose.classList.toggle('hidden',!state.world);dom.welcomeModal.classList.remove('hidden');updateWelcomeContinue();
  }
  function closeWelcome(){if(state.world)dom.welcomeModal.classList.add('hidden');}
  function updateWelcomeContinue(){
    if(!dom.continueLastButton)return;const last=safeStorageGet(STORAGE_KEY,null);dom.continueLastButton.classList.toggle('hidden',!last);
  }
  function renderTemplateGrid(){
    dom.templateGrid.innerHTML=TEMPLATES.map(template=>`<button class="template-card" data-template="${template.id}" style="--template-bg:${template.bg}" type="button"><span class="template-picture"><span>${template.icon}</span></span><span class="template-copy"><strong>${escapeHtml(template.name)}</strong><small>${escapeHtml(template.description)}</small></span></button>`).join('');
    $$('[data-template]',dom.templateGrid).forEach(button=>button.addEventListener('click',()=>newWorldFromTemplate(button.dataset.template)));
  }

  function handleProjectImport(file){
    if(!file)return;const reader=new FileReader();reader.onload=()=>{try{const data=JSON.parse(String(reader.result));loadWorld(data,{toast:`Imported ${data.name||'world'}`});}catch(error){toast(`Could not import that file: ${readableError(error)}`,'⚠️');}};reader.readAsText(file);
  }

  // ---------------------------------------------------------------------------
  // Play engine: movement, jumping, enemies, pets, quests and interactions
  // ---------------------------------------------------------------------------

  function sampledHeight(x,y){
    const cx=Math.floor(x),cy=Math.floor(y);return inBounds(state.world,cx,cy)?columnHeight(state.world,cx,cy):0;
  }

  function entityAtCell(type,x,y,radius=.55){
    if(!state.play)return null;
    return state.play.entities.find(entity=>entity.type===type&&!state.play.removed.has(entity.id)&&Math.hypot(entity.x-x,entity.y-y)<radius);
  }

  function closedDoorNear(x,y){
    if(!state.play)return false;
    return state.play.entities.some(entity=>entity.type==='door'&&!entity.open&&!state.play.removed.has(entity.id)&&Math.hypot(entity.x-x,entity.y-y)<.55);
  }

  function getSpawnEntity(){return state.world.entities.find(entity=>entity.type==='spawn')||{x:2.5,y:state.world.size-2.5};}

  function makePlayState(){
    const spawn=getSpawnEntity();
    const entities=state.world.entities.map(entity=>({...deepClone(entity),startX:entity.x,startY:entity.y,open:false,rescued:false,phase:Math.random()*Math.PI*2,cooldown:0}));
    return{
      player:{x:spawn.x,y:spawn.y,z:0,vz:0,facing:1,walkPhase:0,checkpointX:spawn.x,checkpointY:spawn.y,invincible:0,portalCooldown:0},
      entities,removed:new Set(),collected:{star:0,coin:0,gem:0,key:0},inventory:{key:0},hearts:clamp(Number(state.world.rules.hearts)||5,1,10),
      elapsed:0,timeLeft:Number(state.world.rules.timeLimit)||0,won:false,paused:false,nearby:null,executedRules:new Set(),rescuedPets:0,tempWeather:null,screenPlayer:null,lastStepSound:0
    };
  }

  function startPlay(){
    if(!state.world)return;
    ensureEssentialEntities(state.world);saveCurrentWorld(false);
    state.play=makePlayState();state.selectedCell=null;state.selectedEntityId=null;state.particles=[];
    dom.stage.classList.add('playing');dom.appShell.classList.add('playing');dom.playButton.classList.add('playing');dom.playButton.innerHTML='<span>✎</span> Edit';
    dom.playHud.classList.remove('hidden');dom.playTopActions.classList.remove('hidden');dom.stageHint.classList.add('hidden');dom.selectionCard.classList.add('hidden');
    if(matchMedia('(pointer: coarse)').matches)dom.mobileControls.classList.remove('hidden');
    dom.hudMission.textContent=state.world.rules.mission||'Explore the world!';
    updatePlayHud();updateHistoryButtons();processBehaviours('start','game');beep('jump');
    requestAnimationFrame(()=>{resizeCanvas();fitCamera();});
    showDialogue(state.world.name,state.world.story?.intro||'Your adventure starts now!','🗺️');
  }

  function stopPlay(){
    if(!state.play)return;
    state.play=null;state.keys=Object.create(null);state.mobileKeys=Object.create(null);
    dom.stage.classList.remove('playing');dom.appShell.classList.remove('playing');dom.playButton.classList.remove('playing');dom.playButton.innerHTML='<span>▶</span> Play';
    dom.playHud.classList.add('hidden');dom.playTopActions.classList.add('hidden');dom.mobileControls.classList.add('hidden');dom.stageHint.classList.remove('hidden');dom.interactionPrompt.classList.add('hidden');dom.victoryOverlay.classList.add('hidden');dom.dialogueOverlay.classList.add('hidden');
    requestAnimationFrame(()=>{resizeCanvas();fitCamera();});
    updateHistoryButtons();renderInspector();
  }

  function restartPlay(){
    if(!state.play)return;state.play=makePlayState();dom.victoryOverlay.classList.add('hidden');dom.dialogueOverlay.classList.add('hidden');updatePlayHud();toast('Adventure restarted.','↻');
  }

  function togglePlay(){state.play?stopPlay():startPlay();}

  function mapScreenInput(horizontal,vertical){
    let rx=(horizontal+vertical)*Math.SQRT1_2,ry=(vertical-horizontal)*Math.SQRT1_2;
    switch((state.camera.rotation%4+4)%4){
      case 1:return{x:-ry,y:rx};
      case 2:return{x:-rx,y:-ry};
      case 3:return{x:ry,y:-rx};
      default:return{x:rx,y:ry};
    }
  }

  function inputPressed(...codes){return codes.some(code=>state.keys[code]||state.mobileKeys[code]);}

  function canMoveTo(x,y,currentAltitude){
    if(x<.12||y<.12||x>state.world.size-.12||y>state.world.size-.12)return false;
    if(closedDoorNear(x,y))return false;
    const nextGround=sampledHeight(x,y);
    return nextGround<=currentAltitude+1.05;
  }

  function moveRuntimeEntity(entity,targetX,targetY,speed,dt){
    const dx=targetX-entity.x,dy=targetY-entity.y,dist=Math.hypot(dx,dy);if(dist<.03)return;
    const step=Math.min(dist,speed*dt);const nx=entity.x+dx/dist*step,ny=entity.y+dy/dist*step;
    const current=sampledHeight(entity.x,entity.y),next=sampledHeight(nx,ny);
    if(next>0&&next-current<=1&&!closedDoorNear(nx,ny)){entity.x=nx;entity.y=ny;}
  }

  function updatePlayer(dt){
    const play=state.play,player=play.player;if(play.paused||play.won)return;
    const horizontal=(inputPressed('ArrowRight','KeyD','right')?1:0)-(inputPressed('ArrowLeft','KeyA','left')?1:0);
    const vertical=(inputPressed('ArrowDown','KeyS','down')?1:0)-(inputPressed('ArrowUp','KeyW','up')?1:0);
    const direction=mapScreenInput(horizontal,vertical);const magnitude=Math.hypot(direction.x,direction.y)||1;
    const groundBefore=sampledHeight(player.x,player.y);const altitude=groundBefore+player.z;
    const under=topBlock(state.world,Math.floor(player.x),Math.floor(player.y));
    let speed=3.05;if(BLOCKS[under]?.slow)speed*=.55;if(BLOCKS[under]?.slippery)speed*=1.18;
    if(horizontal||vertical){
      const dx=direction.x/magnitude*speed*dt,dy=direction.y/magnitude*speed*dt;let moved=false;
      if(canMoveTo(player.x+dx,player.y,altitude)){const old=sampledHeight(player.x,player.y);player.x+=dx;const next=sampledHeight(player.x,player.y);player.z+=old-next;moved=true;}
      if(canMoveTo(player.x,player.y+dy,sampledHeight(player.x,player.y)+player.z)){const old=sampledHeight(player.x,player.y);player.y+=dy;const next=sampledHeight(player.x,player.y);player.z+=old-next;moved=true;}
      if(moved){player.walkPhase+=dt*10;player.facing=direction.x-direction.y>=0?1:-1;}
    }

    if((state.keys.jumpQueued||state.mobileKeys.jumpQueued)&&player.z<=.04&&sampledHeight(player.x,player.y)>0){player.vz=5.5;player.z=.03;state.keys.jumpQueued=false;state.mobileKeys.jumpQueued=false;beep('jump');}
    const ground=sampledHeight(player.x,player.y);
    if(player.z>0||player.vz!==0||ground===0){player.z+=player.vz*dt;player.vz-=11.5*dt;if(ground>0&&player.z<=0&&player.vz<0){player.z=0;player.vz=0;}}
    if(player.z<-4||player.x<0||player.y<0||player.x>=state.world.size||player.y>=state.world.size)respawnPlayer('You fell!');
    player.invincible=Math.max(0,player.invincible-dt);player.portalCooldown=Math.max(0,player.portalCooldown-dt);
  }

  function updateEnemiesAndPets(dt){
    const play=state.play,player=play.player;if(play.paused||play.won)return;
    const rescued=play.entities.filter(entity=>entity.type==='pet'&&entity.rescued&&!play.removed.has(entity.id));
    play.entities.forEach(entity=>{
      entity.cooldown=Math.max(0,(entity.cooldown||0)-dt);
      if(ENTITY_TYPES[entity.type]?.enemy){
        const distance=Math.hypot(player.x-entity.x,player.y-entity.y);const range=Number(entity.range)||5;const speed=(entity.type==='bat' ? 1.5 : entity.type==='robot' ? .95 : 1.1)*(Number(entity.speed)||1);
        if(distance<range)moveRuntimeEntity(entity,player.x,player.y,speed,dt);
        else{entity.phase+=dt*.7;moveRuntimeEntity(entity,entity.startX+Math.cos(entity.phase)*1.3,entity.startY+Math.sin(entity.phase*.8)*1.3,speed*.45,dt);}
        if(distance<.55&&state.world.rules.enemiesHurt&&player.invincible<=0)hurtPlayer(entity.name||ENTITY_TYPES[entity.type].name);
      }
    });
    rescued.forEach((pet,index)=>{
      const target=index===0?player:rescued[index-1];const angle=(index%2?1:-1)*.5;const tx=target.x-Math.cos(angle)*.65,ty=target.y-Math.sin(angle)*.65;
      if(Math.hypot(pet.x-tx,pet.y-ty)>3){pet.x=tx;pet.y=ty;}else moveRuntimeEntity(pet,tx,ty,2.6,dt);
    });
  }

  function updateGameEntities(dt){
    const play=state.play,player=play.player;if(play.paused||play.won)return;
    play.nearby=null;let nearestDistance=Infinity;
    for(const entity of play.entities){
      if(play.removed.has(entity.id))continue;const distance=Math.hypot(player.x-entity.x,player.y-entity.y);
      if(ENTITY_TYPES[entity.type]?.collectible&&distance<.52){collectEntity(entity);continue;}
      if(entity.type==='checkpoint'&&distance<.55&&Math.hypot(player.checkpointX-entity.x,player.checkpointY-entity.y)>.2){player.checkpointX=entity.x;player.checkpointY=entity.y;toast('Checkpoint saved!','🏁');beep('collect');burst(...screenAtEntity(entity),'✨',8);}
      if(entity.type==='pet'&&!entity.rescued&&distance<.62){entity.rescued=true;play.rescuedPets++;toast(`${entity.name||'Pet'} is following you!`,'🐾');beep('collect');processBehaviours('touch','pet');if(play.rescuedPets>=play.entities.filter(item=>item.type==='pet').length)processBehaviours('allPets','pets');}
      if(entity.type==='spike'&&distance<.55&&player.invincible<=0)hurtPlayer('spikes');
      if(entity.type==='jumpPad'&&distance<.52&&player.z<=.08){player.vz=8.2;player.z=.05;beep('jump');}
      if(entity.type==='portal'&&distance<.5&&player.portalCooldown<=0)usePortal(entity);
      if(entity.type==='goal'&&distance<.58)tryWin();
      if(['friend','sign','chest','door'].includes(entity.type)&&distance<1.05&&distance<nearestDistance){nearestDistance=distance;play.nearby=entity;}
    }
    const block=topBlock(state.world,Math.floor(player.x),Math.floor(player.y));if(BLOCKS[block]?.hazard&&player.invincible<=0)hurtPlayer(block);
    updateInteractionPrompt();
  }

  function screenAtEntity(entity){
    const h=sampledHeight(entity.x,entity.y);const p=projectPoint(entity.x,entity.y,h+.2);return[p.x,p.y];
  }

  function collectEntity(entity){
    const play=state.play;play.removed.add(entity.id);play.collected[entity.type]=(play.collected[entity.type]||0)+1;if(entity.type==='key')play.inventory.key++;
    const p=screenAtEntity(entity);burst(p[0],p[1],ENTITY_TYPES[entity.type].icon,9);beep('collect');processBehaviours('collect',entity.type);updatePlayHud();
    const target=Number(state.world.rules.collectTarget)||0;if(entity.type===state.world.rules.collectType&&target&&play.collected[entity.type]===target)toast('All quest treasure collected! Find the finish flag.','⭐');
  }

  function hurtPlayer(source){
    const play=state.play;if(play.player.invincible>0||play.paused||play.won)return;play.hearts--;play.player.invincible=1.6;beep('hurt');toast(`${source} hurt you!`,'💥');
    if(play.screenPlayer)burst(play.screenPlayer.x,play.screenPlayer.y,'💔',7);updatePlayHud();if(play.hearts<=0){play.hearts=clamp(Number(state.world.rules.hearts)||5,1,10);respawnPlayer('Out of hearts!');}
  }

  function respawnPlayer(message='Back to the checkpoint!'){
    const player=state.play.player;player.x=player.checkpointX;player.y=player.checkpointY;player.z=0;player.vz=0;player.invincible=2;toast(message,'✨');
  }

  function usePortal(portal){
    const link=portal.link||'purple';const other=state.play.entities.find(entity=>entity.type==='portal'&&entity.id!==portal.id&&(entity.link||'purple')===link&&!state.play.removed.has(entity.id));
    if(!other){toast('This portal needs a matching portal with the same name.','🌀');portal.cooldown=1;return;}
    state.play.player.x=other.x;state.play.player.y=other.y;state.play.player.z=.1;state.play.player.portalCooldown=1.25;const p=screenAtEntity(other);burst(p[0],p[1],'✨',14);beep('ai');
  }

  function updateInteractionPrompt(){
    const nearby=state.play?.nearby;if(!nearby){dom.interactionPrompt.classList.add('hidden');return;}
    const verb=nearby.type==='friend'?'talk':nearby.type==='sign'?'read':nearby.type==='chest'?'open':'unlock';dom.interactionPrompt.innerHTML=`Press <b>E</b> to ${verb}`;dom.interactionPrompt.classList.remove('hidden');
  }

  function playAction(){
    if(!state.play||state.play.paused||state.play.won)return;
    const entity=state.play.nearby;if(!entity){if(state.world.rules.allowPlayBuilding)placePlayBlock();return;}
    if(entity.type==='friend'){showDialogue(entity.name||'Friend',entity.dialogue||'Hello, adventurer!',ENTITY_TYPES.friend.icon);processBehaviours('talk',entity.name||'friend');}
    else if(entity.type==='sign'){showDialogue(entity.name||'Sign',entity.message||'A mysterious sign with nothing written on it.',ENTITY_TYPES.sign.icon);processBehaviours('talk',entity.name||'sign');}
    else if(entity.type==='chest')openChest(entity);
    else if(entity.type==='door')openDoor(entity);
  }

  function openChest(entity){
    if(entity.open){toast('This chest is already open.','🧰');return;}
    if(entity.locked!==false&&state.play.inventory.key<1){showDialogue('Locked chest','You need a golden key to open this chest.','🔒');return;}
    if(entity.locked!==false)state.play.inventory.key--;entity.open=true;const reward=['star','coin','gem','key'].includes(entity.reward)?entity.reward:'star';state.play.collected[reward]=(state.play.collected[reward]||0)+1;if(reward==='key')state.play.inventory.key++;
    const p=screenAtEntity(entity);burst(p[0],p[1],ENTITY_TYPES[reward].icon,12);beep('collect');toast(`Chest opened: ${ENTITY_TYPES[reward].name}!`,'🧰');processBehaviours('touch','chest');updatePlayHud();
  }

  function openDoor(entity){
    if(entity.open){toast('The door is already open.','🚪');return;}
    if(entity.locked!==false&&state.play.inventory.key<1){showDialogue('Locked door','Find a golden key first.','🔒');return;}
    if(entity.locked!==false)state.play.inventory.key--;entity.open=true;beep('collect');toast('Door unlocked!','🔓');processBehaviours('touch','door');updatePlayHud();
  }

  function questRequirementsMet(){
    const rules=state.world.rules,play=state.play;const target=Number(rules.collectTarget)||0;
    if(target&&(play.collected[rules.collectType]||0)<target)return false;
    const petTarget=Number(rules.petTarget)||0;if(petTarget&&play.rescuedPets<petTarget)return false;
    return true;
  }

  function tryWin(){
    if(!questRequirementsMet()){
      const rules=state.world.rules,target=Number(rules.collectTarget)||0,current=state.play.collected[rules.collectType]||0;
      if(target&&current<target)toast(`You still need ${target-current} ${ENTITY_TYPES[rules.collectType]?.name||'quest item'}${target-current===1?'':'s'}.`,'📜');else toast('The quest is not finished yet.','📜');return;
    }
    winGame(state.world.rules.winMessage||'Amazing! You completed the world!');
  }

  function winGame(message){
    const play=state.play;if(!play||play.won)return;play.won=true;play.paused=true;dom.victoryTitle.textContent=state.world.name;dom.victoryText.textContent=message;dom.victoryOverlay.classList.remove('hidden');beep('win');
    if(play.screenPlayer)burst(play.screenPlayer.x,play.screenPlayer.y,'⭐',30);
  }

  function processBehaviours(trigger,subject){
    if(!state.play)return;
    for(const rule of state.world.behaviours){
      if(rule.trigger!==trigger)continue;
      const subjectMatches=rule.trigger==='start'||rule.trigger==='allPets'||String(rule.subject).toLowerCase()===String(subject).toLowerCase();
      if(!subjectMatches||(rule.once&&state.play.executedRules.has(rule.id)))continue;
      state.play.executedRules.add(rule.id);
      if(rule.action==='message')showDialogue('Game event',rule.value||'Something happened!','⚡');
      else if(rule.action==='openDoor'){state.play.entities.filter(entity=>entity.type==='door'&&(!rule.value||String(entity.name).toLowerCase().includes(String(rule.value).toLowerCase()))).forEach(entity=>entity.open=true);toast('A door opened somewhere!','🔓');}
      else if(rule.action==='weather'){state.play.tempWeather=String(rule.value||'sparkles').toLowerCase();toast(`Weather changed to ${state.play.tempWeather}.`,'🌦️');}
      else if(rule.action==='give'){const item=['star','coin','gem','key'].find(id=>String(rule.value).toLowerCase().includes(id))||'star';state.play.collected[item]=(state.play.collected[item]||0)+1;if(item==='key')state.play.inventory.key++;toast(`You received a ${ENTITY_TYPES[item].name}!`,ENTITY_TYPES[item].icon);}
      else if(rule.action==='win')winGame(rule.value||'Rule completed!');
      else if(rule.action==='spawn')toast(`${rule.value||'Something'} appeared! Add it in the editor to choose its exact spot.`,'✨');
      updatePlayHud();
    }
  }

  function placePlayBlock(){
    const player=state.play.player;const direction=mapScreenInput(0,-1);const x=Math.floor(player.x+direction.x),y=Math.floor(player.y+direction.y);if(!inBounds(state.world,x,y))return;
    if(addBlock(state.world,x,y,state.selectedBlock)){beep('place');toast(`${BLOCKS[state.selectedBlock].name} placed. It will remain in the world.`,'🧱');markDirty();}
  }

  function digPlayBlock(){
    if(!state.play||!state.world.rules.allowPlayBuilding)return;const player=state.play.player;const direction=mapScreenInput(0,-1);const x=Math.floor(player.x+direction.x),y=Math.floor(player.y+direction.y);if(removeBlock(state.world,x,y)){beep('click');toast('Block smashed. It will remain changed.','⛏️');markDirty();}
  }

  function updatePlayHud(){
    if(!state.play)return;const rules=state.world.rules,play=state.play,target=Number(rules.collectTarget)||0,type=rules.collectType||'star';
    dom.hudCollect.textContent=target?`${ENTITY_TYPES[type]?.icon||'⭐'} ${play.collected[type]||0} / ${target}`:`🐾 ${play.rescuedPets}`;
    dom.hudCoins.textContent=`🪙 ${play.collected.coin||0}  🔑 ${play.inventory.key||0}`;
    dom.hudHearts.textContent=`${'❤️'.repeat(Math.max(0,play.hearts))}${'🖤'.repeat(Math.max(0,(Number(rules.hearts)||5)-play.hearts))}`;
    dom.hudTimer.classList.toggle('hidden',!rules.timeLimit);if(rules.timeLimit)dom.hudTimer.textContent=`⏱ ${Math.max(0,Math.ceil(play.timeLeft))}`;
  }

  function updatePlay(dt){
    if(!state.play||state.play.paused||state.play.won)return;state.play.elapsed+=dt;
    if(state.world.rules.timeLimit){state.play.timeLeft-=dt;if(state.play.timeLeft<=0){state.play.timeLeft=Number(state.world.rules.timeLimit);state.play.hearts=Math.max(1,state.play.hearts-1);respawnPlayer('Time ran out! Back to the checkpoint.');}updatePlayHud();}
    updatePlayer(dt);updateEnemiesAndPets(dt);updateGameEntities(dt);
  }

  function showDialogue(name,text,face='🙂',onClose=null){
    if(state.play)state.play.paused=true;dom.dialogueName.textContent=name;dom.dialogueText.textContent=text;dom.dialogueFace.textContent=face;dom.dialogueOverlay.classList.remove('hidden');state.dialogueOnClose=onClose;
  }

  function closeDialogue(){dom.dialogueOverlay.classList.add('hidden');if(state.play&&!state.play.won)state.play.paused=false;const callback=state.dialogueOnClose;state.dialogueOnClose=null;callback?.();}

  // ---------------------------------------------------------------------------
  // AI Magic: offline idea generator plus optional Firebase AI Logic / Gemini
  // ---------------------------------------------------------------------------

  const WORLD_PLAN_SCHEMA_DESCRIPTION = `
Return one JSON object for a safe, cheerful block-world game for an eight-year-old.
The editor supports themes: meadow, island, forest, candy, ice, lava, space, sky, dungeon.
Starter templates: blockQuest, obby, petRescue, treasureIsland, monsterMaze, spaceBase, candyRace, blank.
Blocks: grass, dirt, stone, sand, wood, leaves, brick, ice, snow, candy, metal, crystal, cloud, lava, water.
Things: spawn, goal, checkpoint, star, coin, gem, key, friend, pet, slime, robot, bat, chest, door, portal, jumpPad, spike, sign, tree, flower, torch.
Feature kinds: hill, lake, path, platform, wall, tower, castle, maze, forest, scatter.
Coordinates must stay inside the requested world size. Use at most 14 features, 35 entities and 8 event rules.
Keep all names and dialogue child-safe. No romance, personal-data requests, gambling, realistic weapons, gore, public chat or links.
Make the result playable: include one spawn, one goal where required, reachable terrain, and enough required collectables.
Every field in the requested JSON must be included.`;

  function offlinePlan(prompt,action='world'){
    const text=String(prompt||'').toLowerCase();const seed=seededRandom(`${prompt}-${Date.now()}`);
    let template='blockQuest',theme='meadow';
    if(/obby|parkour|jump|sky/.test(text)){template='obby';theme='sky';}
    else if(/pet|dog|cat|rescue/.test(text)){template='petRescue';theme='forest';}
    else if(/pirate|island|treasure/.test(text)){template='treasureIsland';theme='island';}
    else if(/maze|monster|dungeon/.test(text)){template='monsterMaze';theme='dungeon';}
    else if(/space|moon|robot|alien/.test(text)){template='spaceBase';theme='space';}
    else if(/candy|sweet|lollipop/.test(text)){template='candyRace';theme='candy';}
    else if(/ice|snow|frozen/.test(text)){template='blockQuest';theme='ice';}
    else if(/lava|volcano|fire/.test(text)){template='obby';theme='lava';}
    const collectType=/coin/.test(text)?'coin':/gem|crystal/.test(text)?'gem':/key/.test(text)?'key':'star';
    const rawTitle=(prompt||'Surprise Block Adventure').trim().replace(/[.!?]+$/,'').replace(/^(please\s+)?(make|create|build|invent)\s+(me\s+)?(a|an|the)?\s*/i,'');
    const titleWords=rawTitle.split(/\s+/).filter(Boolean);const kept=[];
    for(const word of titleWords){if((kept.join(' ')+' '+word).trim().length>36)break;kept.push(word);}
    while(kept.length>2&&/^(with|and|the|a|an|to|in|on|of)$/i.test(kept.at(-1)))kept.pop();
    const title=(kept.join(' ')||'Surprise Block Adventure').replace(/\b\w/g,char=>char.toUpperCase());
    const size=action==='area'?state.world.size:22;
    const features=[];const entities=[];
    if(/castle|fort|kingdom/.test(text)){features.push({kind:'castle',x:Math.floor(size*.55),y:Math.floor(size*.40),size:7,height:4,block:'brick'});entities.push({type:'friend',x:Math.floor(size*.5),y:Math.floor(size*.65),name:'Builder Bea',text:'The castle has a hidden treasure room!',link:'',reward:'star'});}
    if(/village|town|house/.test(text)){features.push({kind:'tower',x:Math.floor(size*.35),y:Math.floor(size*.40),size:4,height:3,block:'wood'},{kind:'tower',x:Math.floor(size*.65),y:Math.floor(size*.55),size:4,height:3,block:'brick'});}
    if(/forest|tree|jungle/.test(text))features.push({kind:'forest',x:Math.floor(size*.5),y:Math.floor(size*.5),size:8,height:4,block:'leaves'});
    if(/lake|river|water/.test(text))features.push({kind:'lake',x:Math.floor(size*.45),y:Math.floor(size*.58),size:4,height:1,block:'water'});
    if(/mountain|hill|climb/.test(text))features.push({kind:'hill',x:Math.floor(size*.62),y:Math.floor(size*.35),size:5,height:4,block:theme==='ice'?'snow':'grass'});
    if(!features.length)features.push({kind:seed()>.5?'hill':'forest',x:Math.floor(size*.52),y:Math.floor(size*.48),size:5,height:3,block:theme==='candy'?'candy':'grass'});
    const enemy=/robot/.test(text)?'robot':/bat/.test(text)?'bat':'slime';
    if(/monster|enemy|slime|robot|bat|boss/.test(text))for(let i=0;i<3;i++)entities.push({type:enemy,x:4+Math.floor(seed()*(size-8)),y:4+Math.floor(seed()*(size-8)),name:i===2?'Silly Boss':ENTITY_TYPES[enemy].name,text:'',link:'',reward:'star'});
    if(/pet|dragon|dog|cat/.test(text))entities.push({type:'pet',x:Math.floor(size*.5),y:Math.floor(size*.5),name:/dragon/.test(text)?'Spark the Dragon':'Pixel the Pet',text:'',link:'',reward:'star'});
    return{title,summary:'Built with the safe on-device idea generator. Connect Gemini in Parent Settings for richer custom worlds.',template,theme,size,mission:`Collect 5 ${ENTITY_TYPES[collectType].name.toLowerCase()}s, explore ${title}, and reach the finish flag!`,storyIntro:`Welcome to ${title}! Your block adventure starts now.`,storyEnding:'You solved the quest and became the world builder champion!',collectType,collectTarget:5,hearts:5,timeLimit:template==='obby'?120:0,features,entities,behaviours:[]};
  }

  function sanitisePlan(raw,action='world'){
    const source=raw&&typeof raw==='object'?raw:{};const size=clamp(Math.round(Number(source.size)||state.world?.size||22),10,MAX_WORLD_SIZE);
    const plan={
      title:String(source.title||'AI Block Adventure').slice(0,40),summary:String(source.summary||'AI created a new game idea.').slice(0,300),
      template:TEMPLATES.some(item=>item.id===source.template)?source.template:'blockQuest',theme:THEMES[source.theme]?source.theme:'meadow',size,
      mission:String(source.mission||'Explore, collect treasure and reach the finish flag!').slice(0,180),storyIntro:String(source.storyIntro||'Welcome to your new adventure!').slice(0,300),storyEnding:String(source.storyEnding||'Quest complete!').slice(0,300),
      collectType:['star','coin','gem','key'].includes(source.collectType)?source.collectType:'star',collectTarget:clamp(Math.round(Number(source.collectTarget)||0),0,20),hearts:clamp(Math.round(Number(source.hearts)||5),1,10),timeLimit:[0,30,60,90,120,180,240,300].includes(Number(source.timeLimit))?Number(source.timeLimit):0,
      features:Array.isArray(source.features)?source.features.slice(0,14).map(feature=>({kind:['hill','lake','path','platform','wall','tower','castle','maze','forest','scatter'].includes(feature?.kind)?feature.kind:'hill',x:clamp(Math.round(Number(feature?.x)||size/2),1,size-2),y:clamp(Math.round(Number(feature?.y)||size/2),1,size-2),size:clamp(Math.round(Number(feature?.size)||3),1,10),height:clamp(Math.round(Number(feature?.height)||2),1,MAX_HEIGHT),block:BLOCKS[feature?.block]&&feature.block!=='void'?feature.block:'grass'})):[],
      entities:Array.isArray(source.entities)?source.entities.slice(0,35).flatMap(item=>ENTITY_TYPES[item?.type]?[{type:item.type,x:clamp(Number(item.x)||size/2,.5,size-.5),y:clamp(Number(item.y)||size/2,.5,size-.5),name:String(item.name||ENTITY_TYPES[item.type].name).slice(0,40),text:String(item.text||'').slice(0,400),link:String(item.link||'purple').slice(0,30),reward:['star','coin','gem','key'].includes(item.reward)?item.reward:'star'}]:[]):[],
      behaviours:Array.isArray(source.behaviours)?source.behaviours.slice(0,8).flatMap(rule=>['collect','touch','talk','timer','start','allPets'].includes(rule?.trigger)&&['message','openDoor','spawn','win','weather','give'].includes(rule?.action)?[{trigger:rule.trigger,subject:String(rule.subject||'star').slice(0,30),action:rule.action,value:String(rule.value||'Great job!').slice(0,250)}]:[]):[]
    };
    if(action==='character'&&!plan.entities.some(item=>item.type==='friend'))plan.entities=[{type:'friend',x:state.selectedCell?.x+.5||state.world.size/2,y:state.selectedCell?.y+.5||state.world.size/2,name:'New Friend',text:'Hello, builder!',link:'',reward:'star'}];
    return plan;
  }

  function applyFeature(world,feature,areaMode=false){
    let{x,y,size,height,block,kind}=feature;if(areaMode&&state.selectedCell){const dx=state.selectedCell.x-Math.floor(world.size/2),dy=state.selectedCell.y-Math.floor(world.size/2);x=clamp(x+dx,1,world.size-2);y=clamp(y+dy,1,world.size-2);}
    if(kind==='hill')addHill(world,x,y,size,height,block);
    else if(kind==='lake')addLake(world,x,y,size,block==='lava'?'lava':'water');
    else if(kind==='forest')for(let i=0;i<Math.min(35,size*4);i++){const a=Math.random()*Math.PI*2,r=Math.random()*size;plantTree(world,Math.round(x+Math.cos(a)*r),Math.round(y+Math.sin(a)*r),clamp(height,3,5));}
    else if(kind==='castle')addCastle(world,x,y,size,height,block);
    else if(kind==='maze')addMaze(world,clamp(x-Math.floor(size/2),1,world.size-4),clamp(y-Math.floor(size/2),1,world.size-4),clamp(size*2+1,5,world.size-2),clamp(size*2+1,5,world.size-2),block,`${x}-${y}-${Date.now()}`);
    else if(kind==='tower'){const r=Math.max(1,Math.floor(size/2));addRect(world,x-r,y-r,x+r,y+r,height,block,true);}
    else if(kind==='platform'){carveCircle(world,x,y,size,height,block,block);}
    else if(kind==='wall'){for(let i=-size;i<=size;i++)setHeight(world,clamp(x+i,0,world.size-1),y,height,block,block);}
    else if(kind==='path'){addPath(world,[[clamp(x-size,0,world.size-1),clamp(y+size,0,world.size-1)],[x,y],[clamp(x+size,0,world.size-1),clamp(y-size,0,world.size-1)]],1,block);}
    else if(kind==='scatter')for(let i=0;i<size*3;i++){const px=clamp(Math.round(x+(Math.random()-.5)*size*2),0,world.size-1),py=clamp(Math.round(y+(Math.random()-.5)*size*2),0,world.size-1);setTop(world,px,py,block);}
  }

  function applyAiPlan(plan,action){
    plan=sanitisePlan(plan,action);const before=snapshotWorld();
    if(action==='world'||action==='surprise'){
      const generated=generateTemplate(plan.template,`${plan.title}-${Date.now()}`);generated.id=uid('world');generated.name=plan.title;generated.theme=plan.theme;generated.weather=THEMES[plan.theme]?.weather||'clear';
      if(plan.size!==generated.size) { state.world=generated; resizeWorldData(plan.size); } else state.world=generated;
      state.world.rules.mission=plan.mission;state.world.rules.collectType=plan.collectType;state.world.rules.collectTarget=plan.collectTarget;state.world.rules.hearts=plan.hearts;state.world.rules.timeLimit=plan.timeLimit;state.world.story.intro=plan.storyIntro;state.world.story.ending=plan.storyEnding;
      for(const feature of plan.features)applyFeature(state.world,feature,false);
      for(const item of plan.entities)addPlanEntity(state.world,item,false);
      state.world.behaviours.push(...plan.behaviours.map(rule=>({...rule,id:uid('rule'),once:true})));
      ensureCollectables(state.world,plan.collectType,plan.collectTarget);ensureEssentialEntities(state.world);
      state.undo.push({world:before,label:'AI make whole world'});state.redo.length=0;fitCamera();
    }else if(action==='area'){
      for(const feature of plan.features)applyFeature(state.world,feature,true);for(const item of plan.entities)addPlanEntity(state.world,item,true);commitHistory(before,'AI build area');
    }else if(action==='quest'){
      state.world.name=plan.title;state.world.rules.mission=plan.mission;state.world.rules.collectType=plan.collectType;state.world.rules.collectTarget=plan.collectTarget;state.world.rules.hearts=plan.hearts;state.world.rules.timeLimit=plan.timeLimit;state.world.story.intro=plan.storyIntro;state.world.story.ending=plan.storyEnding;state.world.behaviours.push(...plan.behaviours.map(rule=>({...rule,id:uid('rule'),once:true})));ensureCollectables(state.world,plan.collectType,plan.collectTarget);commitHistory(before,'AI invent quest');
    }else if(action==='character'){
      const friend=plan.entities.find(item=>item.type==='friend')||plan.entities[0];if(friend)addPlanEntity(state.world,friend,true);commitHistory(before,'AI make character');
    }
    state.world.updatedAt=nowIso();state.aiResult={title:plan.title,message:plan.summary};markDirty();refreshAllUi();beep('ai');toast('AI creation added. Press Play to test it!','✨');
  }

  function addPlanEntity(world,item,nearSelected){
    let x=item.x,y=item.y;if(nearSelected&&state.selectedCell){x=clamp(state.selectedCell.x+.5+(item.x-world.size/2)*.3,.5,world.size-.5);y=clamp(state.selectedCell.y+.5+(item.y-world.size/2)*.3,.5,world.size-.5);}
    const props={name:item.name,link:item.link,reward:item.reward};if(item.type==='friend')props.dialogue=item.text;if(item.type==='sign')props.message=item.text;
    if(ENTITY_TYPES[item.type]?.unique)world.entities=world.entities.filter(entity=>entity.type!==item.type);return addEntity(world,item.type,x,y,props);
  }

  function ensureCollectables(world,type,target){
    const current=world.entities.filter(entity=>entity.type===type).length;const random=seededRandom(`${world.id}-${type}`);
    for(let i=current;i<target;i++){let x=2+Math.floor(random()*(world.size-4)),y=2+Math.floor(random()*(world.size-4));if(!columnHeight(world,x,y))setHeight(world,x,y,2,world.theme==='space'?'metal':'grass');addEntity(world,type,x+.5,y+.5);}
  }

  async function runAiAction(action){
    if(state.aiBusy)return;let prompt=String($('#aiPrompt',dom.panelContent)?.value||state.aiPrompt||'').trim();
    if(action==='surprise'&&!prompt)prompt=['A cloud castle obby with a pet dragon','A pirate treasure island with secret caves','A robot moon base rescue mission','A candy maze with silly slimes'][Math.floor(Math.random()*4)];
    if(action!=='surprise'&&!prompt){toast('Tell AI what you want first.','💬');$('#aiPrompt',dom.panelContent)?.focus();return;}
    state.aiPrompt=prompt;state.aiBusy=true;state.aiResult=null;renderActivePanel();
    try{
      if(action==='cover'){
        if(!state.firebase.bridge||!state.firebase.user)throw new Error('Real Gemini image generation needs Parent Settings and Google sign-in.');
        const image=await state.firebase.bridge.generateCover(`${prompt}. Create bright, polished landscape cover art for a child-made block world game named "${state.world.name}". Isometric toy blocks, no logos, no copyrighted characters, no scary violence, no small text.`);
        performWorldChange('AI cover art',()=>state.world.coverArt=image);state.aiResult={title:'Cover art ready',message:'Gemini made a private cover image for this world.'};toast('Gemini cover art created.','🎨');
      }else{
        let plan;
        if(state.firebase.bridge&&state.firebase.user)plan=await state.firebase.bridge.generateWorldPlan(prompt,action,state.world,state.selectedCell);
        else{await sleep(650);plan=offlinePlan(prompt,action);}
        applyAiPlan(plan,action);
      }
    }catch(error){state.aiResult={title:'AI could not finish',message:readableError(error)};toast(readableError(error),'⚠️');}
    finally{state.aiBusy=false;renderActivePanel();}
  }

  function startVoicePrompt(){
    const Recognition=window.SpeechRecognition||window.webkitSpeechRecognition;if(!Recognition){toast('Voice ideas are not supported by this browser. Typing still works.','🎤');return;}
    if(state.speechRecognition){state.speechRecognition.stop();return;}
    const recognition=new Recognition();state.speechRecognition=recognition;recognition.lang='en-AU';recognition.interimResults=true;recognition.continuous=false;
    const button=$('#voicePromptButton',dom.panelContent);button?.classList.add('listening');
    recognition.onresult=event=>{const text=[...event.results].map(result=>result[0].transcript).join(' ');state.aiPrompt=text;const input=$('#aiPrompt',dom.panelContent);if(input)input.value=text;};
    recognition.onerror=()=>toast('I could not hear that clearly. Try again or type the idea.','🎤');
    recognition.onend=()=>{state.speechRecognition=null;$('#voicePromptButton',dom.panelContent)?.classList.remove('listening');};recognition.start();
  }

  // ---------------------------------------------------------------------------
  // Parent connection: Firebase Authentication, Firestore and Firebase AI Logic
  // ---------------------------------------------------------------------------

  class FirebaseBridge {
    constructor(settings){this.settings=settings;this.modules=null;this.app=null;this.auth=null;this.db=null;this.ai=null;this.user=null;}

    async initialise(){
      const base=`https://www.gstatic.com/firebasejs/${FIREBASE_VERSION}`;
      const [appModule,authModule,firestoreModule,aiModule,appCheckModule]=await Promise.all([
        import(`${base}/firebase-app.js`),import(`${base}/firebase-auth.js`),import(`${base}/firebase-firestore.js`),import(`${base}/firebase-ai.js`),import(`${base}/firebase-app-check.js`)
      ]);
      this.modules={appModule,authModule,firestoreModule,aiModule,appCheckModule};
      const config=this.settings.firebaseConfig;
      const appName=`sparkforge-${String(config.projectId||'project').replace(/[^a-z0-9-]/gi,'').slice(0,25)}`;
      this.app=appModule.getApps().find(app=>app.name===appName)||appModule.initializeApp(config,appName);

      if(this.settings.appCheckSiteKey){
        if(this.settings.debugAppCheck&&(location.hostname==='localhost'||location.hostname==='127.0.0.1'))self.FIREBASE_APPCHECK_DEBUG_TOKEN=true;
        try{
          appCheckModule.initializeAppCheck(this.app,{provider:new appCheckModule.ReCaptchaEnterpriseProvider(this.settings.appCheckSiteKey),isTokenAutoRefreshEnabled:true});
        }catch(error){if(!/already exists|already initialized/i.test(String(error?.message)))throw error;}
      }

      this.auth=authModule.getAuth(this.app);this.db=firestoreModule.getFirestore(this.app);
      this.ai=aiModule.getAI(this.app,{backend:new aiModule.GoogleAIBackend()});
      try{await authModule.setPersistence(this.auth,authModule.browserLocalPersistence);}catch{}
      try{await authModule.getRedirectResult(this.auth);}catch(error){if(!/no-auth-event/i.test(String(error?.code)))throw error;}
      authModule.onAuthStateChanged(this.auth,user=>{
        this.user=user||null;state.firebase.user=this.user;state.firebase.connected=Boolean(this.user);updateAccountUi();if(state.activeTab==='ai'||state.activeTab==='worlds')renderActivePanel();
      });
      await this.auth.authStateReady?.();this.user=this.auth.currentUser;return this;
    }

    async signIn(){
      const authModule=this.modules.authModule;const provider=new authModule.GoogleAuthProvider();provider.setCustomParameters({prompt:'select_account'});
      const preferRedirect=matchMedia('(pointer: coarse)').matches&&innerWidth<900;
      if(preferRedirect){await authModule.signInWithRedirect(this.auth,provider);return null;}
      try{
        const result=await authModule.signInWithPopup(this.auth,provider);this.user=result.user;return result.user;
      }catch(error){
        if(['auth/popup-blocked','auth/operation-not-supported-in-this-environment'].includes(error?.code)){await authModule.signInWithRedirect(this.auth,provider);return null;}
        throw error;
      }
    }
    async signOut(){await this.modules.authModule.signOut(this.auth);this.user=null;}

    requireUser(){const user=this.auth?.currentUser||this.user;if(!user)throw new Error('A parent must sign in with Google first.');return user;}

    async saveWorld(world){
      const user=this.requireUser();const clean=deepClone(world);
      if(clean.coverArt&&clean.coverArt.length>220000)clean.coverArt=null;
      const json=JSON.stringify(clean);if(json.length>850000)throw new Error('This world is too large for one cloud save. Export it as a world file instead.');
      const {doc,setDoc,serverTimestamp}=this.modules.firestoreModule;
      await setDoc(doc(this.db,'users',user.uid,'projects',clean.id),{name:clean.name,theme:clean.theme,updatedAt:serverTimestamp(),updatedAtClient:nowIso(),appVersion:APP_VERSION,data:json},{merge:true});
    }

    async listWorlds(){
      const user=this.requireUser();const {collection,getDocs,query,orderBy,limit}=this.modules.firestoreModule;
      const snapshot=await getDocs(query(collection(this.db,'users',user.uid,'projects'),orderBy('updatedAtClient','desc'),limit(30)));
      return snapshot.docs.map(docSnap=>({id:docSnap.id,...docSnap.data(),data:undefined}));
    }

    async loadWorld(id){
      const user=this.requireUser();const {doc,getDoc}=this.modules.firestoreModule;const snapshot=await getDoc(doc(this.db,'users',user.uid,'projects',id));if(!snapshot.exists())throw new Error('That cloud world no longer exists.');
      const data=snapshot.data();return normaliseWorld(JSON.parse(data.data));
    }

    worldPlanSchema(){
      const {Schema}=this.modules.aiModule;
      const enumOf=values=>Schema.enumString({enum:values});
      return Schema.object({properties:{
        title:Schema.string(),summary:Schema.string(),template:enumOf(TEMPLATES.map(item=>item.id)),theme:enumOf(Object.keys(THEMES)),size:Schema.integer(),mission:Schema.string(),storyIntro:Schema.string(),storyEnding:Schema.string(),collectType:enumOf(['star','coin','gem','key']),collectTarget:Schema.integer(),hearts:Schema.integer(),timeLimit:Schema.integer(),
        features:Schema.array({maxItems:14,items:Schema.object({properties:{kind:enumOf(['hill','lake','path','platform','wall','tower','castle','maze','forest','scatter']),x:Schema.integer(),y:Schema.integer(),size:Schema.integer(),height:Schema.integer(),block:enumOf(Object.keys(BLOCKS).filter(id=>id!=='void'))}})}),
        entities:Schema.array({maxItems:35,items:Schema.object({properties:{type:enumOf(Object.keys(ENTITY_TYPES)),x:Schema.number(),y:Schema.number(),name:Schema.string(),text:Schema.string(),link:Schema.string(),reward:enumOf(['star','coin','gem','key'])}})}),
        behaviours:Schema.array({maxItems:8,items:Schema.object({properties:{trigger:enumOf(['collect','touch','talk','timer','start','allPets']),subject:Schema.string(),action:enumOf(['message','openDoor','spawn','win','weather','give']),value:Schema.string()}})})
      }});
    }

    async generateWorldPlan(prompt,action,world,selectedCell){
      this.requireUser();const {getGenerativeModel}=this.modules.aiModule;
      const model=getGenerativeModel(this.ai,{model:this.settings.aiModel||'gemini-3.7-flash',generationConfig:{responseMimeType:'application/json',responseSchema:this.worldPlanSchema(),temperature:.9,maxOutputTokens:5000}});
      const current={name:world.name,size:world.size,theme:world.theme,mission:world.rules.mission,selectedCell:selectedCell||{x:Math.floor(world.size/2),y:Math.floor(world.size/2)},existingThings:world.entities.reduce((map,item)=>(map[item.type]=(map[item.type]||0)+1,map),{})};
      const actionInstructions={world:'Create a complete replacement world.',area:'Design additions for the selected area without requiring the rest of the world to be replaced.',quest:'Concentrate on the title, story, mission, required items and event rules. Features and entities may be minimal.',character:'Create one memorable friendly character with a short, funny, helpful line. Put it near the selected cell.'};
      const fullPrompt=`${WORLD_PLAN_SCHEMA_DESCRIPTION}\nTask: ${actionInstructions[action]||actionInstructions.world}\nCurrent editor context: ${JSON.stringify(current)}\nChild's idea: ${prompt}`;
      const result=await model.generateContent(fullPrompt);const text=result.response.text();const parsed=safeJsonParse(text);if(!parsed)throw new Error('Gemini returned a plan that the editor could not read. Try a simpler idea.');return sanitisePlan(parsed,action);
    }

    async generateCover(prompt){
      this.requireUser();const {getGenerativeModel,ResponseModality}=this.modules.aiModule;
      const model=getGenerativeModel(this.ai,{model:'gemini-3.1-flash-image',generationConfig:{responseModalities:[ResponseModality.IMAGE]}});
      const result=await model.generateContent(prompt);const part=result.response.inlineDataParts?.()?.[0]?.inlineData;if(!part?.data)throw new Error('Gemini did not return an image. The prompt may have been blocked.');
      return resizeDataImage(`data:${part.mimeType||'image/png'};base64,${part.data}`,768,432,.84);
    }
  }

  function parentPinHash(value){
    let hash=2166136261;for(const char of String(value)){hash^=char.charCodeAt(0);hash=Math.imul(hash,16777619);}return(hash>>>0).toString(36);
  }

  function validateFirebaseSettings(raw){
    const firebaseConfig=typeof raw.firebaseConfig==='string'?safeJsonParse(raw.firebaseConfig):raw.firebaseConfig;
    if(!firebaseConfig||typeof firebaseConfig!=='object')throw new Error('Paste the Firebase web configuration as valid JSON.');
    for(const field of ['apiKey','authDomain','projectId','appId'])if(!String(firebaseConfig[field]||'').trim())throw new Error(`Firebase config is missing ${field}.`);
    return{firebaseConfig,appCheckSiteKey:String(raw.appCheckSiteKey||'').trim(),debugAppCheck:Boolean(raw.debugAppCheck),aiModel:String(raw.aiModel||'gemini-3.7-flash').trim(),parentPinHash:String(raw.parentPinHash||'')};
  }

  async function initialiseFirebase(settings=state.firebase.config,quiet=false){
    if(!settings)return null;
    try{
      settings=validateFirebaseSettings(settings);state.firebase.config=settings;state.firebase.error=null;
      const bridge=await new FirebaseBridge(settings).initialise();state.firebase.bridge=bridge;state.firebase.user=bridge.user;state.firebase.connected=Boolean(bridge.user);if(!quiet)toast('Google and Gemini connection is ready.','✅');updateAccountUi();return bridge;
    }catch(error){state.firebase.bridge=null;state.firebase.error=readableError(error);if(!quiet)toast(`Connection failed: ${readableError(error)}`,'⚠️');updateAccountUi();return null;}
  }

  function updateAccountUi(){
    if(!dom.accountAvatar)return;const user=state.firebase.user;
    if(user){dom.accountLabel.textContent=user.displayName?.split(' ')[0]||'Google';dom.accountAvatar.innerHTML=user.photoURL?`<img src="${escapeHtml(user.photoURL)}" alt="">`:escapeHtml((user.displayName||user.email||'G')[0].toUpperCase());}
    else{dom.accountLabel.textContent=state.firebase.config?'Sign in':'Parent';dom.accountAvatar.textContent='P';}
  }

  function requestParentUnlock(onUnlocked){
    const hash=state.firebase.config?.parentPinHash;if(!hash||state.parentUnlocked){state.parentUnlocked=true;onUnlocked();return;}
    openModal(`<h2>Parent check</h2><p>Enter the local parent PIN to change Google or AI settings.</p><label class="form-field"><span>Parent PIN</span><input id="parentUnlockPin" type="password" inputmode="numeric" maxlength="8" autocomplete="off"></label><div id="parentUnlockError" class="notice danger hidden">That PIN is not correct.</div><button id="parentUnlockButton" class="primary-action" type="button">Unlock settings</button>`,()=>{
      const unlock=()=>{if(parentPinHash($('#parentUnlockPin').value)===hash){state.parentUnlocked=true;closeModal();onUnlocked();}else $('#parentUnlockError').classList.remove('hidden');};
      $('#parentUnlockButton')?.addEventListener('click',unlock);$('#parentUnlockPin')?.addEventListener('keydown',event=>{if(event.key==='Enter')unlock();});
    });
  }

  function openParentSetup(reason='settings'){
    requestParentUnlock(()=>renderParentSetup(reason));
  }

  function renderParentSetup(reason){
    const saved=state.firebase.config||{};const configText=saved.firebaseConfig?JSON.stringify(saved.firebaseConfig,null,2):'';const fileWarning=location.protocol==='file:'?'<div class="notice warning"><strong>Google sign-in will not work from file://.</strong> Start the included local server, then open the localhost address.</div>':'';
    openModal(`<h2>🔒 Parent: Google + Gemini setup</h2>
      <p>Google sign-in identifies the parent and protects private cloud saves. It does <b>not</b> automatically grant Gemini access. Gemini is connected through a parent-owned Firebase project so no private AI key is placed in this game maker.</p>
      ${fileWarning}
      <div class="notice"><strong>One-time Firebase setup:</strong> Create a Firebase project, add a Web app, enable Google Authentication, create Firestore, open AI Logic and choose the Gemini Developer API. For production, enable App Check.</div>
      <label class="form-field"><span>Firebase web configuration JSON</span><textarea id="firebaseConfigInput" spellcheck="false" placeholder='{"apiKey":"...","authDomain":"...","projectId":"...","appId":"..."}'>${escapeHtml(configText)}</textarea><div class="form-help">Firebase's web config identifies the project; it is not a Gemini secret key. Do not paste a service-account key.</div></label>
      <label class="form-field"><span>App Check reCAPTCHA Enterprise site key</span><input id="appCheckKeyInput" value="${escapeHtml(saved.appCheckSiteKey||'')}" placeholder="Recommended before children use real AI"></label>
      <label class="form-field"><span>Gemini world-planning model</span><select id="aiModelInput"><option value="gemini-3.7-flash" ${(saved.aiModel||'gemini-3.7-flash')==='gemini-3.7-flash'?'selected':''}>Gemini 3.7 Flash</option><option value="gemini-3.1-pro-preview" ${saved.aiModel==='gemini-3.1-pro-preview'?'selected':''}>Gemini 3.1 Pro Preview (billing)</option><option value="gemini-3.5-flash-lite" ${saved.aiModel==='gemini-3.5-flash-lite'?'selected':''}>Gemini 3.5 Flash Lite</option></select></label>
      <div class="toggle-row"><div class="toggle-copy"><strong>Local App Check debug mode</strong><small>Use only on localhost. Register the printed debug token in Firebase.</small></div><button id="debugAppCheckToggle" class="switch ${saved.debugAppCheck?'on':''}" type="button" aria-pressed="${Boolean(saved.debugAppCheck)}"></button></div>
      <label class="form-field"><span>${saved.parentPinHash?'Change local parent PIN (optional)':'Set a local parent PIN (optional)'}</span><input id="parentPinInput" type="password" inputmode="numeric" maxlength="8" placeholder="4–8 digits"><div class="form-help">This only stops casual changes by a child on this device. It is not account security.</div></label>
      <div id="parentSetupError" class="notice danger ${state.firebase.error?'':'hidden'}">${escapeHtml(state.firebase.error||'')}</div>
      <button id="saveFirebaseButton" class="primary-action" type="button">Save and connect</button>
      <div class="inline-actions"><button id="googleSignInButton" class="secondary-action" type="button" ${state.firebase.bridge?'':'disabled'}>${state.firebase.user?'✅ Google connected':'G Sign in with Google'}</button><button id="clearFirebaseButton" class="danger-action" type="button">Remove setup</button></div>
      ${state.firebase.user?`<div class="notice success"><strong>Connected:</strong> ${escapeHtml(state.firebase.user.displayName||state.firebase.user.email)}. Worlds are saved under this account's private user ID.</div>`:''}
    `,()=>{
      $('#debugAppCheckToggle')?.addEventListener('click',event=>event.currentTarget.classList.toggle('on'));
      $('#saveFirebaseButton')?.addEventListener('click',async()=>{
        const errorBox=$('#parentSetupError');errorBox.classList.add('hidden');
        try{
          const pin=$('#parentPinInput').value.trim();if(pin&&!/^\d{4,8}$/.test(pin))throw new Error('The optional parent PIN must be 4 to 8 digits.');
          const settings=validateFirebaseSettings({firebaseConfig:$('#firebaseConfigInput').value,appCheckSiteKey:$('#appCheckKeyInput').value,debugAppCheck:$('#debugAppCheckToggle').classList.contains('on'),aiModel:$('#aiModelInput').value,parentPinHash:pin?parentPinHash(pin):(saved.parentPinHash||'')});
          safeStorageSet(FIREBASE_KEY,settings);state.firebase.config=settings;$('#saveFirebaseButton').disabled=true;$('#saveFirebaseButton').textContent='Connecting…';const bridge=await initialiseFirebase(settings,true);
          if(!bridge)throw new Error(state.firebase.error||'Firebase could not connect.');toast('Parent connection saved. Now sign in with Google.','✅');closeModal();openAccountMenu();
        }catch(error){errorBox.textContent=readableError(error);errorBox.classList.remove('hidden');$('#saveFirebaseButton').disabled=false;$('#saveFirebaseButton').textContent='Save and connect';}
      });
      $('#googleSignInButton')?.addEventListener('click',async()=>{if(!state.firebase.bridge)return;try{const user=await state.firebase.bridge.signIn();if(user){toast('Google account connected.','✅');closeModal();refreshAllUi();}}catch(error){toast(readableError(error),'⚠️');}});
      $('#clearFirebaseButton')?.addEventListener('click',()=>confirmAction('Remove Google and Gemini setup?','Device worlds stay here, but cloud and real AI buttons will stop working.',()=>{localStorage.removeItem(FIREBASE_KEY);state.firebase={bridge:null,config:null,user:null,connected:false,error:null};state.parentUnlocked=false;closeModal();refreshAllUi();toast('Google and Gemini setup removed.','🧹');}));
    });
  }

  function openAccountMenu(){
    const user=state.firebase.user;
    openModal(`<h2>${user?'Google account':'Parent account'}</h2><p>${user?'Private cloud saves and Gemini are connected through this parent account.':'Connect a parent Google account through Firebase for private cloud saves and real Gemini generation.'}</p>
      ${user?`<div class="notice success"><strong>${escapeHtml(user.displayName||'Connected')}</strong><br>${escapeHtml(user.email||'')}</div><button id="accountCloudSave" class="primary-action" type="button">☁️ Save this world privately</button><button id="accountSignOut" class="secondary-action" type="button">Sign out of Google</button>`:`<button id="accountConnect" class="primary-action" type="button">${state.firebase.bridge?'G Sign in with Google':'Set up Google + Gemini'}</button>`}
      <button id="accountSettings" class="secondary-action" type="button">🔒 Parent settings</button>`,()=>{
      $('#accountCloudSave')?.addEventListener('click',async()=>{await saveToCloud();closeModal();});
      $('#accountSignOut')?.addEventListener('click',async()=>{await state.firebase.bridge?.signOut();closeModal();toast('Signed out of Google. Device worlds are still here.','👋');});
      $('#accountConnect')?.addEventListener('click',async()=>{if(state.firebase.bridge){try{const user=await state.firebase.bridge.signIn();if(user){closeModal();toast('Google account connected.','✅');}}catch(error){toast(readableError(error),'⚠️');}}else{closeModal();openParentSetup('account');}});
      $('#accountSettings')?.addEventListener('click',()=>{closeModal();openParentSetup('settings');});
    });
  }

  function resizeDataImage(dataUrl,maxWidth,maxHeight,quality=.85){
    return new Promise((resolve,reject)=>{const image=new Image();image.onload=()=>{const scale=Math.min(1,maxWidth/image.width,maxHeight/image.height);const canvas=document.createElement('canvas');canvas.width=Math.max(1,Math.round(image.width*scale));canvas.height=Math.max(1,Math.round(image.height*scale));const ctx=canvas.getContext('2d');ctx.drawImage(image,0,0,canvas.width,canvas.height);resolve(canvas.toDataURL('image/jpeg',quality));};image.onerror=()=>reject(new Error('The generated image could not be read.'));image.src=dataUrl;});
  }

  // ---------------------------------------------------------------------------
  // Project and standalone-game export
  // ---------------------------------------------------------------------------

  function exportWorldFile(){
    saveCurrentWorld(false);const json=JSON.stringify(normaliseWorld(state.world),null,2);downloadFile(`${slugify(state.world.name)}.sparkworld`,json,'application/json');toast('Editable world file exported.','📦');
  }

  async function sourceText(kind){
    if(kind==='css'){
      const inline=document.querySelector('style[data-sparkforge-style]');if(inline?.textContent?.trim())return inline.textContent;
      try{return await(await fetch('styles.css')).text();}catch{}
      try{return [...document.styleSheets].flatMap(sheet=>[...sheet.cssRules].map(rule=>rule.cssText)).join('\n');}catch{throw new Error('Could not pack the stylesheet. Run SparkForge from the included local server, then export again.');}
    }
    const inline=document.querySelector('script[data-sparkforge-runtime]');if(inline?.textContent?.trim())return inline.textContent;
    try{return await(await fetch('app.js')).text();}catch{throw new Error('Could not pack the game engine. Run SparkForge from the included local server, then export again.');}
  }

  async function exportPlayableGame(){
    try{
      saveCurrentWorld(false);setSaveState('Packing playable game…','saving');
      const [css,js]=await Promise.all([sourceText('css'),sourceText('js')]);
      const clone=document.documentElement.cloneNode(true);clone.querySelectorAll('link[rel="stylesheet"],link[rel="manifest"],link[rel="icon"],link[rel="apple-touch-icon"]').forEach(node=>node.remove());clone.querySelectorAll('script[src],script[data-sparkforge-runtime]').forEach(node=>node.remove());
      const style=document.createElement('style');style.setAttribute('data-sparkforge-style','');style.textContent=css;clone.querySelector('head').appendChild(style);
      const boot=clone.querySelector('#sparkforge-boot');boot.textContent=JSON.stringify({playOnly:true,world:normaliseWorld(state.world)}).replace(/</g,'\\u003c');
      const runtime=document.createElement('script');runtime.setAttribute('data-sparkforge-runtime','');runtime.textContent=js.replace(/<\/script/gi,'<\\/script');clone.querySelector('body').appendChild(runtime);
      clone.querySelector('body').className='play-only';clone.querySelector('#welcomeModal')?.classList.add('hidden');clone.querySelector('#genericModal')?.classList.add('hidden');clone.querySelector('#dialogueOverlay')?.classList.add('hidden');clone.querySelector('#victoryOverlay')?.classList.add('hidden');
      const clonedToasts=clone.querySelector('#toastStack');if(clonedToasts)clonedToasts.innerHTML='';
      const title=clone.querySelector('title');if(title)title.textContent=state.world.name;
      const html='<!doctype html>\n'+clone.outerHTML;downloadFile(`${slugify(state.world.name)}-play.html`,html,'text/html');setSaveState('Saved on this device','');toast('Standalone game exported. It works offline.','🎮');
    }catch(error){setSaveState('Export failed','saving');toast(readableError(error),'⚠️');}
  }

  // ---------------------------------------------------------------------------
  // Application startup and global input
  // ---------------------------------------------------------------------------

  function cacheDom(){
    const ids=['appShell','topbar','logoButton','projectTitle','saveState','undoButton','redoButton','soundButton','quickSaveButton','aiTopButton','playButton','accountButton','accountAvatar','accountLabel','mainNav','sidePanel','panelHeader','panelContent','stage','worldCanvas','stageHint','stageHintIcon','stageHintText','rotateLeftButton','homeCameraButton','rotateRightButton','zoomOutButton','zoomInButton','selectionCard','playHud','hudMission','hudCollect','hudCoins','hudHearts','hudTimer','interactionPrompt','mobileControls','mobileJump','mobileAction','playTopActions','restartPlayButton','leavePlayButton','inspector','inspectorContent','toastStack','welcomeModal','welcomeClose','templateGrid','continueLastButton','genericModal','genericModalCard','genericModalClose','genericModalContent','dialogueOverlay','dialogueFace','dialogueName','dialogueText','dialogueNext','victoryOverlay','victoryStars','victoryTitle','victoryText','victoryReplay','victoryBuild','projectImportInput'];
    ids.forEach(id=>dom[id]=document.getElementById(id));
  }

  function editableTarget(target){return target instanceof HTMLElement&&(target.matches('input,textarea,select,[contenteditable="true"]')||Boolean(target.closest('input,textarea,select,[contenteditable="true"]')));}

  function handleKeyDown(event){
    const editing=editableTarget(event.target);
    if(event.ctrlKey||event.metaKey){
      if(event.code==='KeyS'){event.preventDefault();saveCurrentWorld(true);return;}
      if(!editing&&event.code==='KeyZ'){event.preventDefault();event.shiftKey?redo():undo();return;}
      if(!editing&&event.code==='KeyY'){event.preventDefault();redo();return;}
    }
    if(event.code==='Escape'){
      if(!dom.genericModal.classList.contains('hidden')){closeModal();return;}
      if(!dom.dialogueOverlay.classList.contains('hidden')){closeDialogue();return;}
      if(state.play&&!state.playOnly){stopPlay();return;}
    }
    if(editing)return;
    state.keys[event.code]=true;
    if(['ArrowUp','ArrowDown','ArrowLeft','ArrowRight','Space'].includes(event.code))event.preventDefault();
    if(state.play){
      if(event.code==='Space'&&!event.repeat)state.keys.jumpQueued=true;
      if((event.code==='KeyE'||event.code==='Enter')&&!event.repeat){if(!dom.dialogueOverlay.classList.contains('hidden'))closeDialogue();else playAction();}
      if(event.code==='KeyR'&&!event.repeat)restartPlay();
      if(event.code==='KeyQ'&&!event.repeat&&state.world.rules.allowPlayBuilding)placePlayBlock();
      if(event.code==='KeyF'&&!event.repeat&&state.world.rules.allowPlayBuilding)digPlayBlock();
      if(event.code==='KeyP'&&!event.repeat&&!state.playOnly)stopPlay();
      return;
    }
    if(event.code==='KeyP'&&!event.repeat)startPlay();
    if(event.code==='Digit1'){state.tool='add';state.activeTab='build';setActiveTab('build');}
    if(event.code==='Digit2'){state.tool='dig';state.activeTab='build';setActiveTab('build');}
    if(event.code==='Digit3'){state.tool='paint';state.activeTab='build';setActiveTab('build');}
    if(event.code==='Digit4'){state.tool='select';state.activeTab='build';setActiveTab('build');}
    if((event.code==='Delete'||event.code==='Backspace')&&state.selectedEntityId&&!event.repeat){const id=state.selectedEntityId;performWorldChange('Remove selected thing',()=>{state.world.entities=state.world.entities.filter(entity=>entity.id!==id);state.selectedEntityId=null;});}
  }

  function handleKeyUp(event){state.keys[event.code]=false;if(event.code==='Space')state.keys.Space=false;}

  function setupMobileControls(){
    $$('[data-move]',dom.mobileControls).forEach(button=>{
      const key=button.dataset.move;const down=event=>{state.mobileKeys[key]=true;button.setPointerCapture?.(event.pointerId);event.preventDefault();};const up=event=>{state.mobileKeys[key]=false;event.preventDefault();};
      button.addEventListener('pointerdown',down);button.addEventListener('pointerup',up);button.addEventListener('pointercancel',up);button.addEventListener('pointerleave',up);
    });
    dom.mobileJump.addEventListener('pointerdown',event=>{state.mobileKeys.jumpQueued=true;event.preventDefault();});
    dom.mobileAction.addEventListener('pointerdown',event=>{playAction();event.preventDefault();});
  }

  function setupEvents(){
    $$('.nav-tab').forEach(button=>button.addEventListener('click',()=>setActiveTab(button.dataset.tab)));
    dom.undoButton.addEventListener('click',undo);dom.redoButton.addEventListener('click',redo);
    dom.soundButton.addEventListener('click',()=>{state.sound=!state.sound;dom.soundButton.textContent=state.sound?'🔊':'🔇';safeStorageSet(SETTINGS_KEY,{...safeStorageGet(SETTINGS_KEY,{}),sound:state.sound});if(state.sound)beep('collect');});
    dom.quickSaveButton.addEventListener('click',event=>event.shiftKey&&state.firebase.user?saveToCloud():saveCurrentWorld(true));
    dom.aiTopButton.addEventListener('click',()=>setActiveTab('ai'));dom.playButton.addEventListener('click',togglePlay);dom.accountButton.addEventListener('click',openAccountMenu);dom.logoButton.addEventListener('click',openWelcome);
    dom.rotateLeftButton.addEventListener('click',()=>rotateCamera(-1));dom.rotateRightButton.addEventListener('click',()=>rotateCamera(1));dom.homeCameraButton.addEventListener('click',fitCamera);dom.zoomOutButton.addEventListener('click',()=>zoomCamera(.82));dom.zoomInButton.addEventListener('click',()=>zoomCamera(1.2));
    dom.worldCanvas.addEventListener('pointerdown',onCanvasPointerDown);dom.worldCanvas.addEventListener('pointermove',onCanvasPointerMove);dom.worldCanvas.addEventListener('pointerup',onCanvasPointerUp);dom.worldCanvas.addEventListener('pointercancel',onCanvasPointerUp);dom.worldCanvas.addEventListener('wheel',onCanvasWheel,{passive:false});dom.worldCanvas.addEventListener('contextmenu',event=>event.preventDefault());
    dom.projectTitle.addEventListener('input',event=>{if(state.world){state.world.name=event.target.value.slice(0,40);markDirty();}});dom.projectTitle.addEventListener('change',()=>saveCurrentWorld(false));
    dom.welcomeClose.addEventListener('click',closeWelcome);dom.continueLastButton.addEventListener('click',()=>{const last=safeStorageGet(STORAGE_KEY,null);if(last)loadWorld(last,{toast:'Welcome back, builder!'});});
    dom.genericModalClose.addEventListener('click',closeModal);dom.genericModal.addEventListener('pointerdown',event=>{if(event.target===dom.genericModal)closeModal();});
    dom.dialogueNext.addEventListener('click',closeDialogue);dom.dialogueOverlay.addEventListener('click',event=>{if(event.target===dom.dialogueOverlay)closeDialogue();});
    dom.victoryReplay.addEventListener('click',restartPlay);dom.victoryBuild.addEventListener('click',()=>state.playOnly?restartPlay():stopPlay());
    dom.restartPlayButton.addEventListener('click',restartPlay);dom.leavePlayButton.addEventListener('click',stopPlay);
    dom.projectImportInput.addEventListener('change',event=>{handleProjectImport(event.target.files?.[0]);event.target.value='';});
    window.addEventListener('resize',()=>{resizeCanvas();if(state.world)fitCamera();});window.addEventListener('keydown',handleKeyDown);window.addEventListener('keyup',handleKeyUp);window.addEventListener('blur',()=>{state.keys=Object.create(null);state.mobileKeys=Object.create(null);});
    setupMobileControls();
  }

  function parseBoot(){
    const text=document.getElementById('sparkforge-boot')?.textContent||'{}';const boot=safeJsonParse(text,{})||{};state.playOnly=Boolean(boot.playOnly);state.bootWorld=boot.world||null;
  }

  function gameLoop(timestamp){
    const dt=clamp((timestamp-state.lastFrame)/1000,0,.05);state.lastFrame=timestamp;resizeCanvas();if(state.play)updatePlay(dt);updateParticles(dt);drawWorldFrame(timestamp);requestAnimationFrame(gameLoop);
  }

  async function runSelfTest(){
    const checks=[];const assert=(name,condition)=>{checks.push({name,ok:Boolean(condition)});if(!condition)throw new Error(`Self-test failed: ${name}`);};
    try{
      assert('world loaded',Boolean(state.world&&state.world.blocks.length===state.world.size*state.world.size));
      const clone=snapshotWorld();const height=columnHeight(state.world,1,1);addBlock(state.world,1,1,'brick');assert('block add',columnHeight(state.world,1,1)===height+1);removeBlock(state.world,1,1);assert('block remove',columnHeight(state.world,1,1)===height);state.world=clone;
      const plan=sanitisePlan(offlinePlan('space robot crystal quest','world'),'world');assert('offline AI plan',plan.theme==='space'&&plan.entities.some(entity=>entity.type==='robot'));
      const exported=JSON.stringify(normaliseWorld(state.world));assert('world serialises',exported.length>1000);
      startPlay();updatePlay(.016);assert('play starts',Boolean(state.play?.player));stopPlay();
      window.__SPARKFORGE_SELFTEST__={ok:true,checks};document.body.dataset.selftest='passed';
    }catch(error){window.__SPARKFORGE_SELFTEST__={ok:false,error:String(error),checks};document.body.dataset.selftest='failed';console.error(error);}
  }

  function registerOfflineApp(){
    if(state.playOnly||!('serviceWorker' in navigator)||!/^https?:$/.test(location.protocol))return;
    navigator.serviceWorker.register('./service-worker.js').catch(error=>{
      if(state.testMode)console.warn('Offline app install was not available:',error);
    });
  }

  async function initialise(){
    cacheDom();parseBoot();registerOfflineApp();setupEvents();renderTemplateGrid();
    const settings=safeStorageGet(SETTINGS_KEY,{});state.sound=settings?.sound!==false;dom.soundButton.textContent=state.sound?'🔊':'🔇';
    state.firebase.config=safeStorageGet(FIREBASE_KEY,null);
    if(state.bootWorld){loadWorld(state.bootWorld,{save:false,closeWelcome:false});}
    else{
      const last=safeStorageGet(STORAGE_KEY,null);state.world=last?normaliseWorld(last):generateTemplate('blockQuest','first-world');ensureEssentialEntities(state.world);dom.projectTitle.value=state.world.name;fitCamera();refreshAllUi();openWelcome();
    }
    resizeCanvas();fitCamera();refreshAllUi();updateWelcomeContinue();updateSelectionCard();

    if(state.playOnly){
      document.body.classList.add('play-only');dom.welcomeModal.classList.add('hidden');dom.victoryBuild.textContent='▶ Play again';document.title=state.world.name;startPlay();
    }else if(state.firebase.config){initialiseFirebase(state.firebase.config,true);}

    window.SparkForge={version:APP_VERSION,getWorld:()=>deepClone(state.world),loadWorld,generateTemplate,offlinePlan,startPlay,stopPlay,exportWorldFile};
    requestAnimationFrame(timestamp=>{state.lastFrame=timestamp;requestAnimationFrame(gameLoop);});
    if(state.testMode)setTimeout(runSelfTest,300);
  }

  if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',initialise,{once:true});else initialise();
})();

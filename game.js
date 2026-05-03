// ─── Canvas Setup ────────────────────────────────────────────────────────────
const canvas = document.getElementById('gameCanvas');
const ctx    = canvas.getContext('2d');

canvas.width  = 400;
canvas.height = 600;

// ─── Base Constants (difficulty scales from these) ────────────────────────────
const GRAVITY       = 0.5;
const FLAP_VELOCITY = -9;
const PIPE_WIDTH    = 60;
const GROUND_HEIGHT = 60;

// Difficulty tiers: [minScore, pipeSpeed, pipeInterval, pipeGap]
const DIFFICULTY_TIERS = [
  { minScore:  0, speed: 3.0, interval: 150, gap: 140 },
  { minScore:  5, speed: 3.5, interval: 140, gap: 130 },
  { minScore: 10, speed: 4.0, interval: 130, gap: 120 },
  { minScore: 20, speed: 4.5, interval: 120, gap: 112 },
  { minScore: 30, speed: 5.0, interval: 110, gap: 105 },
  { minScore: 50, speed: 5.5, interval: 100, gap: 100 },
];

function getDifficulty() {
  let tier = DIFFICULTY_TIERS[0];
  for (const t of DIFFICULTY_TIERS) {
    if (score >= t.minScore) tier = t;
  }
  return tier;
}

// ─── Sprite System ────────────────────────────────────────────────────────────
// All sprites are drawn once onto offscreen canvases, then blitted each frame.
const sprites = {};

function buildSprites() {
  sprites.bird    = buildBirdSprite();
  sprites.pipeTop = buildPipeSprite('top');
  sprites.pipeBot = buildPipeSprite('bottom');
  sprites.bg      = buildBgSprite();
  sprites.ground  = buildGroundSprite();
}

// ── Bird sprite (3 wing frames for animation) ─────────────────────────────────
function buildBirdSprite() {
  const W = 40, H = 30;
  // wingY offsets for 3 frames: up / mid / down
  const wingOffsets = [-6, 0, 6];
  return wingOffsets.map(wingY => {
    const c  = document.createElement('canvas');
    c.width  = W;
    c.height = H;
    const x  = c.getContext('2d');
    const hw = W / 2, hh = H / 2;

    // Shadow
    x.fillStyle = 'rgba(0,0,0,0.18)';
    x.beginPath();
    x.ellipse(hw + 2, hh + 4, hw * 0.85, hh * 0.5, 0, 0, Math.PI * 2);
    x.fill();

    // Wing (behind body)
    x.fillStyle = '#c8860a';
    x.beginPath();
    x.ellipse(hw - 5, hh + wingY, hw * 0.52, hh * 0.42, -0.25, 0, Math.PI * 2);
    x.fill();

    // Body gradient
    const grad = x.createRadialGradient(hw - 3, hh - 4, 2, hw, hh, hw);
    grad.addColorStop(0,   '#ffe566');
    grad.addColorStop(0.6, '#f5c518');
    grad.addColorStop(1,   '#c8960a');
    x.fillStyle   = grad;
    x.strokeStyle = '#a07008';
    x.lineWidth   = 1.5;
    x.beginPath();
    x.ellipse(hw, hh, hw - 1, hh - 1, 0, 0, Math.PI * 2);
    x.fill();
    x.stroke();

    // Belly patch
    x.fillStyle = 'rgba(255,255,200,0.35)';
    x.beginPath();
    x.ellipse(hw + 4, hh + 3, hw * 0.38, hh * 0.38, 0.3, 0, Math.PI * 2);
    x.fill();

    // Eye white
    x.fillStyle = '#ffffff';
    x.beginPath();
    x.arc(hw + 7, hh - 5, 5.5, 0, Math.PI * 2);
    x.fill();

    // Pupil
    x.fillStyle = '#1a1a1a';
    x.beginPath();
    x.arc(hw + 8, hh - 4.5, 3, 0, Math.PI * 2);
    x.fill();

    // Eye shine
    x.fillStyle = '#ffffff';
    x.beginPath();
    x.arc(hw + 9, hh - 6, 1.2, 0, Math.PI * 2);
    x.fill();

    // Beak (upper)
    x.fillStyle = '#e87722';
    x.beginPath();
    x.moveTo(hw + 12, hh - 3);
    x.lineTo(hw + 20, hh - 1);
    x.lineTo(hw + 12, hh + 1);
    x.closePath();
    x.fill();

    // Beak (lower)
    x.fillStyle = '#c85a10';
    x.beginPath();
    x.moveTo(hw + 12, hh + 1);
    x.lineTo(hw + 19, hh + 2);
    x.lineTo(hw + 12, hh + 5);
    x.closePath();
    x.fill();

    return c;
  });
}

// ── Pipe sprite ───────────────────────────────────────────────────────────────
function buildPipeSprite(type) {
  // Draw a tall pipe shaft + cap; we'll clip/scale when drawing
  const W   = PIPE_WIDTH + 12;  // extra for cap overhang
  const H   = 600;              // max possible height
  const CAP = 22;
  const c   = document.createElement('canvas');
  c.width   = W;
  c.height  = H;
  const x   = c.getContext('2d');

  const shaftX = 6;  // offset so cap is centred

  // Pipe body gradient
  const grad = x.createLinearGradient(shaftX, 0, shaftX + PIPE_WIDTH, 0);
  grad.addColorStop(0,    '#3a8a10');
  grad.addColorStop(0.15, '#73bf2e');
  grad.addColorStop(0.5,  '#8fd44a');
  grad.addColorStop(0.85, '#73bf2e');
  grad.addColorStop(1,    '#2a6a08');

  // Cap gradient
  const capGrad = x.createLinearGradient(0, 0, W, 0);
  capGrad.addColorStop(0,    '#2a6a08');
  capGrad.addColorStop(0.15, '#73bf2e');
  capGrad.addColorStop(0.5,  '#9fe45a');
  capGrad.addColorStop(0.85, '#73bf2e');
  capGrad.addColorStop(1,    '#2a6a08');

  if (type === 'top') {
    // Shaft from top down to (H - CAP)
    x.fillStyle = grad;
    x.fillRect(shaftX, 0, PIPE_WIDTH, H - CAP);
    x.strokeStyle = '#1a5a04';
    x.lineWidth   = 1.5;
    x.strokeRect(shaftX, 0, PIPE_WIDTH, H - CAP);

    // Highlight
    x.fillStyle = 'rgba(255,255,255,0.12)';
    x.fillRect(shaftX + 6, 0, 10, H - CAP);

    // Cap at bottom
    x.fillStyle = capGrad;
    x.fillRect(0, H - CAP, W, CAP);
    x.strokeStyle = '#1a5a04';
    x.strokeRect(0, H - CAP, W, CAP);

    // Cap highlight
    x.fillStyle = 'rgba(255,255,255,0.18)';
    x.fillRect(4, H - CAP + 3, W - 8, 6);

  } else {
    // Cap at top
    x.fillStyle = capGrad;
    x.fillRect(0, 0, W, CAP);
    x.strokeStyle = '#1a5a04';
    x.strokeRect(0, 0, W, CAP);

    // Cap highlight
    x.fillStyle = 'rgba(255,255,255,0.18)';
    x.fillRect(4, 3, W - 8, 6);

    // Shaft from CAP down
    x.fillStyle = grad;
    x.fillRect(shaftX, CAP, PIPE_WIDTH, H - CAP);
    x.strokeStyle = '#1a5a04';
    x.lineWidth   = 1.5;
    x.strokeRect(shaftX, CAP, PIPE_WIDTH, H - CAP);

    // Highlight
    x.fillStyle = 'rgba(255,255,255,0.12)';
    x.fillRect(shaftX + 6, CAP, 10, H - CAP);
  }

  return c;
}

// ── Background sprite ─────────────────────────────────────────────────────────
function buildBgSprite() {
  const c  = document.createElement('canvas');
  c.width  = canvas.width;
  c.height = canvas.height;
  const x  = c.getContext('2d');

  // Sky gradient
  const grad = x.createLinearGradient(0, 0, 0, canvas.height);
  grad.addColorStop(0,   '#3ab8c8');
  grad.addColorStop(0.6, '#70c5ce');
  grad.addColorStop(1,   '#a8dde0');
  x.fillStyle = grad;
  x.fillRect(0, 0, c.width, c.height);

  // Distant hills
  x.fillStyle = 'rgba(100,190,120,0.25)';
  x.beginPath();
  x.arc(60,  canvas.height - GROUND_HEIGHT + 10, 90, Math.PI, 0);
  x.arc(200, canvas.height - GROUND_HEIGHT + 20, 110, Math.PI, 0);
  x.arc(340, canvas.height - GROUND_HEIGHT + 5,  80, Math.PI, 0);
  x.fill();

  return c;
}

// ── Ground sprite (one tile, scrolled) ───────────────────────────────────────
function buildGroundSprite() {
  const tileW = 80;
  const c     = document.createElement('canvas');
  c.width     = tileW;
  c.height    = GROUND_HEIGHT;
  const x     = c.getContext('2d');

  // Dirt
  const grad = x.createLinearGradient(0, 0, 0, GROUND_HEIGHT);
  grad.addColorStop(0,   '#e8d870');
  grad.addColorStop(1,   '#c8a840');
  x.fillStyle = grad;
  x.fillRect(0, 0, tileW, GROUND_HEIGHT);

  // Grass strip
  x.fillStyle = '#5aaa28';
  x.fillRect(0, 0, tileW, 10);

  // Grass tufts
  x.fillStyle = '#3a8a10';
  for (let i = 0; i < tileW; i += 16) {
    x.beginPath();
    x.arc(i + 4,  3, 5, Math.PI, 0);
    x.arc(i + 10, 1, 6, Math.PI, 0);
    x.arc(i + 16, 3, 5, Math.PI, 0);
    x.fill();
  }

  // Pebbles
  x.fillStyle = 'rgba(160,120,60,0.5)';
  x.beginPath(); x.arc(15, 22, 3, 0, Math.PI * 2); x.fill();
  x.beginPath(); x.arc(45, 35, 2, 0, Math.PI * 2); x.fill();
  x.beginPath(); x.arc(65, 18, 2.5, 0, Math.PI * 2); x.fill();

  return c;
}

// ── Cloud data (generated once, scrolled each frame) ─────────────────────────
const clouds = [
  { x: 40,  y: 70,  speed: 0.4, scale: 1.0 },
  { x: 180, y: 45,  speed: 0.25, scale: 1.3 },
  { x: 310, y: 100, speed: 0.35, scale: 0.8 },
  { x: 500, y: 60,  speed: 0.3,  scale: 1.1 },
];

function updateClouds() {
  for (const c of clouds) {
    c.x -= c.speed;
    if (c.x + 120 * c.scale < 0) c.x = canvas.width + 60;
  }
}

function drawClouds() {
  for (const c of clouds) {
    ctx.save();
    ctx.translate(c.x, c.y);
    ctx.scale(c.scale, c.scale);
    // Soft shadow
    ctx.fillStyle = 'rgba(180,220,230,0.4)';
    ctx.beginPath();
    ctx.ellipse(10, 18, 50, 12, 0, 0, Math.PI * 2);
    ctx.fill();
    // Cloud puffs
    ctx.fillStyle = 'rgba(255,255,255,0.92)';
    ctx.beginPath();
    ctx.arc(0,   0,  22, 0, Math.PI * 2);
    ctx.arc(30,  -8, 20, 0, Math.PI * 2);
    ctx.arc(-22, -4, 17, 0, Math.PI * 2);
    ctx.arc(16,  10, 15, 0, Math.PI * 2);
    ctx.arc(-8,  10, 15, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
}

// ─── Game State ───────────────────────────────────────────────────────────────
let state      = 'start';
let score      = 0;
let bestScore  = parseInt(localStorage.getItem('flappyBest') || '0', 10);
let frameCount = 0;
let groundOffset = 0;

// ─── Bird ─────────────────────────────────────────────────────────────────────
const BIRD_W = 40, BIRD_H = 30;

const bird = {
  x:        90,
  y:        canvas.height / 2,
  width:    BIRD_W,
  height:   BIRD_H,
  velocity: 0,
  rotation: 0,
  // Wing animation
  wingFrame:  0,
  wingTimer:  0,
  wingSpeed:  6,   // frames per wing step

  reset() {
    this.x        = 90;
    this.y        = canvas.height / 2;
    this.velocity = 0;
    this.rotation = 0;
    this.wingFrame = 0;
    this.wingTimer = 0;
  },

  flap() {
    this.velocity  = FLAP_VELOCITY;
    this.wingFrame = 0;  // snap wing up on flap
  },

  update() {
    this.velocity += GRAVITY;
    this.y        += this.velocity;

    if (this.y < 0) { this.y = 0; this.velocity = 0; }

    // Rotation: smooth tilt
    const target  = Math.min(Math.PI / 4, this.velocity * 0.065);
    this.rotation += (target - this.rotation) * 0.18;

    // Wing cycle: 0 → 1 → 2 → 1 → 0 ...
    this.wingTimer++;
    if (this.wingTimer >= this.wingSpeed) {
      this.wingTimer = 0;
      this.wingFrame = (this.wingFrame + 1) % 3;
    }
  },

  draw() {
    const frame = sprites.bird[this.wingFrame];
    ctx.save();
    ctx.translate(this.x + this.width / 2, this.y + this.height / 2);
    ctx.rotate(this.rotation);
    ctx.drawImage(frame, -this.width / 2, -this.height / 2, this.width, this.height);
    ctx.restore();
  },

  getBounds() {
    const inset = 5;
    return {
      left:   this.x + inset,
      right:  this.x + this.width  - inset,
      top:    this.y + inset,
      bottom: this.y + this.height - inset,
    };
  },
};

// ─── Pipes ────────────────────────────────────────────────────────────────────
let pipes = [];

function createPipe() {
  const { gap } = getDifficulty();
  const groundY   = canvas.height - GROUND_HEIGHT;
  const minTopH   = 60;
  const maxTopH   = groundY - gap - 60;
  const topHeight = Math.floor(Math.random() * (maxTopH - minTopH + 1)) + minTopH;

  pipes.push({
    x:            canvas.width,
    topHeight,
    bottomY:      topHeight + gap,
    bottomHeight: groundY - (topHeight + gap),
    scored:       false,
  });
}

function drawPipe(pipe) {
  const sw = PIPE_WIDTH + 12;  // sprite width

  // Top pipe: draw bottom portion of the top-pipe sprite
  ctx.drawImage(
    sprites.pipeTop,
    0, 600 - pipe.topHeight,   // source: bottom slice of sprite
    sw, pipe.topHeight,
    pipe.x - 6, 0,             // dest
    sw, pipe.topHeight
  );

  // Bottom pipe: draw top portion of the bottom-pipe sprite
  ctx.drawImage(
    sprites.pipeBot,
    0, 0,
    sw, pipe.bottomHeight,
    pipe.x - 6, pipe.bottomY,
    sw, pipe.bottomHeight
  );
}

function updatePipes() {
  const { speed } = getDifficulty();
  for (const pipe of pipes) {
    pipe.x -= speed;
    if (!pipe.scored && pipe.x + PIPE_WIDTH < bird.x) {
      pipe.scored = true;
      score++;
    }
  }
  pipes = pipes.filter(p => p.x + PIPE_WIDTH + 12 > 0);
}

// ─── Collision ────────────────────────────────────────────────────────────────
function checkCollisions() {
  const b = bird.getBounds();
  if (b.bottom >= canvas.height - GROUND_HEIGHT) return true;
  for (const pipe of pipes) {
    if (b.right > pipe.x && b.left < pipe.x + PIPE_WIDTH) {
      if (b.top < pipe.topHeight)  return true;
      if (b.bottom > pipe.bottomY) return true;
    }
  }
  return false;
}

// ─── HUD ──────────────────────────────────────────────────────────────────────
function drawScore() {
  ctx.textAlign    = 'center';
  ctx.font         = 'bold 44px Arial';
  // Shadow
  ctx.fillStyle    = 'rgba(0,0,0,0.45)';
  ctx.fillText(score, canvas.width / 2 + 2, 62);
  // White text
  ctx.fillStyle    = '#ffffff';
  ctx.fillText(score, canvas.width / 2, 60);
}

// Difficulty badge in top-right
function drawDifficultyBadge() {
  const { minScore } = getDifficulty();
  const tierIndex = DIFFICULTY_TIERS.findIndex(t => t.minScore === minScore);
  const labels    = ['Easy', 'Normal', 'Hard', 'Harder', 'Insane', 'MAX'];
  const colors    = ['#4caf50', '#8bc34a', '#ffc107', '#ff9800', '#f44336', '#9c27b0'];
  const label     = labels[tierIndex] || 'MAX';
  const color     = colors[tierIndex] || '#9c27b0';

  ctx.textAlign   = 'right';
  ctx.font        = 'bold 13px Arial';
  ctx.fillStyle   = 'rgba(0,0,0,0.35)';
  ctx.fillText(label, canvas.width - 9, 21);
  ctx.fillStyle   = color;
  ctx.fillText(label, canvas.width - 10, 20);
}

// ─── Screens ──────────────────────────────────────────────────────────────────
function drawStartScreen() {
  // Draw world behind overlay
  ctx.drawImage(sprites.bg, 0, 0);
  drawClouds();
  for (const pipe of pipes) drawPipe(pipe);
  drawGroundSprite();
  bird.draw();

  // Dark overlay
  ctx.fillStyle = 'rgba(0,0,0,0.42)';
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  ctx.textAlign = 'center';
  const cx = canvas.width / 2;

  // Title shadow
  ctx.font      = 'bold 54px Arial';
  ctx.fillStyle = 'rgba(0,0,0,0.5)';
  ctx.fillText('FLAPPY BIRD', cx + 3, 203);
  // Title gradient
  const tg = ctx.createLinearGradient(0, 160, 0, 210);
  tg.addColorStop(0, '#ffe066');
  tg.addColorStop(1, '#f5a623');
  ctx.fillStyle = tg;
  ctx.fillText('FLAPPY BIRD', cx, 200);

  // Tagline
  ctx.font      = '18px Arial';
  ctx.fillStyle = '#e0f0ff';
  ctx.fillText('Click or press Space to start', cx, 250);

  if (bestScore > 0) {
    ctx.font      = '16px Arial';
    ctx.fillStyle = '#ffe066';
    ctx.fillText(`Best: ${bestScore}`, cx, 282);
  }

  // Difficulty preview
  ctx.font      = '14px Arial';
  ctx.fillStyle = 'rgba(255,255,255,0.6)';
  ctx.fillText('Difficulty increases as you score!', cx, 320);

  // Bouncing arrow
  const bounce = Math.sin(Date.now() / 380) * 7;
  ctx.font      = '30px Arial';
  ctx.fillStyle = '#ffffff';
  ctx.fillText('▼', cx, 370 + bounce);
}

function drawGameOverScreen() {
  ctx.fillStyle = 'rgba(0,0,0,0.48)';
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  const panelW = 290, panelH = 220;
  const panelX = (canvas.width  - panelW) / 2;
  const panelY = (canvas.height - panelH) / 2 - 20;

  // Panel background
  ctx.fillStyle   = 'rgba(10,20,40,0.82)';
  ctx.strokeStyle = '#ffe066';
  ctx.lineWidth   = 3;
  roundRect(panelX, panelY, panelW, panelH, 14);
  ctx.fill();
  ctx.stroke();

  const cx = canvas.width / 2;
  ctx.textAlign = 'center';

  // Title
  ctx.font      = 'bold 40px Arial';
  ctx.fillStyle = '#e94560';
  ctx.fillText('GAME OVER', cx, panelY + 52);

  // Divider
  ctx.strokeStyle = 'rgba(255,255,255,0.2)';
  ctx.lineWidth   = 1;
  ctx.beginPath();
  ctx.moveTo(panelX + 20, panelY + 65);
  ctx.lineTo(panelX + panelW - 20, panelY + 65);
  ctx.stroke();

  // Score
  ctx.font      = '24px Arial';
  ctx.fillStyle = '#ffffff';
  ctx.fillText(`Score: ${score}`, cx, panelY + 100);

  // Best
  const isNew = score >= bestScore && score > 0;
  ctx.font      = '18px Arial';
  ctx.fillStyle = isNew ? '#ffe066' : '#aaaaaa';
  ctx.fillText(isNew ? `🏆 New Best: ${bestScore}!` : `Best: ${bestScore}`, cx, panelY + 132);

  // Difficulty reached
  const { minScore } = getDifficulty();
  const tierIndex = DIFFICULTY_TIERS.findIndex(t => t.minScore === minScore);
  const labels    = ['Easy', 'Normal', 'Hard', 'Harder', 'Insane', 'MAX'];
  ctx.font        = '14px Arial';
  ctx.fillStyle   = 'rgba(255,255,255,0.55)';
  ctx.fillText(`Difficulty reached: ${labels[tierIndex] || 'MAX'}`, cx, panelY + 158);

  // Restart prompt
  const bounce = Math.sin(Date.now() / 380) * 4;
  ctx.font      = '17px Arial';
  ctx.fillStyle = '#ffffff';
  ctx.fillText('Click or Space to restart', cx, panelY + 195 + bounce);
}

function roundRect(x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.lineTo(x + w - r, y);
  ctx.quadraticCurveTo(x + w, y,     x + w, y + r);
  ctx.lineTo(x + w, y + h - r);
  ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  ctx.lineTo(x + r, y + h);
  ctx.quadraticCurveTo(x, y + h,     x, y + h - r);
  ctx.lineTo(x, y + r);
  ctx.quadraticCurveTo(x, y,         x + r, y);
  ctx.closePath();
}

// ─── Ground drawing (tiled sprite) ───────────────────────────────────────────
function drawGroundSprite() {
  const groundY  = canvas.height - GROUND_HEIGHT;
  const tileW    = sprites.ground.width;
  const offset   = groundOffset % tileW;

  for (let x = -offset; x < canvas.width; x += tileW) {
    ctx.drawImage(sprites.ground, x, groundY);
  }
}

// ─── Input ────────────────────────────────────────────────────────────────────
function handleInput() {
  if (state === 'start') {
    state = 'playing';
    frameCount = 0;
  } else if (state === 'playing') {
    bird.flap();
  } else if (state === 'gameover') {
    resetGame();
  }
}

document.addEventListener('keydown', e => {
  if (e.code === 'Space') { e.preventDefault(); handleInput(); }
});
canvas.addEventListener('click', handleInput);

// ─── Reset ────────────────────────────────────────────────────────────────────
function resetGame() {
  bird.reset();
  pipes      = [];
  score      = 0;
  frameCount = 0;
  state      = 'playing';
}

// ─── Main Loop ────────────────────────────────────────────────────────────────
function gameLoop() {
  const { speed, interval } = getDifficulty();

  if (state === 'playing') {
    frameCount++;
    groundOffset = (groundOffset + speed) % (sprites.ground.width);

    bird.update();
    updateClouds();

    if (frameCount % interval === 0) createPipe();
    updatePipes();

    if (checkCollisions()) {
      state = 'gameover';
      if (score > bestScore) {
        bestScore = score;
        localStorage.setItem('flappyBest', bestScore);
      }
    }
  }

  // ── Draw ──
  ctx.drawImage(sprites.bg, 0, 0);
  drawClouds();

  for (const pipe of pipes) drawPipe(pipe);

  drawGroundSprite();
  bird.draw();

  if (state === 'playing') {
    drawScore();
    drawDifficultyBadge();
  } else if (state === 'start') {
    drawStartScreen();
  } else if (state === 'gameover') {
    drawScore();
    drawGameOverScreen();
  }

  requestAnimationFrame(gameLoop);
}

// ─── Boot ─────────────────────────────────────────────────────────────────────
buildSprites();
gameLoop();

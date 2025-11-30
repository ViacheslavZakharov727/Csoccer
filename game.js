// ===== Constants =====
const FIELD_WIDTH = 800;
const FIELD_HEIGHT = 450;

const GOAL_WIDTH = 80;
const GOAL_HEIGHT = 200;
const GOAL_TOP = (FIELD_HEIGHT - GOAL_HEIGHT) / 2;
const GOAL_BOTTOM = GOAL_TOP + GOAL_HEIGHT;

const MAX_SCORE = 3;

// Fast physics
const CAR_ACCEL = 650;
const CAR_FRICTION = 0.92;
const CAR_MAX_SPEED = 800;
const CAR_TURN_SPEED = 4.5;

const BALL_FRICTION = 0.997;
const BALL_RADIUS = 12;
const BALL_HIT_MULTIPLIER = 2.2;

const CAR_RADIUS = 22;

// Apples, Stars, Snowflakes
const APPLE_RADIUS = 8;
const STAR_RADIUS = 10;
const SNOWFLAKE_RADIUS = 12;

const MAX_APPLES = 4;
const MAX_STARS = 2;

const APPLES_FOR_SUPER = 3;
const STARS_FOR_PUSH = 3;

const PUSH_FORCE = 700;
const PUSH_DURATION = 5;

const SNOWFLAKE_MIN_INTERVAL = 90;
const SNOWFLAKE_MAX_INTERVAL = 150;
const TIME_STOP_DURATION = 15;
const INSANE_SPEED_MULTIPLIER = 3.5;


const PEACH_RADIUS = 10;
const PEACH_INTERVAL = 120; // seconds (2 minutes)
const PEACH_BOUNCE_MULTIPLIER = 6.0;

const GUN_INTERVAL = 300; // 5 minutes
const GUN_CURVE_STRENGTH = 400;
const GUN_AUTO_GOAL_CHANCE = 0.75;

// Difficulty configuration for bots
const DIFFICULTY_CONFIG = {
  easy:       { speedMultiplier: 0.6,  turnMultiplier: 0.8,  aimJitter: 0.6 },
  medium:     { speedMultiplier: 0.9,  turnMultiplier: 1.0,  aimJitter: 0.2 },
  hard:       { speedMultiplier: 1.1,  turnMultiplier: 1.15, aimJitter: 0.08 },
  impossible: { speedMultiplier: 1.3,  turnMultiplier: 1.4,  aimJitter: 0.02 }
};

// ===== Input Handling (using key codes) =====
const keys = {};
window.addEventListener("keydown", (e) => {
  keys[e.code] = true;
  if (["ArrowUp","ArrowDown","ArrowLeft","ArrowRight","Space","Tab"].includes(e.code)) {
    e.preventDefault();
  }
});
window.addEventListener("keyup", (e) => {
  keys[e.code] = false;
  if (["ArrowUp","ArrowDown","ArrowLeft","ArrowRight","Space","Tab"].includes(e.code)) {
    e.preventDefault();
  }
});

// Touch controls emulate key presses
window.addEventListener("load", () => {
  const buttons = document.querySelectorAll(".touch-btn");
  buttons.forEach(btn => {
    const code = btn.dataset.code;
    const press = (ev) => {
      keys[code] = true;
      ev.preventDefault();
    };
    const release = (ev) => {
      keys[code] = false;
      ev.preventDefault();
    };
    btn.addEventListener("mousedown", press);
    btn.addEventListener("mouseup", release);
    btn.addEventListener("mouseleave", release);
    btn.addEventListener("touchstart", press);
    btn.addEventListener("touchend", release);
    btn.addEventListener("touchcancel", release);
  });
});

// ===== Utility functions =====
function clamp(value, min, max) {
  return Math.max(min, Math.min(max, value));
}

function distance(x1, y1, x2, y2) {
  const dx = x2 - x1;
  const dy = y2 - y1;
  return Math.hypot(dx, dy);
}

function randRange(min, max) {
  return Math.random() * (max - min) + min;
}

// ===== Entity Classes =====
class Car {
  constructor(
    x, y, angle, color, decal, team,
    isPlayer, name, aiDifficulty = "medium",
    bodyType = "standard", controlScheme = "p1",
    role = "striker"
  ) {
    this.x = x;
    this.y = y;
    this.vx = 0;
    this.vy = 0;
    this.angle = angle;
    this.color = color;
    this.decal = decal;
    this.team = team;
    this.isPlayer = isPlayer;
    this.name = name;
    this.aiDifficulty = aiDifficulty;
    this.bodyType = bodyType;
    this.controlScheme = controlScheme; // "p1" or "p2"
    this.role = role;                   // "striker","mid","defender"

    // Apples / super speed
    this.appleCount = 0;
    this.superActive = false;
    this.superTimer = 0;
    this.speedMultiplier = 1;

    // Stars / push ability
    this.starCount = 0;
    this.pushActive = false;
    this.pushTimer = 0;

    // Snowflake insane boost
    this.insaneBoost = 1;

    // Peach mega-bounce
    this.peachReady = false;

    // Gun curve shot
    this.gunReady = false;

    // Goal stats
    this.goals = 0;
  }

  giveApple() {
    this.appleCount++;
    if (this.appleCount >= APPLES_FOR_SUPER && !this.superActive) {
      this.appleCount = 0;
      this.superActive = true;
      this.superTimer = PUSH_DURATION;
      this.speedMultiplier = 2;
    }
  }

  giveStar() {
    this.starCount++;
    if (this.starCount >= STARS_FOR_PUSH && !this.pushActive) {
      this.starCount = 0;
      this.pushActive = true;
      this.pushTimer = PUSH_DURATION;
    }
  }

  givePeach() {
    this.peachReady = true;
  }

  update(dt) {
    if (this.superActive) {
      this.superTimer -= dt;
      if (this.superTimer <= 0) {
        this.superActive = false;
        this.speedMultiplier = 1;
      }
    }

    if (this.pushActive) {
      this.pushTimer -= dt;
      if (this.pushTimer <= 0) {
        this.pushActive = false;
      }
    }

    this.vx *= CAR_FRICTION;
    this.vy *= CAR_FRICTION;

    const maxSpeed = CAR_MAX_SPEED * this.speedMultiplier * this.insaneBoost;
    const speed = Math.hypot(this.vx, this.vy);
    if (speed > maxSpeed) {
      const scale = maxSpeed / speed;
      this.vx *= scale;
      this.vy *= scale;
    }

    this.x += this.vx * dt;
    this.y += this.vy * dt;

    const margin = CAR_RADIUS;
    if (this.x < margin) {
      this.x = margin;
      if (this.vx < 0) this.vx = 0;
    } else if (this.x > FIELD_WIDTH - margin) {
      this.x = FIELD_WIDTH - margin;
      if (this.vx > 0) this.vx = 0;
    }
    if (this.y < margin) {
      this.y = margin;
      if (this.vy < 0) this.vy = 0;
    } else if (this.y > FIELD_HEIGHT - margin) {
      this.y = FIELD_HEIGHT - margin;
      if (this.vy > 0) this.vy = 0;
    }
  }

  handlePlayerInput(dt) {
    let forward, backward, left, right;

    if (this.controlScheme === "p2") {
      forward  = keys["ArrowUp"];
      backward = keys["ArrowDown"];
      left     = keys["ArrowLeft"];
      right    = keys["ArrowRight"];
    } else {
      forward  = keys["KeyW"];
      backward = keys["KeyS"];
      left     = keys["KeyA"];
      right    = keys["KeyD"];
    }

    const turnMult = this.superActive ? 1.2 : 1;

    if (left)  this.angle -= CAR_TURN_SPEED * dt * turnMult;
    if (right) this.angle += CAR_TURN_SPEED * dt * turnMult;

    const accel = CAR_ACCEL * this.speedMultiplier * this.insaneBoost;

    if (forward) {
      this.vx += Math.cos(this.angle) * accel * dt;
      this.vy += Math.sin(this.angle) * accel * dt;
    } else if (backward) {
      this.vx -= Math.cos(this.angle) * accel * dt * 0.7;
      this.vy -= Math.sin(this.angle) * accel * dt * 0.7;
    }
  }

  applyAI(dt, ball, teammates, opponents) {
    const config = DIFFICULTY_CONFIG[this.aiDifficulty] || DIFFICULTY_CONFIG.medium;

    const isBlue = this.team === "blue";
    const enemyGoalX = isBlue ? FIELD_WIDTH : 0;
    const enemyGoalY = FIELD_HEIGHT / 2;
    const ownGoalX = isBlue ? 0 : FIELD_WIDTH;
    const ownGoalY = FIELD_HEIGHT / 2;

    const distToBall = distance(this.x, this.y, ball.x, ball.y);
    const ballInOwnHalf = isBlue ? ball.x < FIELD_WIDTH / 2 : ball.x > FIELD_WIDTH / 2;

    let targetX = ball.x;
    let targetY = ball.y;

    // --- Role-based base target ---
    if (this.role === "defender") {
      if (ballInOwnHalf) {
        const t = 0.4;
        targetX = ownGoalX * (1 - t) + ball.x * t;
        targetY = ownGoalY * (1 - t) + ball.y * t;
      } else {
        targetX = ownGoalX + (isBlue ? 60 : -60);
        targetY = ownGoalY;
      }
    } else if (this.role === "mid") {
      if (distToBall < 220) {
        targetX = ball.x;
        targetY = ball.y;
      } else {
        targetX = FIELD_WIDTH / 2 + (isBlue ? -40 : 40);
        targetY = FIELD_HEIGHT / 2;
      }
    } else {
      // striker
      if (distToBall < 160) {
        let gx = enemyGoalX - ball.x;
        let gy = enemyGoalY - ball.y;
        const glen = Math.hypot(gx, gy) || 1;
        gx /= glen; gy /= glen;
        targetX = ball.x - gx * 45;
        targetY = ball.y - gy * 45;
      } else {
        targetX = ball.x;
        targetY = ball.y;
      }
    }

    // --- Don't all swarm the ball: simple support logic ---
    let closestTeammateDist = Infinity;
    teammates.forEach(t => {
      if (t === this) return;
      const d = distance(t.x, t.y, ball.x, ball.y);
      if (d < closestTeammateDist) closestTeammateDist = d;
    });
    if (closestTeammateDist + 40 < distToBall && distToBall > 120) {
      // stay slightly offset instead of dog-piling
      targetX = ball.x + (isBlue ? -80 : 80);
      targetY = ball.y + (this.role === "mid" ? 60 : -60);
    }

    // --- Wall avoidance / unstuck logic ---
    const margin = 40;
    const centerX = FIELD_WIDTH / 2;
    const centerY = FIELD_HEIGHT / 2;

    if (this.x < margin + CAR_RADIUS) {
      // too far left, nudge target toward inside field
      targetX = Math.max(targetX, centerX * 0.4);
    }
    if (this.x > FIELD_WIDTH - margin - CAR_RADIUS) {
      // too far right
      targetX = Math.min(targetX, centerX + centerX * 0.6);
    }
    if (this.y < margin + CAR_RADIUS) {
      targetY = Math.max(targetY, centerY * 0.3);
    }
    if (this.y > FIELD_HEIGHT - margin - CAR_RADIUS) {
      targetY = Math.min(targetY, centerY + centerY * 0.5);
    }

    // --- Predict ball slightly on higher difficulties ---
    if (this.aiDifficulty === "hard" || this.aiDifficulty === "impossible") {
      targetX += ball.vx * 0.35;
      targetY += ball.vy * 0.35;
    }

    // --- Add small randomness so they don't feel robotic ---
    if (config.aimJitter > 0) {
      targetX += (Math.random() - 0.5) * 45 * config.aimJitter;
      targetY += (Math.random() - 0.5) * 45 * config.aimJitter;
    }

    // --- Steering toward target ---
    const desiredAngle = Math.atan2(targetY - this.y, targetX - this.x);
    let angleDiff = desiredAngle - this.angle;
    angleDiff = ((angleDiff + Math.PI) % (Math.PI * 2)) - Math.PI;

    const turnMult = config.turnMultiplier * (this.superActive ? 1.3 : 1);
    if (angleDiff > 0.03)  this.angle += CAR_TURN_SPEED * dt * turnMult;
    if (angleDiff < -0.03) this.angle -= CAR_TURN_SPEED * dt * turnMult;

    // If we're almost facing the wall, gently steer back toward center
    if (this.x < margin + CAR_RADIUS && Math.cos(this.angle) < 0) {
      this.angle += CAR_TURN_SPEED * dt * 1.2;
    }
    if (this.x > FIELD_WIDTH - margin - CAR_RADIUS && Math.cos(this.angle) > 0) {
      this.angle -= CAR_TURN_SPEED * dt * 1.2;
    }

    // --- Acceleration ---
    const accel = CAR_ACCEL * config.speedMultiplier * this.speedMultiplier * this.insaneBoost;
    this.vx += Math.cos(this.angle) * accel * dt;
    this.vy += Math.sin(this.angle) * accel * dt;
  }
  draw(ctx) {
    ctx.save();
    ctx.translate(this.x, this.y);
    ctx.rotate(this.angle);

    let width, height;
    if (this.bodyType === "slim") {
      width = 40;
      height = 24;
    } else if (this.bodyType === "wide") {
      width = 60;
      height = 34;
    } else {
      width = 50;
      height = 30;
    }

    if (this.superActive || this.pushActive || this.insaneBoost > 1) {
      if (this.insaneBoost > 1) {
        ctx.fillStyle = "rgba(179,229,252,0.6)"; // snowflake boost glow
      } else if (this.pushActive) {
        ctx.fillStyle = "rgba(0,188,212,0.4)";
      } else {
        ctx.fillStyle = "rgba(255,255,0,0.4)";
      }
      ctx.beginPath();
      ctx.arc(0, 0, width, 0, Math.PI * 2);
      ctx.fill();
    }

    ctx.fillStyle = this.color;
    ctx.beginPath();
    if (ctx.roundRect) {
      ctx.roundRect(-width / 2, -height / 2, width, height, 8);
    } else {
      ctx.rect(-width / 2, -height / 2, width, height);
    }
    ctx.fill();

    ctx.fillStyle = "#fff";
    ctx.fillRect(width / 2 - 8, -height / 4, 6, height / 2);

    this.drawDecal(ctx, width, height);

    ctx.restore();
  }

  drawDecal(ctx, width, height) {
    ctx.save();
    ctx.fillStyle = "rgba(255,255,255,0.7)";
    ctx.strokeStyle = "rgba(255,255,255,0.7)";
    ctx.lineWidth = 2;

    switch (this.decal) {
      case "stripe":
        ctx.fillRect(-width / 6, -height / 2, width / 4, height);
        break;
      case "double":
        ctx.fillRect(-width / 6 - 4, -height / 2, width / 12, height);
        ctx.fillRect(width / 6 - 4, -height / 2, width / 12, height);
        break;
      case "circle":
        ctx.beginPath();
        ctx.arc(0, 0, height / 3, 0, Math.PI * 2);
        ctx.stroke();
        break;
      case "star":
        drawStar(ctx, 0, 0, 5, height / 3, height / 6);
        break;
      case "none":
      default:
        break;
    }
    ctx.restore();
  }
}

function drawStar(ctx, x, y, spikes, outerRadius, innerRadius) {
  let rot = Math.PI / 2 * 3;
  let cx = x;
  let cy = y;
  const step = Math.PI / spikes;

  ctx.beginPath();
  ctx.moveTo(cx, cy - outerRadius);
  for (let i = 0; i < spikes; i++) {
    cx = x + Math.cos(rot) * outerRadius;
    cy = y + Math.sin(rot) * outerRadius;
    ctx.lineTo(cx, cy);
    rot += step;

    cx = x + Math.cos(rot) * innerRadius;
    cy = y + Math.sin(rot) * innerRadius;
    ctx.lineTo(cx, cy);
    rot += step;
  }
  ctx.lineTo(x, y - outerRadius);
  ctx.closePath();
  ctx.stroke();
}

class Ball {
  constructor(x, y) {
    this.x = x;
    this.y = y;
    this.vx = 0;
    this.vy = 0;
    this.lastTouchedBy = null;
  }

  update(dt) {
    this.vx *= BALL_FRICTION;
    this.vy *= BALL_FRICTION;
    this.x += this.vx * dt;
    this.y += this.vy * dt;

    if (this.y - BALL_RADIUS < 0) {
      this.y = BALL_RADIUS;
      this.vy = -this.vy;
    }
    if (this.y + BALL_RADIUS > FIELD_HEIGHT) {
      this.y = FIELD_HEIGHT - BALL_RADIUS;
      this.vy = -this.vy;
    }
  }

  draw(ctx) {
    ctx.save();
    // base
    ctx.fillStyle = "#f5f5f5";
    ctx.beginPath();
    ctx.arc(this.x, this.y, BALL_RADIUS, 0, Math.PI * 2);
    ctx.fill();

    // outline
    ctx.strokeStyle = "#b0bec5";
    ctx.lineWidth = 2;
    ctx.stroke();

    // simple panel design: two curved bands
    ctx.strokeStyle = "#90a4ae";
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.arc(this.x, this.y, BALL_RADIUS * 0.6, 0.3 * Math.PI, 1.3 * Math.PI);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(this.x, this.y, BALL_RADIUS * 0.6, -0.7 * Math.PI, 0.3 * Math.PI);
    ctx.stroke();

    ctx.restore();
  }
}

class Apple {
  constructor(x, y) {
    this.x = x;
    this.y = y;
  }

  draw(ctx) {
    ctx.save();
    ctx.fillStyle = "#ff1744";
    ctx.beginPath();
    ctx.arc(this.x, this.y, APPLE_RADIUS, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "#66bb6a";
    ctx.beginPath();
    ctx.ellipse(this.x + 4, this.y - 6, 4, 6, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
}

class Peach {
  constructor(x, y) {
    this.x = x;
    this.y = y;
  }

  draw(ctx) {
    ctx.save();
    ctx.fillStyle = "#ffb74d";
    ctx.beginPath();
    ctx.arc(this.x, this.y, PEACH_RADIUS, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "#f06292";
    ctx.beginPath();
    ctx.arc(this.x - PEACH_RADIUS * 0.3, this.y - PEACH_RADIUS * 0.2, PEACH_RADIUS * 0.7, Math.PI * 0.1, Math.PI * 1.1);
    ctx.fill();
    ctx.restore();
  }
}

class Gun {
  constructor(x, y) {
    this.x = x;
    this.y = y;
  }

  draw(ctx) {
    ctx.save();
    // Shadow
    ctx.fillStyle = "rgba(0,0,0,0.35)";
    ctx.fillRect(this.x - 11, this.y - 3, 22, 6);

    // Gun body
    ctx.fillStyle = "#424242";
    ctx.fillRect(this.x - 10, this.y - 6, 18, 8);

    // Barrel
    ctx.fillStyle = "#b0bec5";
    ctx.fillRect(this.x + 8, this.y - 4, 10, 4);

    // Grip
    ctx.fillStyle = "#263238";
    ctx.fillRect(this.x - 6, this.y, 7, 6);

    // Accent stripe
    ctx.fillStyle = "#ffca28";
    ctx.fillRect(this.x - 6, this.y - 5, 10, 2);

    ctx.restore();
  }
}

class StarPickup {
  constructor(x, y) {
    this.x = x;
    this.y = y;
  }

  draw(ctx) {
    ctx.save();
    ctx.fillStyle = "#ffd600";
    drawStar(ctx, this.x, this.y, 5, STAR_RADIUS, STAR_RADIUS / 2);
    ctx.restore();
  }
}

class Snowflake {
  constructor(x, y) {
    this.x = x;
    this.y = y;
  }

  draw(ctx) {
    ctx.save();
    ctx.strokeStyle = "#e0f7fa";
    ctx.lineWidth = 2;
    ctx.beginPath();
    // simple snowflake: three crossing lines
    ctx.moveTo(this.x - SNOWFLAKE_RADIUS, this.y);
    ctx.lineTo(this.x + SNOWFLAKE_RADIUS, this.y);
    ctx.moveTo(this.x, this.y - SNOWFLAKE_RADIUS);
    ctx.lineTo(this.x, this.y + SNOWFLAKE_RADIUS);
    ctx.moveTo(this.x - SNOWFLAKE_RADIUS * 0.7, this.y - SNOWFLAKE_RADIUS * 0.7);
    ctx.lineTo(this.x + SNOWFLAKE_RADIUS * 0.7, this.y + SNOWFLAKE_RADIUS * 0.7);
    ctx.moveTo(this.x - SNOWFLAKE_RADIUS * 0.7, this.y + SNOWFLAKE_RADIUS * 0.7);
    ctx.lineTo(this.x + SNOWFLAKE_RADIUS * 0.7, this.y - SNOWFLAKE_RADIUS * 0.7);
    ctx.stroke();
    ctx.restore();
  }
}

// ===== Game Class =====
class Game {
  constructor(canvas) {
    this.canvas = canvas;
    this.ctx = canvas.getContext("2d");

    this.state = "menu";
    this.lastTimestamp = 0;

    this.blueScore = 0;
    this.orangeScore = 0;

    this.statusEl = document.getElementById("statusText");
    this.blueScoreEl = document.getElementById("blueScore");
    this.orangeScoreEl = document.getElementById("orangeScore");

    this.blueCars = [];
    this.orangeCars = [];
    this.ball = null;

    this.apples = [];
    this.appleSpawnTimer = 0;

    this.stars = [];
    this.starSpawnTimer = 0;

    this.peaches = [];
    this.peachSpawnTimer = 0;

    this.guns = [];
    this.gunSpawnTimer = 0;

    this.snowflakes = [];
    this.snowflakeSpawnTimer = 0;

    this.goalPauseTimer = 0;
    this.throwInTimer = 0;
    this.throwInSide = null;
    this.throwInCooldown = 0;
    this.winner = null;
    this.difficulty = "medium";
    this.matchSize = "3v3";
    this.gameType = "bots";

    this.blueSpawns = [];
    this.orangeSpawns = [];

    // Time stop
    this.timeStopActive = false;
    this.timeStopTimer = 0;
    this.timeStopOwner = null;

    requestAnimationFrame(this.loop.bind(this));
  }

  startMatch(customization, difficulty = "medium", matchSize = "3v3", gameType = "bots") {
    this.blueScore = 0;
    this.orangeScore = 0;
    this.updateScoreUI();

    this.difficulty = difficulty;
    this.matchSize = "1v1"; // force only 1v1 mode
    this.gameType = gameType;

    this.apples = [];
    this.appleSpawnTimer = 0;
    this.stars = [];
    this.starSpawnTimer = 2;

    this.peaches = [];
    this.peachSpawnTimer = PEACH_INTERVAL;

    this.guns = [];
    this.gunSpawnTimer = GUN_INTERVAL;

    this.snowflakes = [];
    this.snowflakeSpawnTimer = randRange(SNOWFLAKE_MIN_INTERVAL, SNOWFLAKE_MAX_INTERVAL);

    this.timeStopActive = false;
    this.timeStopOwner = null;
    this.timeStopTimer = 0;
    this.throwInCooldown = 0;

    if (gameType === "friend") {
      this.matchSize = "1v1";
    }

    const centerY = FIELD_HEIGHT / 2;

    this.blueSpawns = [
      { x: FIELD_WIDTH * 0.25, y: centerY,      angle: 0 },
      { x: FIELD_WIDTH * 0.22, y: centerY - 80, angle: 0 },
      { x: FIELD_WIDTH * 0.22, y: centerY + 80, angle: 0 }
    ];

    this.orangeSpawns = [
      { x: FIELD_WIDTH * 0.75, y: centerY,      angle: Math.PI },
      { x: FIELD_WIDTH * 0.78, y: centerY - 80, angle: Math.PI },
      { x: FIELD_WIDTH * 0.78, y: centerY + 80, angle: Math.PI }
    ];

    let numBlue = 1;
    let numOrange = 1;

    this.blueCars = [];
    this.orangeCars = [];

    if (gameType === "friend") {
      const p1Spawn = this.blueSpawns[0];
      const p2Spawn = this.orangeSpawns[0];
      const p1 = new Car(
        p1Spawn.x, p1Spawn.y, p1Spawn.angle,
        customization.color,
        customization.decal,
        "blue",
        true,
        "Player 1",
        "medium",
        customization.bodyType,
        "p1"
      );
      const p2 = new Car(
        p2Spawn.x, p2Spawn.y, p2Spawn.angle,
        "#ff9800",
        "stripe",
        "orange",
        true,
        "Player 2",
        "medium",
        "standard",
        "p2"
      );
      this.blueCars.push(p1);
      this.orangeCars.push(p2);
    } else {
      const pSpawn = this.blueSpawns[0];
      const player = new Car(
        pSpawn.x, pSpawn.y, pSpawn.angle,
        customization.color,
        customization.decal,
        "blue",
        true,
        "You",
        "medium",
        customization.bodyType,
        "p1",
        "striker"
      );
      this.blueCars.push(player);

      const blueBotColors = ["#1976d2", "#1e88e5"];
      const blueBotDecals = ["stripe", "circle"];
      const blueRoles = ["mid", "defender"];
      for (let i = 1; i < numBlue; i++) {
        const spawn = this.blueSpawns[i];
        this.blueCars.push(
          new Car(
            spawn.x, spawn.y, spawn.angle,
            blueBotColors[(i - 1) % blueBotColors.length],
            blueBotDecals[(i - 1) % blueBotDecals.length],
            "blue",
            false,
            `Blue Bot ${i}`,
            difficulty,
            "standard",
            "p1",
            blueRoles[(i - 1) % blueRoles.length]
          )
        );
      }

      const orangeBotColors = ["#ff9800", "#ffb300", "#f57c00"];
      const orangeBotDecals = ["stripe", "circle", "star"];
      const orangeRoles = ["striker", "mid", "defender"];
      for (let i = 0; i < numOrange; i++) {
        const spawn = this.orangeSpawns[i];
        this.orangeCars.push(
          new Car(
            spawn.x, spawn.y, spawn.angle,
            orangeBotColors[i % orangeBotColors.length],
            orangeBotDecals[i % orangeBotDecals.length],
            "orange",
            false,
            `Orange Bot ${i + 1}`,
            difficulty,
            "standard",
            "p1",
            orangeRoles[i % orangeRoles.length]
          )
        );
      }
    }

    this.ball = new Ball(FIELD_WIDTH / 2, FIELD_HEIGHT / 2);

    this.state = "playing";
    this.winner = null;
    const label = (gameType === "friend") ? "Friend 1v1" : this.matchSize.toUpperCase() + " vs Bots";
    this.statusEl.textContent = `${label} started! Difficulty: ${difficulty}. First to 3 goals.`;
  }

  resetPositions() {
    const allBlue = this.blueCars;
    const allOrange = this.orangeCars;

    for (let i = 0; i < allBlue.length; i++) {
      const spawn = this.blueSpawns[i];
      if (!spawn) continue;
      const car = allBlue[i];
      car.x = spawn.x;
      car.y = spawn.y;
      car.vx = 0;
      car.vy = 0;
      car.angle = spawn.angle;
    }
    for (let i = 0; i < allOrange.length; i++) {
      const spawn = this.orangeSpawns[i];
      if (!spawn) continue;
      const car = allOrange[i];
      car.x = spawn.x;
      car.y = spawn.y;
      car.vx = 0;
      car.vy = 0;
      car.angle = spawn.angle;
    }

    this.ball.x = FIELD_WIDTH / 2;
    this.ball.y = FIELD_HEIGHT / 2;
    this.ball.vx = 0;
    this.ball.vy = 0;
    this.ball.lastTouchedBy = null;

    this.goalPauseTimer = 1.5;
    this.state = "goalPause";
  }

  updateScoreUI() {
    this.blueScoreEl.textContent = "Blue " + this.blueScore;
    this.orangeScoreEl.textContent = "Orange " + this.orangeScore;
  }

  getAllCars() {
    return this.blueCars.concat(this.orangeCars);
  }

  loop(timestamp) {
    const dt = this.lastTimestamp ? (timestamp - this.lastTimestamp) / 1000 : 0;
    this.lastTimestamp = timestamp;

    this.update(dt);
    this.draw();

    requestAnimationFrame(this.loop.bind(this));
  }

  triggerTimeStop(car) {
    this.timeStopActive = true;
    this.timeStopOwner = car;
    this.timeStopTimer = TIME_STOP_DURATION;
    car.insaneBoost = INSANE_SPEED_MULTIPLIER;
    this.statusEl.textContent = `${car.name} grabbed the Snowflake! Time frozen!`;
  }

  update(dt) {
    if (!dt) return;

    if (this.throwInCooldown > 0) {
      this.throwInCooldown -= dt;
    }

    // Handle global time stop countdown
    if (this.timeStopActive) {
      this.timeStopTimer -= dt;
      if (this.timeStopTimer <= 0) {
        this.timeStopActive = false;
        if (this.timeStopOwner) {
          this.timeStopOwner.insaneBoost = 1;
        }
        this.timeStopOwner = null;
        this.statusEl.textContent = `Time freeze over!`;
      }
    }

    if (this.state === "playing") {
      const allCars = this.getAllCars();

      // Input / AI
      for (const car of allCars) {
        if (this.timeStopActive && car !== this.timeStopOwner) {
          continue; // frozen
        }
        if (car.isPlayer) {
          car.handlePlayerInput(dt);
        } else {
          const teammates = (car.team === "blue") ? this.blueCars : this.orangeCars;
          const opponents = (car.team === "blue") ? this.orangeCars : this.blueCars;
          car.applyAI(dt, this.ball, teammates, opponents);
        }
      }

      // Physics
      for (const car of allCars) {
        if (this.timeStopActive && car !== this.timeStopOwner) continue;
        car.update(dt);
      }

      this.resolveCarCollisions(allCars);

      const allowWorldUpdate = !this.timeStopActive || (this.timeStopActive && this.timeStopOwner && !this.timeStopOwner.isPlayer);

      if (allowWorldUpdate) {
        this.ball.update(dt);

        this.updateApples(dt);
        this.updateStars(dt);
        this.updatePeaches(dt);
        this.updateGuns(dt);
        this.updateSnowflakes(dt);

        for (const car of allCars) {
          this.handleApplePickup(car);
          this.handleStarPickup(car);
          this.handlePeachPickup(car);
          this.handleGunPickup(car);
          this.handleSnowflakePickup(car);
        }

        for (const car of allCars) this.handleCarBallCollision(car, this.ball);

        this.handleBallWallAndGoal();
        // throw-ins disabled; ball now bounces off top/bottom
      }
    } else if (this.state === "goalPause") {
      this.goalPauseTimer -= dt;
      if (this.goalPauseTimer <= 0) {
        if (this.winner) {
          this.state = "gameOver";
          this.statusEl.textContent = `${this.winner} wins! Click Start Match to play again.`;
        } else {
          this.state = "playing";
          const label = (this.gameType === "friend") ? "Friend 1v1" : this.matchSize.toUpperCase();
          this.statusEl.textContent = `Play continues! Mode: ${label}, Difficulty: ${this.difficulty}.`;
        }
      }
    } else if (this.state === "throwIn") {
      this.throwInTimer -= dt;
      if (this.throwInTimer <= 0) {
        this.state = "playing";
        this.statusEl.textContent = `Throw-in taken. Play continues.`;
      }
    }
  }

  resolveCarCollisions(cars) {
    const minDist = CAR_RADIUS * 2;
    for (let i = 0; i < cars.length; i++) {
      for (let j = i + 1; j < cars.length; j++) {
        const a = cars[i];
        const b = cars[j];
        const dx = b.x - a.x;
        const dy = b.y - a.y;
        const dist = Math.hypot(dx, dy);
        if (dist > 0 && dist < minDist) {
          const overlap = (minDist - dist) / 2;
          const nx = dx / dist;
          const ny = dy / dist;

          a.x -= nx * overlap;
          a.y -= ny * overlap;
          b.x += nx * overlap;
          b.y += ny * overlap;

          // Push ability: apply impulse from the car that has pushActive
          if (a.pushActive && !b.pushActive) {
            b.vx += nx * PUSH_FORCE;
            b.vy += ny * PUSH_FORCE;
          } else if (b.pushActive && !a.pushActive) {
            a.vx -= nx * PUSH_FORCE;
            a.vy -= ny * PUSH_FORCE;
          }

          const margin = CAR_RADIUS;
          a.x = clamp(a.x, margin, FIELD_WIDTH - margin);
          a.y = clamp(a.y, margin, FIELD_HEIGHT - margin);
          b.x = clamp(b.x, margin, FIELD_WIDTH - margin);
          b.y = clamp(b.y, margin, FIELD_HEIGHT - margin);
        }
      }
    }
  }

  updateApples(dt) {
    this.appleSpawnTimer -= dt;
    if (this.appleSpawnTimer <= 0 && this.apples.length < MAX_APPLES) {
      const margin = 40;
      const x = randRange(margin, FIELD_WIDTH - margin);
      const y = randRange(margin, FIELD_HEIGHT - margin);
      this.apples.push(new Apple(x, y));
      this.appleSpawnTimer = randRange(1.5, 3.5);
    }
  }

  updateStars(dt) {
    this.starSpawnTimer -= dt;
    if (this.starSpawnTimer <= 0 && this.stars.length < MAX_STARS) {
      const margin = 40;
      const x = randRange(margin, FIELD_WIDTH - margin);
      const y = randRange(margin, FIELD_HEIGHT - margin);
      this.stars.push(new StarPickup(x, y));
      this.starSpawnTimer = randRange(6, 10);
    }
  }


  updatePeaches(dt) {
    this.peachSpawnTimer -= dt;
    if (this.peachSpawnTimer <= 0 && this.peaches.length === 0) {
      const margin = 60;
      const x = randRange(margin, FIELD_WIDTH - margin);
      const y = randRange(margin, FIELD_HEIGHT - margin);
      this.peaches.push(new Peach(x, y));
      this.peachSpawnTimer = PEACH_INTERVAL;
    }
  }

  handlePeachPickup(car) {
    for (let i = this.peaches.length - 1; i >= 0; i--) {
      const peach = this.peaches[i];
      const d = distance(car.x, car.y, peach.x, peach.y);
      if (d < CAR_RADIUS + PEACH_RADIUS) {
        car.givePeach();
        this.peaches.splice(i, 1);
      }
    }
  }

  updateGuns(dt) {
    this.gunSpawnTimer -= dt;
    if (this.gunSpawnTimer <= 0 && this.guns.length === 0) {
      const margin = 80;
      const x = randRange(margin, FIELD_WIDTH - margin);
      const y = randRange(margin, FIELD_HEIGHT - margin);
      this.guns.push(new Gun(x, y));
      this.gunSpawnTimer = GUN_INTERVAL;
    }
  }

  handleGunPickup(car) {
    for (let i = this.guns.length - 1; i >= 0; i--) {
      const gun = this.guns[i];
      const d = distance(car.x, car.y, gun.x, gun.y);
      if (d < CAR_RADIUS + 10) {
        car.gunReady = true;
        this.guns.splice(i, 1);
      }
    }
  }

  updateSnowflakes(dt) {
    this.snowflakeSpawnTimer -= dt;
    if (
      this.snowflakeSpawnTimer <= 0 &&
      this.snowflakes.length === 0 &&
      !this.timeStopActive
    ) {
      const margin = 60;
      const x = randRange(margin, FIELD_WIDTH - margin);
      const y = randRange(margin, FIELD_HEIGHT - margin);
      this.snowflakes.push(new Snowflake(x, y));
      this.snowflakeSpawnTimer = randRange(SNOWFLAKE_MIN_INTERVAL, SNOWFLAKE_MAX_INTERVAL);
    }
  }

  handleApplePickup(car) {
    for (let i = this.apples.length - 1; i >= 0; i--) {
      const apple = this.apples[i];
      const d = distance(car.x, car.y, apple.x, apple.y);
      if (d < CAR_RADIUS + APPLE_RADIUS) {
        car.giveApple();
        this.apples.splice(i, 1);
      }
    }
  }

  handleStarPickup(car) {
    for (let i = this.stars.length - 1; i >= 0; i--) {
      const star = this.stars[i];
      const d = distance(car.x, car.y, star.x, star.y);
      if (d < CAR_RADIUS + STAR_RADIUS) {
        car.giveStar();
        this.stars.splice(i, 1);
      }
    }
  }

  handleSnowflakePickup(car) {
    if (this.timeStopActive) return;
    for (let i = this.snowflakes.length - 1; i >= 0; i--) {
      const flake = this.snowflakes[i];
      const d = distance(car.x, car.y, flake.x, flake.y);
      if (d < CAR_RADIUS + SNOWFLAKE_RADIUS) {
        this.snowflakes.splice(i, 1);
        this.triggerTimeStop(car);
        break;
      }
    }
  }

  awardAutoGoal(car) {
    if (!car) return;
    const teamName = car.team === "blue" ? "Blue" : "Orange";
    if (car.team === "blue") {
      this.blueScore++;
    } else {
      this.orangeScore++;
    }
    this.updateScoreUI();
    car.goals++;
    this.statusEl.textContent = `AUTO GOAL! ${teamName} scores (${car.name}'s curve shot).`;
    if (this.blueScore >= MAX_SCORE) {
      this.winner = "Blue";
    }
    if (this.orangeScore >= MAX_SCORE) {
      this.winner = "Orange";
    }
    this.resetPositions();
  }

  handleBallWallAndGoal() {
    if (this.ball.x - BALL_RADIUS < 0) {
      if (this.ball.y > GOAL_TOP && this.ball.y < GOAL_BOTTOM) {
        this.orangeScore++;
        this.updateScoreUI();

        const scorer = this.ball.lastTouchedBy;
        if (scorer) scorer.goals++;

        const scorerName = scorer ? scorer.name : "Orange team";
        this.statusEl.textContent = `GOAL! Orange scores (${scorerName}).`;
        if (this.orangeScore >= MAX_SCORE) {
          this.winner = "Orange";
        }
        this.resetPositions();
      } else {
        this.ball.x = BALL_RADIUS;
        this.ball.vx = -this.ball.vx;
      }
    }

    if (this.ball.x + BALL_RADIUS > FIELD_WIDTH) {
      if (this.ball.y > GOAL_TOP && this.ball.y < GOAL_BOTTOM) {
        this.blueScore++;
        this.updateScoreUI();

        const scorer = this.ball.lastTouchedBy;
        if (scorer) scorer.goals++;

        const scorerName = scorer ? scorer.name : "Blue team";
        this.statusEl.textContent = `GOAL! Blue scores (${scorerName}).`;
        if (this.blueScore >= MAX_SCORE) {
          this.winner = "Blue";
        }
        this.resetPositions();
      } else {
        this.ball.x = FIELD_WIDTH - BALL_RADIUS;
        this.ball.vx = -this.ball.vx;
      }
    }
  }

  handleThrowIn() {
    // disabled: ball now simply bounces off boundaries
    return;

    if (this.ball.y - BALL_RADIUS < 0 || this.ball.y + BALL_RADIUS > FIELD_HEIGHT) {
      const side = this.ball.y < FIELD_HEIGHT / 2 ? "top" : "bottom";
      let teamWithThrow = "Blue";
      if (this.ball.lastTouchedBy && this.ball.lastTouchedBy.team === "blue") {
        teamWithThrow = "Orange";
      } else if (this.ball.lastTouchedBy && this.ball.lastTouchedBy.team === "orange") {
        teamWithThrow = "Blue";
      }

      const marginX = 80;
      const x = clamp(this.ball.x, marginX, FIELD_WIDTH - marginX);
      const y = side === "top" ? BALL_RADIUS + 10 : FIELD_HEIGHT - BALL_RADIUS - 10;

      this.ball.x = x;
      this.ball.y = y;
      this.ball.vx = 0;
      this.ball.vy = 0;

      // Position throw-in passer and move other cars far away
      const throwTeamCars = teamWithThrow === "Blue" ? this.blueCars : this.orangeCars;
      const otherCars = teamWithThrow === "Blue" ? this.orangeCars : this.blueCars;

      // choose passer = closest from throw team
      let passer = throwTeamCars[0] || null;
      let bestDist = Infinity;
      for (const car of throwTeamCars) {
        const d = distance(car.x, car.y, x, y);
        if (d < bestDist) {
          bestDist = d;
          passer = car;
        }
      }

      const margin = CAR_RADIUS + 10;
      if (passer) {
        passer.x = x;
        passer.y = side === "top" ? y + margin : y - margin;
        passer.vx = 0;
        passer.vy = 0;
      }

      const pushDist = 220;

      const moveAway = (carList) => {
        for (const car of carList) {
          if (car === passer) continue;
          let dx = car.x - x;
          let dy = car.y - y;
          let len = Math.hypot(dx, dy);
          if (len === 0) {
            dx = 1; dy = 0; len = 1;
          }
          dx /= len; dy /= len;
          car.x = x + dx * pushDist;
          car.y = clamp(y + dy * pushDist, margin, FIELD_HEIGHT - margin);
          car.vx = 0;
          car.vy = 0;
        }
      };

      moveAway(throwTeamCars);
      moveAway(otherCars);

      this.state = "throwIn";
      this.throwInTimer = 1.2;
      this.throwInSide = side;
      this.throwInCooldown = 3.0;
      this.statusEl.textContent = `Throw-in for ${teamWithThrow}!`;
    }
  }

  handleCarBallCollision(car, ball) {
    const d = distance(car.x, car.y, ball.x, ball.y);
    const minDist = CAR_RADIUS + BALL_RADIUS;

    if (d < minDist && d > 0) {
      const overlap = minDist - d;
      const nx = (ball.x - car.x) / d;
      const ny = (ball.y - car.y) / d;

      ball.x += nx * overlap;
      ball.y += ny * overlap;

      const relativeSpeedX = car.vx - ball.vx;
      const relativeSpeedY = car.vy - ball.vy;
      const impactSpeed = relativeSpeedX * nx + relativeSpeedY * ny;

      if (impactSpeed > 0) {
        let mult = BALL_HIT_MULTIPLIER;
        if (car.peachReady) {
          mult *= PEACH_BOUNCE_MULTIPLIER;
          car.peachReady = false;
        }

        // Base hit
        let vx = nx * impactSpeed * mult;
        let vy = ny * impactSpeed * mult;

        // Gun adds sideways spin (curve) but no auto-goal
        if (car.gunReady) {
          car.gunReady = false;
          const len = Math.hypot(vx, vy) || 1;
          const cx = -vy / len;
          const cy = vx / len;
          vx += cx * GUN_CURVE_STRENGTH;
          vy += cy * GUN_CURVE_STRENGTH;
        }

        ball.vx += vx;
        ball.vy += vy;
      }

      ball.lastTouchedBy = car;
    }
  }


  drawField() {
    const ctx = this.ctx;

    ctx.fillStyle = "#2e7d32";
    ctx.fillRect(0, 0, FIELD_WIDTH, FIELD_HEIGHT);

    // Out-of-bounds zones (visual) at top/bottom
    ctx.fillStyle = "rgba(0,0,0,0.35)";
    ctx.fillRect(0, 0, FIELD_WIDTH, 10);
    ctx.fillRect(0, FIELD_HEIGHT - 10, FIELD_WIDTH, 10);

    ctx.strokeStyle = "rgba(255,255,255,0.6)";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(FIELD_WIDTH / 2, 0);
    ctx.lineTo(FIELD_WIDTH / 2, FIELD_HEIGHT);
    ctx.stroke();

    ctx.beginPath();
    ctx.arc(FIELD_WIDTH / 2, FIELD_HEIGHT / 2, 60, 0, Math.PI * 2);
    ctx.stroke();

    ctx.fillStyle = "rgba(33,150,243,0.6)";
    ctx.fillRect(0, GOAL_TOP, GOAL_WIDTH, GOAL_HEIGHT);

    ctx.fillStyle = "rgba(255,152,0,0.6)";
    ctx.fillRect(FIELD_WIDTH - GOAL_WIDTH, GOAL_TOP, GOAL_WIDTH, GOAL_HEIGHT);
  }

  drawRankingOverlay() {
    const ctx = this.ctx;
    const allCars = this.getAllCars().slice();

    allCars.sort((a, b) => b.goals - a.goals);

    const width = 320;
    const rowHeight = 22;
    const padding = 12;
    const headerHeight = 26;
    const height = padding * 2 + headerHeight + rowHeight * allCars.length;

    const x = FIELD_WIDTH - width - 16;
    const y = 16;

    ctx.save();
    ctx.shadowColor = "rgba(0,0,0,0.6)";
    ctx.shadowBlur = 10;
    ctx.fillStyle = "rgba(20,20,30,0.9)";
    ctx.fillRect(x, y, width, height);

    ctx.shadowBlur = 0;
    ctx.strokeStyle = "rgba(255,255,255,0.15)";
    ctx.lineWidth = 1;
    ctx.strokeRect(x, y, width, height);

    // Header bar
    ctx.fillStyle = "rgba(63,81,181,0.9)";
    ctx.fillRect(x, y, width, headerHeight);

    ctx.fillStyle = "#fff";
    ctx.font = "bold 14px system-ui";
    ctx.textAlign = "left";
    ctx.fillText("Scoreboard (TAB)", x + padding, y + headerHeight - 8);

    // Column headers
    ctx.fillStyle = "rgba(255,255,255,0.6)";
    ctx.font = "11px system-ui";
    const colRankX = x + padding;
    const colNameX = x + padding + 28;
    const colGoalsX = x + width - padding - 40;
    let offsetY = y + headerHeight + 6;
    ctx.fillText("#", colRankX, offsetY);
    ctx.fillText("Player", colNameX, offsetY);
    ctx.fillText("Goals", colGoalsX, offsetY);

    offsetY += 6;

    // Rows
    ctx.font = "12px system-ui";
    allCars.forEach((car, index) => {
      offsetY += rowHeight;
      // background stripe
      if (index % 2 === 0) {
        ctx.fillStyle = "rgba(255,255,255,0.03)";
        ctx.fillRect(x + 1, offsetY - rowHeight + 4, width - 2, rowHeight);
      }

      // Team / player color
      if (car.isPlayer) {
        ctx.fillStyle = "#ffeb3b";
      } else if (car.team === "blue") {
        ctx.fillStyle = "#90caf9";
      } else {
        ctx.fillStyle = "#ffcc80";
      }

      // Rank index
      ctx.textAlign = "left";
      ctx.fillText(String(index + 1), colRankX, offsetY);

      // Team dot
      ctx.beginPath();
      ctx.arc(colNameX - 8, offsetY - 6, 4, 0, Math.PI * 2);
      ctx.fill();

      // Name (shorten if too long)
      const name = car.name.length > 14 ? car.name.slice(0, 12) + "…" : car.name;
      ctx.fillText(name, colNameX, offsetY);

      // Goals
      ctx.textAlign = "right";
      ctx.fillText(String(car.goals), x + width - padding, offsetY);
    });

    ctx.restore();
  }


  draw() {
    const ctx = this.ctx;
    ctx.clearRect(0, 0, FIELD_WIDTH, FIELD_HEIGHT);

    this.drawField();

    for (const apple of this.apples) apple.draw(ctx);
    for (const star of this.stars) star.draw(ctx);
    for (const peach of this.peaches) peach.draw(ctx);
    for (const gun of this.guns) gun.draw(ctx);
    for (const flake of this.snowflakes) flake.draw(ctx);
    if (this.ball) this.ball.draw(ctx);

    for (const car of this.getAllCars()) car.draw(ctx);

    if (this.state === "gameOver") {
      ctx.save();
      ctx.fillStyle = "rgba(0,0,0,0.5)";
      ctx.fillRect(0, 0, FIELD_WIDTH, FIELD_HEIGHT);
      ctx.fillStyle = "#fff";
      ctx.font = "32px system-ui";
      ctx.textAlign = "center";
      ctx.fillText(`${this.winner} Wins!`, FIELD_WIDTH / 2, FIELD_HEIGHT / 2);
      ctx.restore();
    }

    if (this.timeStopActive) {
      ctx.save();
      ctx.fillStyle = "rgba(187,222,251,0.25)";
      ctx.fillRect(0, 0, FIELD_WIDTH, FIELD_HEIGHT);
      ctx.restore();
    }

    if (keys["Tab"]) {
      this.drawRankingOverlay();
    }
  }

  spawnAppleNow() {
    const margin = 80;
    const x = randRange(margin, FIELD_WIDTH - margin);
    const y = randRange(margin, FIELD_HEIGHT - margin);
    this.apples.push(new Apple(x, y));
  }

  spawnPeachNow() {
    const margin = 80;
    const x = randRange(margin, FIELD_WIDTH - margin);
    const y = randRange(margin, FIELD_HEIGHT - margin);
    this.peaches.push(new Peach(x, y));
  }

  spawnGunNow() {
    const margin = 80;
    const x = randRange(margin, FIELD_WIDTH - margin);
    const y = randRange(margin, FIELD_HEIGHT - margin);
    this.guns.push(new Gun(x, y));
  }

  spawnStarNow() {
    const margin = 80;
    const x = randRange(margin, FIELD_WIDTH - margin);
    const y = randRange(margin, FIELD_HEIGHT - margin);
    this.stars.push(new StarPickup(x, y));
  }

}
// ===== Initialization & Customization Hookup =====
const canvas = document.getElementById("gameCanvas");
const game = new Game(canvas);

document.getElementById("startButton").addEventListener("click", () => {
  const colorInput = document.querySelector('input[name="carColor"]:checked');
  const decalInput = document.querySelector('input[name="carDecal"]:checked');
  const difficultyInput = document.querySelector('input[name="difficulty"]:checked');
  const bodyTypeInput = document.querySelector('input[name="bodyType"]:checked');
  const matchSizeInput = document.querySelector('input[name="matchSize"]:checked');
  const gameTypeInput = document.querySelector('input[name="gameType"]:checked');

  const customization = {
    color: colorInput ? colorInput.value : "#2196f3",
    decal: decalInput ? decalInput.value : "none",
    bodyType: bodyTypeInput ? bodyTypeInput.value : "standard"
  };

  const difficulty = difficultyInput ? difficultyInput.value : "medium";
  const matchSize = matchSizeInput ? matchSizeInput.value : "3v3";
  const gameType = gameTypeInput ? gameTypeInput.value : "bots";

  game.startMatch(customization, difficulty, matchSize, gameType);
});

const spawnAppleBtn = document.getElementById("spawnAppleBtn");
const spawnPeachBtn = document.getElementById("spawnPeachBtn");
const spawnGunBtn = document.getElementById("spawnGunBtn");
const spawnStarBtn = document.getElementById("spawnStarBtn");

if (spawnAppleBtn) {
  spawnAppleBtn.addEventListener("click", () => {
    if (game.state === "playing") game.spawnAppleNow();
  });
}
if (spawnPeachBtn) {
  spawnPeachBtn.addEventListener("click", () => {
    if (game.state === "playing") game.spawnPeachNow();
  });
}
if (spawnGunBtn) {
  spawnGunBtn.addEventListener("click", () => {
    if (game.state === "playing") game.spawnGunNow();
  });
}
if (spawnStarBtn) {
  spawnStarBtn.addEventListener("click", () => {
    if (game.state === "playing") game.spawnStarNow();
  });
}

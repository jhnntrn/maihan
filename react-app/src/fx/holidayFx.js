// Handmade-paper holiday effects. One full-screen canvas, drawn only while an
// effect is playing. Every piece looks like a die-cut paper sticker: flat
// color, a white edge and a soft shadow, and it "flips" as it turns.
//
// playHolidayFx(activityId, energy) is called by a timeline card the first
// time it scrolls into view. Energy comes from the card's mood, so a sad
// Christmas gets a few slow snowflakes instead of a blizzard.

const TAU = Math.PI * 2;
const rand = (a, b) => a + Math.random() * (b - a);
const pick = (list) => list[Math.floor(Math.random() * list.length)];

const PALETTES = {
  newYear: ["#ffcf4d", "#ff67a1", "#ff9a5c", "#5fb6ee", "#fff3e0", "#c792ea"],
  tet: ["#e23b3b", "#ffcf4d", "#ff9a5c", "#f7d774"],
  love: ["#ff67a1", "#ff9cc9", "#e23b5b", "#ffd1e3"],
  birthday: ["#ffcf4d", "#5fb6ee", "#ff67a1", "#93c48b", "#c792ea", "#ff9a5c"],
  gold: ["#ffcf4d", "#f7d774", "#e9b665", "#fff3e0"],
  snow: ["#ffffff", "#e8f4ff", "#d6e9ff"],
  autumn: ["#ff9a5c", "#ffcf4d", "#e23b3b"],
  halloween: ["#ff9a5c", "#4b3b5c", "#93c48b"],
  flowers: ["#ff9cc9", "#ffb3d6", "#ffd1e3", "#f7a8c4", "#fff3e0"],
};

// ---------- paper sprites ----------

const spriteCache = new Map();

function makeCanvas(w, h) {
  const c = document.createElement("canvas");
  c.width = Math.ceil(w);
  c.height = Math.ceil(h);
  return c;
}

function pathFor(ctx, shape, s) {
  ctx.beginPath();
  switch (shape) {
    case "heart": {
      const r = s / 2;
      ctx.moveTo(0, r * 0.75);
      ctx.bezierCurveTo(-r * 1.2, -r * 0.1, -r * 0.55, -r * 1.05, 0, -r * 0.4);
      ctx.bezierCurveTo(r * 0.55, -r * 1.05, r * 1.2, -r * 0.1, 0, r * 0.75);
      break;
    }
    case "star": {
      for (let i = 0; i < 10; i += 1) {
        const r = i % 2 ? s * 0.22 : s * 0.5;
        const a = (i / 10) * TAU - Math.PI / 2;
        ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r);
      }
      ctx.closePath();
      break;
    }
    case "drop": {
      // a raindrop / tear: pointed top, round bottom
      const r = s * 0.32;
      ctx.moveTo(0, -s / 2);
      ctx.bezierCurveTo(r * 0.6, -s * 0.18, r, s * 0.02, r, s * 0.18);
      ctx.arc(0, s * 0.18, r, 0, Math.PI);
      ctx.bezierCurveTo(-r, s * 0.02, -r * 0.6, -s * 0.18, 0, -s / 2);
      break;
    }
    case "dot":
      ctx.arc(0, 0, s / 2, 0, TAU);
      break;
    case "strip":
      ctx.rect(-s / 2, -s / 7, s, (s * 2) / 7);
      break;
    case "petal":
      ctx.ellipse(0, 0, s * 0.28, s * 0.5, 0, 0, TAU);
      break;
    case "blossom": {
      for (let i = 0; i < 5; i += 1) {
        const a = (i / 5) * TAU;
        ctx.moveTo(0, 0);
        ctx.ellipse(Math.cos(a) * s * 0.24, Math.sin(a) * s * 0.24, s * 0.24, s * 0.17, a, 0, TAU);
      }
      break;
    }
    default:
      ctx.rect(-s / 2, -s / 2, s, s);
  }
}

// A vector paper shape with a white die-cut edge.
function shapeSprite(shape, size, color) {
  const key = `${shape}|${size}|${color}`;
  if (spriteCache.has(key)) return spriteCache.get(key);
  const pad = 8;
  const c = makeCanvas(size + pad * 2, size + pad * 2);
  const ctx = c.getContext("2d");
  ctx.translate(c.width / 2, c.height / 2);
  ctx.lineJoin = "round";
  ctx.shadowColor = "rgba(90, 40, 60, 0.22)";
  ctx.shadowOffsetY = 2;
  ctx.shadowBlur = 3;
  pathFor(ctx, shape, size);
  ctx.strokeStyle = "#fffdf8";
  ctx.lineWidth = shape === "strip" || shape === "dot" ? 2 : 4;
  ctx.stroke();
  ctx.shadowColor = "transparent";
  ctx.fillStyle = color;
  pathFor(ctx, shape, size);
  ctx.fill();
  if (shape === "blossom") {
    ctx.fillStyle = "#e23b3b";
    ctx.beginPath();
    ctx.arc(0, 0, size * 0.09, 0, TAU);
    ctx.fill();
  }
  if (shape === "snowflake") {
    ctx.clearRect(-size, -size, size * 2, size * 2);
  }
  spriteCache.set(key, c);
  return c;
}

function snowflakeSprite(size) {
  const key = `snow|${size}`;
  if (spriteCache.has(key)) return spriteCache.get(key);
  const c = makeCanvas(size + 12, size + 12);
  const ctx = c.getContext("2d");
  ctx.translate(c.width / 2, c.height / 2);
  ctx.lineCap = "round";
  const arms = (width, color) => {
    ctx.strokeStyle = color;
    ctx.lineWidth = width;
    for (let i = 0; i < 6; i += 1) {
      ctx.save();
      ctx.rotate((i / 6) * TAU);
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(0, -size / 2);
      ctx.moveTo(0, -size * 0.28);
      ctx.lineTo(-size * 0.12, -size * 0.4);
      ctx.moveTo(0, -size * 0.28);
      ctx.lineTo(size * 0.12, -size * 0.4);
      ctx.stroke();
      ctx.restore();
    }
  };
  ctx.shadowColor = "rgba(60, 90, 130, 0.35)";
  ctx.shadowBlur = 3;
  ctx.shadowOffsetY = 1;
  arms(Math.max(4, size * 0.13), "#b9d4ee");
  ctx.shadowColor = "transparent";
  arms(Math.max(2, size * 0.07), "#ffffff");
  spriteCache.set(key, c);
  return c;
}

// A paper lantern: red body, gold caps, a few ribs and a tassel.
function lanternSprite(size, color) {
  const key = `lantern|${size}|${color}`;
  if (spriteCache.has(key)) return spriteCache.get(key);
  const w = size * 0.8;
  const h = size;
  const c = makeCanvas(w + 16, h + size * 0.5 + 16);
  const ctx = c.getContext("2d");
  ctx.translate(c.width / 2, 8 + h * 0.12);
  const body = () => {
    ctx.beginPath();
    ctx.ellipse(0, h * 0.42, w / 2, h * 0.36, 0, 0, TAU);
  };
  ctx.shadowColor = "rgba(90, 40, 60, 0.28)";
  ctx.shadowBlur = 4;
  ctx.shadowOffsetY = 2;
  body();
  ctx.strokeStyle = "#fffdf8";
  ctx.lineWidth = 5;
  ctx.stroke();
  ctx.shadowColor = "transparent";
  ctx.fillStyle = color;
  body();
  ctx.fill();
  ctx.strokeStyle = "rgba(120, 20, 20, 0.35)";
  ctx.lineWidth = 1.2;
  [-0.55, -0.2, 0.2, 0.55].forEach((k) => {
    ctx.beginPath();
    ctx.ellipse(0, h * 0.42, Math.abs(k) * w * 0.5 + 0.5, h * 0.36, 0, 0, TAU);
    ctx.stroke();
  });
  ctx.fillStyle = "#f7c531";
  ctx.strokeStyle = "#fffdf8";
  ctx.lineWidth = 2;
  [[0.02], [0.74]].forEach(([y]) => {
    ctx.beginPath();
    ctx.rect(-w * 0.22, h * y, w * 0.44, h * 0.1);
    ctx.stroke();
    ctx.fill();
  });
  ctx.strokeStyle = "#f7c531";
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(0, h * 0.84);
  ctx.lineTo(0, h * 1.1);
  ctx.stroke();
  ctx.fillStyle = "#e23b3b";
  ctx.fillRect(-2.5, h * 1.06, 5, h * 0.2);
  // a warm glow inside
  const glow = ctx.createRadialGradient(0, h * 0.42, 1, 0, h * 0.42, w * 0.45);
  glow.addColorStop(0, "rgba(255, 230, 150, 0.55)");
  glow.addColorStop(1, "rgba(255, 230, 150, 0)");
  ctx.fillStyle = glow;
  body();
  ctx.fill();
  spriteCache.set(key, c);
  return c;
}

// An emoji turned into a die-cut sticker (white outline + shadow).
function emojiSprite(emoji, size) {
  const key = `emoji|${emoji}|${size}`;
  if (spriteCache.has(key)) return spriteCache.get(key);
  const pad = 10;
  const w = size + pad * 2;
  const glyph = makeCanvas(w, w);
  const g = glyph.getContext("2d");
  g.textAlign = "center";
  g.textBaseline = "middle";
  g.font = `${size}px "Apple Color Emoji","Segoe UI Emoji","Noto Color Emoji",sans-serif`;
  g.fillText(emoji, w / 2, w / 2 + size * 0.06);

  const c = makeCanvas(w, w);
  const ctx = c.getContext("2d");
  const edge = Math.max(2.5, size * 0.07);
  for (let i = 0; i < 16; i += 1) {
    const a = (i / 16) * TAU;
    ctx.drawImage(glyph, Math.cos(a) * edge, Math.sin(a) * edge);
  }
  ctx.globalCompositeOperation = "source-in";
  ctx.fillStyle = "#fffdf8";
  ctx.fillRect(0, 0, w, w);
  ctx.globalCompositeOperation = "destination-over";
  ctx.shadowColor = "rgba(90, 40, 60, 0.25)";
  ctx.shadowBlur = 4;
  ctx.shadowOffsetY = 2;
  ctx.drawImage(c, 0, 0);
  ctx.shadowColor = "transparent";
  ctx.globalCompositeOperation = "source-over";
  ctx.drawImage(glyph, 0, 0);
  spriteCache.set(key, c);
  return c;
}

// ---------- particles ----------

function paperBit(x, y, vx, vy, palette, opts = {}) {
  const shape = opts.shape || pick(["strip", "strip", "dot", "star", "heart"].slice(0, opts.shapes || 4));
  const size = opts.size || rand(11, 19);
  return {
    sprite: shape === "snowflake" ? snowflakeSprite(size) : shapeSprite(shape, Math.round(size), pick(palette)),
    x,
    y,
    vx,
    vy,
    rot: rand(0, TAU),
    vr: rand(-6, 6),
    flip: rand(0, TAU),
    vflip: opts.vflip ?? rand(4, 10),
    gravity: opts.gravity ?? 260,
    drag: opts.drag ?? 1.6,
    sway: opts.sway ?? 0,
    swayPhase: rand(0, TAU),
    life: opts.life ?? rand(1.8, 2.6),
    age: 0,
    terminal: opts.terminal ?? 220,
  };
}

function stickerBit(emoji, x, y, vx, vy, opts = {}) {
  const size = Math.round(opts.size || rand(26, 40));
  return {
    sprite: emojiSprite(emoji, size),
    x,
    y,
    vx,
    vy,
    rot: rand(-0.3, 0.3),
    vr: rand(-0.6, 0.6),
    flip: 0,
    vflip: opts.flip ? rand(1.5, 3) : 0,
    gravity: opts.gravity ?? 0,
    drag: opts.drag ?? 0,
    sway: opts.sway ?? 30,
    swayPhase: rand(0, TAU),
    life: opts.life ?? rand(3, 4.2),
    age: 0,
    terminal: opts.terminal ?? 400,
    flap: opts.flap || 0,
  };
}

// A paper firework: a tiny shell rises, then bursts into paper bits.
function shell(fx, x, y, palette, opts = {}) {
  const count = Math.round((opts.count || 56) * fx.density);
  const power = opts.power || rand(300, 430);
  fx.later(opts.delay || 0, () => {
    // the trail
    for (let i = 0; i < 6; i += 1) {
      fx.add(paperBit(x + rand(-2, 2), fx.h + 10 + i * 14, 0, -(fx.h + 10 - y) / 0.42, ["#fff3e0"], {
        shape: "dot",
        size: 6 - i * 0.6,
        gravity: 0,
        drag: 0,
        terminal: 99999,
        life: 0.42,
      }));
    }
    fx.later(0.42, () => {
      fx.flash(x, y, pick(palette));
      for (let i = 0; i < count; i += 1) {
        const a = (i / count) * TAU + rand(-0.08, 0.08);
        let r = power * rand(0.72, 1.05);
        let dx = Math.cos(a);
        let dy = Math.sin(a);
        if (opts.heart) {
          // heart-shaped burst
          const t = a;
          dx = 16 * Math.sin(t) ** 3 / 16;
          dy = -(13 * Math.cos(t) - 5 * Math.cos(2 * t) - 2 * Math.cos(3 * t) - Math.cos(4 * t)) / 16;
          r = power * 1.05;
        }
        fx.add(paperBit(x, y, dx * r, dy * r, palette, {
          shapes: opts.shapes,
          shape: opts.shape,
          gravity: 150,
          drag: 1.9,
          terminal: 120,
          sway: 18,
          life: rand(1.6, 2.4),
        }));
      }
    });
  });
}

function fall(fx, maker, count, spread = 2.4) {
  const n = Math.round(count * fx.density);
  for (let i = 0; i < n; i += 1) {
    fx.later(rand(0, spread), () => fx.add(maker(rand(0, fx.w), -40)));
  }
}

function rise(fx, maker, count, spread = 2.2) {
  const n = Math.round(count * fx.density);
  for (let i = 0; i < n; i += 1) {
    fx.later(rand(0, spread), () => fx.add(maker(rand(fx.w * 0.05, fx.w * 0.95), fx.h + 40)));
  }
}

function cannon(fx, fromLeft, palette, count = 60) {
  const n = Math.round(count * fx.density);
  const x = fromLeft ? -10 : fx.w + 10;
  for (let i = 0; i < n; i += 1) {
    const a = fromLeft ? rand(-1.35, -0.75) : rand(-2.4, -1.8);
    const v = rand(fx.h * 0.95, fx.h * 1.5);
    fx.add(paperBit(x, fx.h * 0.92, Math.cos(a) * v, Math.sin(a) * v, palette, {
      gravity: 420,
      drag: 1.2,
      terminal: 160,
      sway: 40,
      life: rand(2.6, 3.4),
    }));
  }
}

const fallingPaper = (palette, shape, opts = {}) => (x, y) =>
  paperBit(x, y, rand(-20, 20), rand(40, 90), palette, {
    shape,
    size: opts.size ? rand(...opts.size) : rand(12, 20),
    gravity: 30,
    drag: 0.3,
    terminal: opts.terminal || rand(70, 120),
    sway: opts.sway || 46,
    life: opts.life || rand(4.2, 5.4),
  });

const risingSticker = (emojis, opts = {}) => (x, y) =>
  stickerBit(pick(emojis), x, y, rand(-10, 10), -rand(...(opts.speed || [110, 170])), {
    size: opts.size ? rand(...opts.size) : rand(28, 42),
    sway: opts.sway ?? 36,
    life: opts.life || rand(4, 5),
    flip: opts.flip,
  });

const fallingSticker = (emojis, opts = {}) => (x, y) =>
  stickerBit(pick(emojis), x, y, rand(-10, 10), rand(...(opts.speed || [80, 130])), {
    size: opts.size ? rand(...opts.size) : rand(24, 36),
    sway: opts.sway ?? 40,
    life: opts.life || rand(4.2, 5.2),
    flip: opts.flip,
  });

// ---------- recipes per event type ----------

const isPhone = () => window.innerWidth < 640;

const RECIPES = {
  // Sad days and breaks: slanted paper rain and a grey wash over the page.
  rain: {
    play(fx) {
      const stormy = fx.energy === "stormy";
      fx.density = (stormy ? 1.5 : 1) * (isPhone() ? 0.6 : 1);
      const slant = stormy ? 0.32 : 0.16;
      fx.wash = { age: 0, dur: 4.2, color: "70, 82, 104", peak: stormy ? 0.26 : 0.18 };
      fall(fx, (x, y) => {
        const v = rand(330, 470) * (stormy ? 1.25 : 1);
        return Object.assign(
          paperBit(x - fx.h * slant, y, v * slant, v, ["#9fb6d4", "#b9cde3", "#8fa6bf", "#c9d8ec"], {
            shape: "drop",
            size: rand(9, 16),
            gravity: 0,
            drag: 0,
            terminal: 9999,
            life: 3,
          }),
          { rot: -Math.atan(slant), vr: 0, vflip: 0 },
        );
      }, 70, 3);
      if (stormy) {
        fx.later(0.9, () => { fx.wash.flash = 0; });
        fx.later(2.3, () => { fx.wash.flash = 0; });
      }
    },
  },
  // Healing: paper flowers drift up and petals fall, soft and slow.
  bloom: {
    play(fx) {
      fx.density = isPhone() ? 0.6 : 1;
      rise(fx, (x, y) =>
        Object.assign(
          paperBit(x, y, rand(-12, 12), -rand(90, 140), ["#ffb3d6", "#ff9cc9", "#fff3e0", "#ffd23f", "#f7a8c4"], {
            shape: "blossom",
            size: rand(18, 30),
            gravity: 0,
            drag: 0,
            sway: 26,
            life: rand(4.5, 5.5),
            terminal: 400,
            vflip: rand(0.8, 1.6),
          }),
          { vr: rand(-0.8, 0.8) },
        ), 22, 2.4);
      fall(fx, fallingPaper(PALETTES.flowers, "petal", { size: [10, 16], life: 5 }), 26, 2.6);
      fall(fx, fallingSticker(["🌷", "🌸", "🌼"], { size: [24, 32], flip: true }), 6, 2);
    },
  },

  "new-year": {
    banner: "Happy New Year ✦ Chúc Mừng Năm Mới",
    tint: "#ffcf4d",
    play(fx) {
      const spots = [0.22, 0.72, 0.45, 0.85, 0.15, 0.58, 0.32];
      const shells = fx.energy === "low" ? 2 : fx.energy === "calm" ? 4 : 7;
      for (let i = 0; i < shells; i += 1) {
        shell(fx, fx.w * spots[i], fx.h * rand(0.16, 0.38), fx.energy === "low" ? PALETTES.gold : PALETTES.newYear, {
          delay: i * 0.34,
          shapes: i % 3 === 2 ? 3 : 4,
        });
      }
    },
  },
  tet: {
    banner: "Cung Chúc Tân Xuân 🧧",
    tint: "#e23b3b",
    play(fx) {
      fall(fx, fallingPaper(["#ffd23f", "#f7c531"], "blossom", { size: [16, 26] }), 30);
      fall(fx, fallingSticker(["🧧"], { size: [28, 36], flip: true }), 7, 2);
      if (fx.energy !== "low") {
        shell(fx, fx.w * 0.25, fx.h * 0.26, PALETTES.tet, { delay: 0.2 });
        shell(fx, fx.w * 0.75, fx.h * 0.22, PALETTES.tet, { delay: 0.75 });
      }
    },
  },
  valentine: {
    banner: "Happy Valentine's 💘",
    tint: "#ff67a1",
    play(fx) {
      rise(fx, (x, y) =>
        paperBit(x, y, rand(-20, 20), -rand(120, 190), PALETTES.love, {
          shape: "heart",
          size: rand(16, 32),
          gravity: -10,
          drag: 0.15,
          sway: 50,
          life: rand(4, 5),
          terminal: 400,
        }), 34);
      if (fx.energy === "bright") shell(fx, fx.w * 0.5, fx.h * 0.3, PALETTES.love, { heart: true, shape: "heart", delay: 0.5, count: 40 });
    },
  },
  birthday: {
    banner: "Sinh Nhật Vui Vẻ 🎂",
    tint: "#5fb6ee",
    play(fx) {
      cannon(fx, true, PALETTES.birthday);
      fx.later(0.15, () => cannon(fx, false, PALETTES.birthday));
      rise(fx, risingSticker(["🎈", "🎈", "🎈", "🎁"], { size: [34, 50], speed: [90, 140] }), 9, 1.8);
    },
  },
  anniversary: {
    banner: "Kỷ Niệm Của Tụi Mình 💞",
    tint: "#e9b665",
    play(fx) {
      fall(fx, fallingPaper(["#e23b5b", "#ff67a1", "#ff9cc9"], "petal", { size: [12, 20] }), 40);
      shell(fx, fx.w * 0.3, fx.h * 0.26, PALETTES.gold, { heart: true, shape: "star", delay: 0.3, count: 36 });
      if (fx.energy === "bright") shell(fx, fx.w * 0.7, fx.h * 0.3, PALETTES.love, { heart: true, shape: "heart", delay: 0.9, count: 36 });
    },
  },
  christmas: {
    banner: "Giáng Sinh An Lành 🎄",
    tint: "#93c48b",
    play(fx) {
      fall(fx, fallingPaper(PALETTES.snow, "snowflake", { size: [16, 30], terminal: 80, life: 6 }), 46, 2.8);
      if (fx.energy === "bright") fall(fx, fallingSticker(["⭐", "🎁", "🔔"], { size: [24, 32] }), 6, 2);
    },
  },
  "mid-autumn": {
    banner: "Trung Thu Vui Vẻ 🥮",
    tint: "#ff9a5c",
    play(fx) {
      fx.moon = { age: 0 };
      rise(fx, (x, y) => {
        const p = stickerBit("⭐", x, y, rand(-8, 8), -rand(100, 160), { sway: 22, life: 5.5 });
        p.rot = rand(-0.12, 0.12);
        p.vr = rand(-0.08, 0.08);
        p.sprite = lanternSprite(Math.round(rand(30, 46)), pick(["#e23b3b", "#e23b3b", "#ff9a5c"]));
        return p;
      }, 11, 2.6);
      // đèn ông sao: big paper star lanterns
      rise(fx, (x, y) => Object.assign(
        paperBit(x, y, rand(-8, 8), -rand(95, 140), ["#ffcf4d", "#e23b3b"], {
          shape: "star",
          size: rand(30, 44),
          gravity: 0,
          drag: 0,
          sway: 20,
          life: 5.5,
          terminal: 400,
          vflip: 1.2,
        }), { vr: rand(-0.4, 0.4) }), 5, 2.4);
    },
  },
  halloween: {
    banner: "Boo! 🎃",
    tint: "#ff9a5c",
    play(fx) {
      const n = Math.round(12 * fx.density);
      for (let i = 0; i < n; i += 1) {
        fx.later(rand(0, 1.8), () => {
          const ltr = Math.random() > 0.5;
          fx.add(stickerBit("🦇", ltr ? -40 : fx.w + 40, rand(fx.h * 0.1, fx.h * 0.6), (ltr ? 1 : -1) * rand(260, 420), rand(-30, 30), {
            size: rand(26, 40),
            sway: 60,
            flap: 14,
            life: 3,
          }));
        });
      }
      fall(fx, fallingSticker(["🎃", "🍬", "👻"], { size: [26, 36] }), 6, 1.6);
    },
  },
  "womens-day": {
    banner: "Tặng Em Nè 💐",
    tint: "#ff9cc9",
    play(fx) {
      fall(fx, fallingPaper(PALETTES.flowers, "petal", { size: [12, 20] }), 36);
      fall(fx, fallingSticker(["🌷", "🌸", "💐"], { size: [26, 36], flip: true }), 8, 2.2);
    },
  },
  festival: {
    tint: "#ffcf4d",
    play(fx) {
      cannon(fx, true, PALETTES.birthday, 40);
      fx.later(0.2, () => cannon(fx, false, PALETTES.birthday, 40));
    },
  },
  holiday: {
    tint: "#ffcf4d",
    play(fx) {
      cannon(fx, true, PALETTES.birthday, 50);
      fx.later(0.2, () => cannon(fx, false, PALETTES.birthday, 50));
    },
  },
};

export const FX_ACTIVITIES = Object.keys(RECIPES);
export const hasHolidayFx = (activityId) => Boolean(RECIPES[activityId]);

const DENSITY = { bright: 1, calm: 0.7, low: 0.4, stormy: 0.3 };

// ---------- the engine ----------

let engine = null;

function createEngine() {
  const canvas = document.createElement("canvas");
  canvas.className = "holiday-fx-canvas";
  canvas.setAttribute("aria-hidden", "true");
  document.body.appendChild(canvas);

  const banner = document.createElement("div");
  banner.className = "holiday-fx-banner";
  banner.setAttribute("aria-hidden", "true");
  document.body.appendChild(banner);

  const ctx = canvas.getContext("2d");
  const fx = {
    w: 0,
    h: 0,
    density: 1,
    energy: "bright",
    parts: [],
    timers: [],
    flashes: [],
    moon: null,
    wash: null,
    clock: 0,
    running: false,
    add(p) {
      this.parts.push(p);
    },
    later(t, fn) {
      this.timers.push({ at: this.clock + t, fn });
    },
    flash(x, y, color) {
      this.flashes.push({ x, y, color, age: 0 });
    },
  };

  const resize = () => {
    // Phones draw the full-screen canvas at 1.5x: paper bits still look
    // crisp and it's about half the pixels of 2x.
    const coarse = window.matchMedia?.("(pointer: coarse)").matches;
    const dpr = Math.min(window.devicePixelRatio || 1, coarse ? 1.5 : 2);
    fx.w = window.innerWidth;
    fx.h = window.innerHeight;
    canvas.width = fx.w * dpr;
    canvas.height = fx.h * dpr;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  };
  resize();
  window.addEventListener("resize", resize);

  let last = 0;
  const frame = (now) => {
    const dt = Math.min(0.05, (now - last) / 1000 || 0.016);
    last = now;
    fx.clock += dt;

    const due = fx.timers.filter((t) => t.at <= fx.clock);
    fx.timers = fx.timers.filter((t) => t.at > fx.clock);
    due.forEach((t) => t.fn());

    ctx.clearRect(0, 0, fx.w, fx.h);

    if (fx.moon) {
      fx.moon.age += dt;
      const a = Math.min(1, fx.moon.age / 1.2) * Math.min(1, Math.max(0, (6 - fx.moon.age) / 1.2));
      const mx = fx.w - Math.min(110, fx.w * 0.16);
      const my = Math.min(110, fx.h * 0.13);
      const r = Math.min(fx.w, fx.h) * 0.055;
      ctx.globalAlpha = a * 0.9;
      const glow = ctx.createRadialGradient(mx, my, r * 0.6, mx, my, r * 2.6);
      glow.addColorStop(0, "rgba(255, 214, 120, 0.45)");
      glow.addColorStop(1, "rgba(255, 214, 120, 0)");
      ctx.fillStyle = glow;
      ctx.fillRect(mx - r * 3, my - r * 3, r * 6, r * 6);
      ctx.fillStyle = "#ffe7a3";
      ctx.strokeStyle = "#fffdf8";
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.arc(mx, my, r, 0, TAU);
      ctx.fill();
      ctx.stroke();
      ctx.globalAlpha = 1;
      if (fx.moon.age > 6) fx.moon = null;
    }

    if (fx.wash) {
      const w = fx.wash;
      w.age += dt;
      const t = w.age / w.dur;
      const k = t < 0.2 ? t / 0.2 : t > 0.75 ? Math.max(0, (1 - t) / 0.25) : 1;
      ctx.fillStyle = `rgba(${w.color}, ${w.peak * k})`;
      ctx.fillRect(0, 0, fx.w, fx.h);
      if (w.flash !== undefined) {
        w.flash += dt;
        const f = Math.max(0, 1 - w.flash / 0.35);
        ctx.fillStyle = `rgba(255, 255, 255, ${0.35 * f * (w.flash < 0.08 || w.flash > 0.14 ? 1 : 0.3)})`;
        ctx.fillRect(0, 0, fx.w, fx.h);
        if (f <= 0) w.flash = undefined;
      }
      if (t >= 1) fx.wash = null;
    }

    fx.flashes = fx.flashes.filter((f) => {
      f.age += dt;
      const t = f.age / 0.35;
      if (t >= 1) return false;
      ctx.globalAlpha = (1 - t) * 0.5;
      ctx.fillStyle = f.color;
      ctx.beginPath();
      ctx.arc(f.x, f.y, 10 + t * 46, 0, TAU);
      ctx.fill();
      ctx.globalAlpha = 1;
      return true;
    });

    fx.parts = fx.parts.filter((p) => {
      p.age += dt;
      if (p.age >= p.life) return false;
      const drag = Math.exp(-p.drag * dt);
      p.vx *= drag;
      p.vy = p.vy * drag + p.gravity * dt;
      if (p.vy > p.terminal) p.vy = p.terminal;
      const swayX = p.sway ? Math.sin(p.age * 2.4 + p.swayPhase) * p.sway * dt * 2 : 0;
      p.x += p.vx * dt + swayX;
      p.y += p.vy * dt;
      p.rot += p.vr * dt;
      p.flip += p.vflip * dt;
      const fade = Math.min(1, (p.life - p.age) / 0.5, p.age / 0.08);
      const s = p.sprite;
      const flipScale = p.vflip ? Math.cos(p.flip) : 1;
      const flap = p.flap ? 0.65 + 0.35 * Math.abs(Math.sin(p.age * p.flap)) : 1;
      ctx.globalAlpha = Math.max(0, fade);
      ctx.save();
      ctx.translate(p.x, p.y);
      ctx.rotate(p.rot);
      ctx.scale(flap, flipScale || 0.05);
      ctx.drawImage(s, -s.width / 2, -s.height / 2);
      ctx.restore();
      return true;
    });
    ctx.globalAlpha = 1;

    if (fx.parts.length || fx.timers.length || fx.flashes.length || fx.moon || fx.wash) {
      requestAnimationFrame(frame);
    } else {
      fx.running = false;
      canvas.classList.remove("is-on");
    }
  };

  fx.start = () => {
    canvas.classList.add("is-on");
    if (!fx.running) {
      fx.running = true;
      last = performance.now();
      requestAnimationFrame(frame);
    }
  };
  fx.banner = banner;
  return fx;
}

let lastPlay = 0;
let queued = null;
let queueTimer = 0;

// When two holiday cards come into view together, the second one waits for
// the first to finish instead of cutting it off. `stillWanted` lets the card
// cancel if it has scrolled away by then.
export function playHolidayFx(activityId, energy = "bright", stillWanted) {
  const recipe = RECIPES[activityId];
  if (!recipe || typeof window === "undefined") return false;
  if (window.matchMedia?.("(prefers-reduced-motion: reduce)").matches) return false;
  const now = performance.now();
  const busyFor = 2600 - (now - lastPlay);
  if (stillWanted && busyFor > 0) {
    queued = { activityId, energy, stillWanted };
    window.clearTimeout(queueTimer);
    queueTimer = window.setTimeout(() => {
      const next = queued;
      queued = null;
      if (next && next.stillWanted()) playHolidayFx(next.activityId, next.energy, next.stillWanted);
    }, busyFor);
    return false;
  }
  lastPlay = now;
  return startFx(recipe, energy);
}

function startFx(recipe, energy) {
  if (!engine) engine = createEngine();
  engine.timers = [];
  engine.moon = null;
  engine.wash = null;
  engine.parts.forEach((p) => {
    p.life = Math.min(p.life, p.age + 0.45);
  });
  engine.energy = energy || "bright";
  engine.density = DENSITY[engine.energy] ?? 1;
  if (window.innerWidth < 640) engine.density *= 0.6;
  recipe.play(engine);
  engine.start();

  if (recipe.banner) {
    const b = engine.banner;
    b.textContent = recipe.banner;
    b.style.setProperty("--fx-tint", recipe.tint);
    b.classList.remove("is-on");
    void b.offsetWidth;
    b.classList.add("is-on");
  }
  return true;
}

if (import.meta.env?.DEV && typeof window !== "undefined") {
  window.__playHolidayFx = (id, energy) => {
    lastPlay = 0;
    return playHolidayFx(id, energy);
  };
}

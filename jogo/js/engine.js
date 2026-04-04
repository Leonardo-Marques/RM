// ============================================================
// SAPIENCIA E ENROLADO - GAME ENGINE
// Shared physics, player, controls, rendering
// ============================================================

// --- CANVAS ---
const canvas = document.getElementById('gameCanvas');
const ctx = canvas.getContext('2d');
let W, H;

function resizeCanvas() {
    W = canvas.width = window.innerWidth;
    H = canvas.height = window.innerHeight;
}
resizeCanvas();
window.addEventListener('resize', resizeCanvas);

// --- INPUT STATE ---
const keys = { left: false, right: false, up: false, jump: false };

// Keyboard
document.addEventListener('keydown', e => {
    if (e.key === 'ArrowLeft' || e.key === 'a') keys.left = true;
    if (e.key === 'ArrowRight' || e.key === 'd') keys.right = true;
    if (e.key === 'ArrowUp' || e.key === 'w') keys.up = true;
    if (e.key === ' ') keys.jump = true;
    if (['ArrowLeft','ArrowRight','ArrowUp',' ','a','d','w'].includes(e.key)) e.preventDefault();
});
document.addEventListener('keyup', e => {
    if (e.key === 'ArrowLeft' || e.key === 'a') keys.left = false;
    if (e.key === 'ArrowRight' || e.key === 'd') keys.right = false;
    if (e.key === 'ArrowUp' || e.key === 'w') keys.up = false;
    if (e.key === ' ') keys.jump = false;
});

// Mobile D-Pad
function setupDpad() {
    const btnLeft = document.getElementById('btnLeft');
    const btnRight = document.getElementById('btnRight');
    const btnUp = document.getElementById('btnUp');
    const btnJump = document.getElementById('btnJump');

    function bind(el, key) {
        if (!el) return;
        const start = () => { keys[key] = true; el.classList.add('pressed'); };
        const end = () => { keys[key] = false; el.classList.remove('pressed'); };
        el.addEventListener('touchstart', e => { e.preventDefault(); start(); }, { passive: false });
        el.addEventListener('touchend', e => { e.preventDefault(); end(); });
        el.addEventListener('touchcancel', end);
        el.addEventListener('mousedown', start);
        el.addEventListener('mouseup', end);
        el.addEventListener('mouseleave', end);
    }

    bind(btnLeft, 'left');
    bind(btnRight, 'right');
    if (btnUp) bind(btnUp, 'up');
    bind(btnJump, 'jump');

    // Always show controls (works on both mobile and desktop)
    const controls = document.querySelector('.controls');
    if (controls) controls.classList.add('visible');
}

// --- GRAVITY & PHYSICS ---
const GRAVITY = 0.5;
const JUMP_FORCE = -11;
const MOVE_SPEED = 4;
const FRICTION = 0.85;

// --- PLAYER ---
const player = {
    x: 100, y: 0,
    vx: 0, vy: 0,
    w: 20, h: 40,
    dir: 1,
    onGround: false,
    frame: 0, frameTimer: 0,
    jumpPressed: false
};

// --- PLATFORMS ---
let platforms = [];
let groundY = 0;

function setPlatforms(list, gy) {
    platforms = list;
    groundY = gy;
    player.y = groundY - player.h;
}

// --- CAMERA ---
let camX = 0, camY = 0;
let worldWidth = 800;
let worldHeight = 600;

function updateCamera() {
    const targetX = player.x + player.w / 2 - W / 2;
    const targetY = player.y + player.h / 2 - H / 2;
    camX += (targetX - camX) * 0.1;
    camY += (targetY - camY) * 0.1;
    camX = Math.max(0, Math.min(worldWidth - W, camX));
    camY = Math.max(0, Math.min(worldHeight - H, camY));
}

// --- PHYSICS UPDATE ---
function updatePlayer() {
    // Horizontal movement
    if (keys.left) { player.vx -= 0.8; player.dir = -1; }
    if (keys.right) { player.vx += 0.8; player.dir = 1; }
    player.vx *= FRICTION;
    player.vx = Math.max(-MOVE_SPEED, Math.min(MOVE_SPEED, player.vx));
    if (Math.abs(player.vx) < 0.1) player.vx = 0;

    // Jump - press and release to jump again
    if (keys.jump) {
        if (player.onGround && !player.jumpPressed) {
            player.vy = JUMP_FORCE;
            player.onGround = false;
            player.jumpPressed = true;
        }
    } else {
        player.jumpPressed = false;
    }

    // Gravity
    player.vy += GRAVITY;
    player.vy = Math.min(12, player.vy);

    // Move Y first (gravity / jump)
    player.y += player.vy;
    player.onGround = false;

    // Floor
    if (player.y + player.h >= groundY) {
        player.y = groundY - player.h;
        player.vy = 0;
        player.onGround = true;
    }

    // Platform collision Y
    for (const p of platforms) {
        if (p.h >= 40) continue; // skip ground-type platforms for Y collision (handled by floor)
        if (rectCollide(player, p)) {
            if (player.vy >= 0) {
                // Landing on top
                player.y = p.y - player.h;
                player.vy = 0;
                player.onGround = true;
            } else {
                // Hitting from below
                player.y = p.y + p.h;
                player.vy = 0;
            }
        }
    }

    // Move X
    player.x += player.vx;
    for (const p of platforms) {
        if (p.h >= 40) continue; // skip ground
        if (rectCollide(player, p)) {
            if (player.vx > 0) player.x = p.x - player.w;
            else if (player.vx < 0) player.x = p.x + p.w;
            player.vx = 0;
        }
    }

    // World bounds
    player.x = Math.max(0, Math.min(worldWidth - player.w, player.x));

    // Animation
    if (Math.abs(player.vx) > 0.5) {
        player.frameTimer++;
        if (player.frameTimer > 6) { player.frame = (player.frame + 1) % 4; player.frameTimer = 0; }
    } else {
        player.frame = 0;
        player.frameTimer = 0;
    }
}

function rectCollide(a, b) {
    return a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y;
}

// --- DRAW PLAYER ---
function drawPlayer(av) {
    const px = player.x - camX;
    const py = player.y - camY;
    const d = player.dir;
    const walking = Math.abs(player.vx) > 0.5;
    const jumping = !player.onGround;
    const legSwing = walking ? Math.sin(player.frame * Math.PI / 2) * 7 : 0;
    const armSwing = walking ? Math.sin(player.frame * Math.PI / 2) * 6 : 0;

    ctx.save();
    ctx.translate(px + player.w / 2, py + player.h);

    // Shadow
    if (player.onGround) {
        ctx.fillStyle = 'rgba(0,0,0,0.15)';
        ctx.beginPath();
        ctx.ellipse(0, 0, av.wheelchair ? 14 : 10, 3, 0, 0, Math.PI * 2);
        ctx.fill();
    }

    if (av.wheelchair) {
        // --- WHEELCHAIR --- flips with direction
        const wheelSpin = walking ? player.frame * 0.8 : 0;

        ctx.scale(d, 1); // flip entire wheelchair + body with direction

        // Wheels
        ctx.strokeStyle = '#555';
        ctx.lineWidth = 2;
        // Big rear wheel
        ctx.beginPath(); ctx.arc(-6, -6, 9, 0, Math.PI * 2); ctx.stroke();
        // Spokes
        for (let s = 0; s < 4; s++) {
            const a = wheelSpin + s * Math.PI / 2;
            ctx.beginPath();
            ctx.moveTo(-6, -6);
            ctx.lineTo(-6 + Math.cos(a) * 8, -6 + Math.sin(a) * 8);
            ctx.stroke();
        }
        // Small front wheel
        ctx.beginPath(); ctx.arc(12, -3, 4, 0, Math.PI * 2); ctx.stroke();
        // Wheel frame
        ctx.strokeStyle = '#666';
        ctx.lineWidth = 1.5;
        ctx.beginPath(); ctx.moveTo(-6, -15); ctx.lineTo(12, -3); ctx.stroke();

        // Seat
        ctx.fillStyle = '#333';
        ctx.fillRect(-10, -18, 22, 4);
        // Back rest
        ctx.fillRect(-10, -34, 3, 18);
        // Armrest
        ctx.fillRect(-10, -22, 20, 2);

        // Legs (seated, bent forward)
        ctx.strokeStyle = av.pants || '#444';
        ctx.lineWidth = 3.5;
        ctx.lineCap = 'round';
        // Thighs (horizontal on seat)
        ctx.beginPath(); ctx.moveTo(-2, -15); ctx.lineTo(8, -15); ctx.stroke();
        ctx.beginPath(); ctx.moveTo(1, -15); ctx.lineTo(11, -15); ctx.stroke();
        // Shins (down)
        ctx.beginPath(); ctx.moveTo(8, -15); ctx.lineTo(8, -6); ctx.stroke();
        ctx.beginPath(); ctx.moveTo(11, -15); ctx.lineTo(11, -6); ctx.stroke();
        // Shoes
        ctx.fillStyle = '#1a1a1a';
        ctx.fillRect(6, -7, 5, 3);
        ctx.fillRect(9, -7, 5, 3);

        // Footrest bar
        ctx.strokeStyle = '#666';
        ctx.lineWidth = 1.5;
        ctx.beginPath(); ctx.moveTo(12, -3); ctx.lineTo(12, -7); ctx.lineTo(6, -7); ctx.stroke();

        // Body (seated)
        ctx.fillStyle = av.shirt;
        ctx.strokeStyle = '#1a1a1a';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.roundRect(-6, -32, 16, 15, 3);
        ctx.fill(); ctx.stroke();

        // Arms
        ctx.strokeStyle = '#1a1a1a';
        ctx.lineWidth = 3;
        ctx.lineCap = 'round';
        ctx.beginPath(); ctx.moveTo(-4, -26); ctx.lineTo(-10, -18); ctx.stroke();
        ctx.beginPath(); ctx.moveTo(10, -26); ctx.lineTo(14, -18); ctx.stroke();
        // Hands
        ctx.fillStyle = av.skin;
        ctx.beginPath(); ctx.arc(-10, -18, 2.5, 0, Math.PI * 2); ctx.fill();
        ctx.beginPath(); ctx.arc(14, -18, 2.5, 0, Math.PI * 2); ctx.fill();

        // Head
        ctx.fillStyle = av.skin;
        ctx.strokeStyle = '#1a1a1a';
        ctx.lineWidth = 2;
        ctx.beginPath(); ctx.arc(2, -40, 9, 0, Math.PI * 2); ctx.fill(); ctx.stroke();

        // Hair (long)
        ctx.fillStyle = av.hair;
        ctx.beginPath(); ctx.arc(2, -44, 9, Math.PI, 0); ctx.fill();
        ctx.fillRect(-7, -44, 4, 14);
        ctx.fillRect(7, -44, 4, 14);

        // Eyes (always face forward in local space since we flipped)
        ctx.fillStyle = '#1a1a1a';
        ctx.beginPath();
        ctx.arc(0, -41, 1.5, 0, Math.PI * 2);
        ctx.arc(6, -41, 1.5, 0, Math.PI * 2);
        ctx.fill();

        // Smile
        ctx.strokeStyle = '#1a1a1a';
        ctx.lineWidth = 1.5;
        ctx.beginPath(); ctx.arc(3, -37, 2.5, 0, Math.PI); ctx.stroke();

    } else {
        // --- STANDING CHARACTER ---

        // Legs
        ctx.strokeStyle = av.pants || '#333';
        ctx.lineWidth = 4;
        ctx.lineCap = 'round';
        if (jumping) {
            ctx.beginPath(); ctx.moveTo(-4, -16); ctx.lineTo(-8, -6); ctx.stroke();
            ctx.beginPath(); ctx.moveTo(4, -16); ctx.lineTo(8, -6); ctx.stroke();
        } else {
            ctx.beginPath(); ctx.moveTo(-4, -16); ctx.lineTo(-4 + legSwing, -2); ctx.stroke();
            ctx.beginPath(); ctx.moveTo(4, -16); ctx.lineTo(4 - legSwing, -2); ctx.stroke();
        }
        // Shoes
        ctx.fillStyle = '#1a1a1a';
        if (jumping) {
            ctx.fillRect(-10, -8, 6, 3);
            ctx.fillRect(6, -8, 6, 3);
        } else {
            ctx.fillRect(-6 + legSwing, -4, 6, 3);
            ctx.fillRect(2 - legSwing, -4, 6, 3);
        }

        // Body
        ctx.fillStyle = av.shirt;
        ctx.strokeStyle = '#1a1a1a';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.roundRect(-9, -34, 18, 20, 3);
        ctx.fill(); ctx.stroke();

        // Arms (skin color hands)
        ctx.strokeStyle = '#1a1a1a';
        ctx.lineWidth = 3;
        ctx.lineCap = 'round';
        if (jumping) {
            ctx.beginPath(); ctx.moveTo(-9, -30); ctx.lineTo(-14, -38); ctx.stroke();
            ctx.beginPath(); ctx.moveTo(9, -30); ctx.lineTo(14, -38); ctx.stroke();
        } else {
            ctx.beginPath(); ctx.moveTo(-9, -30); ctx.lineTo(-13 - armSwing, -18); ctx.stroke();
            ctx.beginPath(); ctx.moveTo(9, -30); ctx.lineTo(13 + armSwing, -18); ctx.stroke();
        }
        // Hands
        ctx.fillStyle = av.skin;
        if (jumping) {
            ctx.beginPath(); ctx.arc(-14, -38, 3, 0, Math.PI * 2); ctx.fill();
            ctx.beginPath(); ctx.arc(14, -38, 3, 0, Math.PI * 2); ctx.fill();
        } else {
            ctx.beginPath(); ctx.arc(-13 - armSwing, -18, 3, 0, Math.PI * 2); ctx.fill();
            ctx.beginPath(); ctx.arc(13 + armSwing, -18, 3, 0, Math.PI * 2); ctx.fill();
        }

        // Head
        ctx.fillStyle = av.skin;
        ctx.strokeStyle = '#1a1a1a';
        ctx.lineWidth = 2;
        ctx.beginPath(); ctx.arc(0, -42, 10, 0, Math.PI * 2); ctx.fill(); ctx.stroke();

        // Hair by style
        ctx.fillStyle = av.hair;
        if (av.hairStyle === 'short') {
            ctx.beginPath(); ctx.arc(0, -46, 10, Math.PI, 0); ctx.fill();
        } else if (av.hairStyle === 'long') {
            ctx.beginPath(); ctx.arc(0, -46, 10, Math.PI, 0); ctx.fill();
            ctx.fillRect(-10, -46, 4, 16);
            ctx.fillRect(6, -46, 4, 16);
        } else if (av.hairStyle === 'ponytail') {
            ctx.beginPath(); ctx.arc(0, -46, 10, Math.PI, 0); ctx.fill();
            // Ponytail
            ctx.beginPath();
            ctx.moveTo(8, -48);
            ctx.quadraticCurveTo(18, -44, 16, -34);
            ctx.quadraticCurveTo(14, -30, 10, -36);
            ctx.fill();
            // Ribbon
            ctx.fillStyle = av.shirt;
            ctx.fillRect(8, -48, 4, 3);
        } else if (av.hairStyle === 'spiky') {
            ctx.beginPath();
            ctx.moveTo(-10, -42);
            ctx.lineTo(-6, -56); ctx.lineTo(-2, -44);
            ctx.lineTo(2, -58); ctx.lineTo(6, -44);
            ctx.lineTo(10, -54); ctx.lineTo(10, -42);
            ctx.fill();
        }

        // Eyes
        ctx.fillStyle = av.special === 'blue' ? '#1565C0' : '#1a1a1a';
        ctx.beginPath();
        ctx.arc(d * 2 - 3, -43, 1.5, 0, Math.PI * 2);
        ctx.arc(d * 2 + 3, -43, 1.5, 0, Math.PI * 2);
        ctx.fill();

        // Mouth
        ctx.strokeStyle = '#1a1a1a';
        ctx.lineWidth = 1.5;
        ctx.beginPath(); ctx.arc(d * 1.5, -39, 2, 0, Math.PI); ctx.stroke();
    }

    ctx.restore();
}

// --- DRAW PLATFORM (themed) ---
let currentTheme = 'default';

function drawPlatform(p) {
    const x = p.x - camX;
    const y = p.y - camY;
    if (x + p.w < -10 || x > W + 10 || y + p.h < -10 || y > H + 10) return;

    const isGround = p.h >= 40;
    const theme = currentTheme;

    if (isGround) {
        drawGroundPlatform(x, y, p.w, p.h, theme);
    } else {
        drawFloatingPlatform(x, y, p.w, p.h, theme, p.moving);
    }
}

function drawGroundPlatform(x, y, w, h, theme) {
    const styles = {
        shop:     { base: '#2E4057', top: '#4A6A8A', tile: '#3A5070' },
        vault:    { base: '#2A1845', top: '#5A3A80', tile: '#352055' },
        hospital: { base: '#1A3A2A', top: '#2E6040', tile: '#204830' },
        park:     { base: '#3A5020', top: '#5A7A30', tile: '#4A6028' },
        river:    { base: '#1A3545', top: '#2A5565', tile: '#203F50' },
        road:     { base: '#3A3A28', top: '#5A5A40', tile: '#454530' },
        default:  { base: '#4CAF50', top: '#66BB6A', tile: '#55B860' }
    };
    const s = styles[theme] || styles.default;

    ctx.fillStyle = s.base;
    ctx.fillRect(x, y, w, h);

    // Tile pattern
    ctx.fillStyle = s.tile;
    for (let tx = 0; tx < w; tx += 30) {
        for (let ty = 0; ty < h; ty += 15) {
            const offset = (ty / 15 % 2) * 15;
            ctx.fillRect(x + tx + offset, y + ty, 28, 13);
        }
    }

    // Top edge
    ctx.fillStyle = s.top;
    ctx.fillRect(x, y, w, 5);
}

function drawFloatingPlatform(x, y, w, h, theme, isMoving) {
    const styles = {
        shop: {
            body: '#D4A76A', top: '#E8C88A', accent: '#B8864A',
            detail(x, y, w, h) {
                // Wood plank lines
                ctx.strokeStyle = '#A07040';
                ctx.lineWidth = 0.5;
                for (let lx = x + 8; lx < x + w; lx += 12) {
                    ctx.beginPath(); ctx.moveTo(lx, y + 2); ctx.lineTo(lx, y + h); ctx.stroke();
                }
            }
        },
        vault: {
            body: '#9575CD', top: '#B39DDB', accent: '#7E57C2',
            detail(x, y, w, h) {
                // Gold trim
                ctx.fillStyle = '#FFD600';
                ctx.fillRect(x, y + h - 2, w, 2);
                ctx.fillRect(x + w/2 - 4, y + 3, 8, h - 5);
            }
        },
        hospital: {
            body: '#E0E0E0', top: '#F5F5F5', accent: '#BDBDBD',
            detail(x, y, w, h) {
                // Red cross stripe
                ctx.fillStyle = '#EF5350';
                ctx.fillRect(x + w/2 - 2, y + 2, 4, h - 4);
                ctx.fillRect(x + 4, y + h/2 - 1, w - 8, 3);
            }
        },
        park: {
            body: '#8D6E63', top: '#A1887F', accent: '#6D4C41',
            detail(x, y, w, h) {
                // Wood grain + grass on top
                ctx.strokeStyle = '#5D4037';
                ctx.lineWidth = 0.5;
                for (let lx = x + 10; lx < x + w; lx += 14) {
                    ctx.beginPath(); ctx.moveTo(lx, y + 3); ctx.lineTo(lx, y + h); ctx.stroke();
                }
                // Grass tufts on top
                ctx.strokeStyle = '#66BB6A';
                ctx.lineWidth = 1.5;
                for (let gx = x + 5; gx < x + w; gx += 12) {
                    ctx.beginPath(); ctx.moveTo(gx, y); ctx.lineTo(gx - 2, y - 5); ctx.stroke();
                    ctx.beginPath(); ctx.moveTo(gx + 3, y); ctx.lineTo(gx + 5, y - 4); ctx.stroke();
                }
            }
        },
        river: {
            body: '#4DB6AC', top: '#80CBC4', accent: '#26A69A',
            detail(x, y, w, h) {
                // Water ripple lines
                ctx.strokeStyle = 'rgba(255,255,255,0.3)';
                ctx.lineWidth = 1;
                for (let i = 0; i < 3; i++) {
                    const wy = y + 4 + i * 4;
                    ctx.beginPath();
                    for (let wx = x + 2; wx < x + w - 2; wx += 2) {
                        ctx.lineTo(wx, wy + Math.sin((wx + Date.now()/400) * 0.15) * 1.5);
                    }
                    ctx.stroke();
                }
            }
        },
        road: {
            body: '#616161', top: '#9E9E9E', accent: '#424242',
            detail(x, y, w, h) {
                // Asphalt with dashed center line
                ctx.strokeStyle = '#FFD600';
                ctx.lineWidth = 2;
                ctx.setLineDash([6, 4]);
                ctx.beginPath();
                ctx.moveTo(x + 4, y + h/2);
                ctx.lineTo(x + w - 4, y + h/2);
                ctx.stroke();
                ctx.setLineDash([]);
                // Edge lines
                ctx.strokeStyle = '#fff';
                ctx.lineWidth = 1;
                ctx.beginPath(); ctx.moveTo(x, y + 2); ctx.lineTo(x + w, y + 2); ctx.stroke();
                ctx.beginPath(); ctx.moveTo(x, y + h - 1); ctx.lineTo(x + w, y + h - 1); ctx.stroke();
            }
        },
        default: {
            body: '#8B7355', top: '#A0926B', accent: '#6D5A3A',
            detail() {}
        }
    };

    const s = styles[theme] || styles.default;

    // Shadow
    ctx.fillStyle = 'rgba(0,0,0,0.25)';
    ctx.beginPath();
    ctx.roundRect(x + 3, y + 3, w, h, 4);
    ctx.fill();

    // Body
    ctx.fillStyle = s.body;
    ctx.beginPath();
    ctx.roundRect(x, y, w, h, 4);
    ctx.fill();

    // Top highlight
    ctx.fillStyle = s.top;
    ctx.beginPath();
    ctx.roundRect(x, y, w, 5, [4, 4, 0, 0]);
    ctx.fill();

    // Bottom edge
    ctx.fillStyle = s.accent;
    ctx.beginPath();
    ctx.roundRect(x, y + h - 3, w, 3, [0, 0, 4, 4]);
    ctx.fill();

    // Theme detail
    s.detail(x, y, w, h);

    // Moving indicator: subtle arrows
    if (isMoving) {
        ctx.fillStyle = 'rgba(255,255,255,0.4)';
        const t = Date.now() / 600;
        const off = Math.sin(t) * 3;
        // Left arrow
        ctx.beginPath();
        ctx.moveTo(x + 4 - off, y + h/2);
        ctx.lineTo(x + 8 - off, y + h/2 - 3);
        ctx.lineTo(x + 8 - off, y + h/2 + 3);
        ctx.fill();
        // Right arrow
        ctx.beginPath();
        ctx.moveTo(x + w - 4 + off, y + h/2);
        ctx.lineTo(x + w - 8 + off, y + h/2 - 3);
        ctx.lineTo(x + w - 8 + off, y + h/2 + 3);
        ctx.fill();
    }

    // Outline
    ctx.strokeStyle = 'rgba(255,255,255,0.5)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.roundRect(x, y, w, h, 4);
    ctx.stroke();
}

// --- MOVING PLATFORMS ---
function updateMovingPlatforms() {
    for (const p of platforms) {
        if (!p.moving) continue;
        p._t = (p._t || 0) + 0.015;
        const offset = Math.sin(p._t) * p.moveRange;
        p.x = p.originX + offset;
    }
}

// --- NPC (drawn as a person) ---
function drawNPC(npc) {
    const cx = npc.x + 10 - camX;
    const cy = npc.y - camY;
    const shirt = npc.shirtColor || '#E91E63';
    const hat = npc.hatColor || null;
    const skin = '#F5CBA7';

    // Glow circle
    const glow = Math.sin(Date.now() / 400) * 0.15 + 0.3;
    ctx.fillStyle = `rgba(255, 200, 50, ${glow})`;
    ctx.beginPath();
    ctx.arc(cx, cy + 18, 28, 0, Math.PI * 2);
    ctx.fill();

    // Shadow
    ctx.fillStyle = 'rgba(0,0,0,0.15)';
    ctx.beginPath();
    ctx.ellipse(cx, cy + 38, 10, 3, 0, 0, Math.PI * 2);
    ctx.fill();

    // Legs
    ctx.strokeStyle = '#1a1a1a';
    ctx.lineWidth = 3;
    ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(cx - 4, cy + 22); ctx.lineTo(cx - 4, cy + 36); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(cx + 4, cy + 22); ctx.lineTo(cx + 4, cy + 36); ctx.stroke();

    // Body
    ctx.fillStyle = shirt;
    ctx.strokeStyle = '#1a1a1a';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.roundRect(cx - 9, cy + 4, 18, 20, 3);
    ctx.fill();
    ctx.stroke();

    // Arms
    ctx.strokeStyle = '#1a1a1a';
    ctx.lineWidth = 3;
    ctx.beginPath(); ctx.moveTo(cx - 9, cy + 8); ctx.lineTo(cx - 14, cy + 20); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(cx + 9, cy + 8); ctx.lineTo(cx + 14, cy + 20); ctx.stroke();

    // Head
    ctx.fillStyle = skin;
    ctx.strokeStyle = '#1a1a1a';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(cx, cy - 4, 10, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Hair
    ctx.fillStyle = '#3E2723';
    ctx.beginPath();
    ctx.arc(cx, cy - 8, 10, Math.PI, 0);
    ctx.fill();

    // Hat (if any)
    if (hat) {
        ctx.fillStyle = hat;
        ctx.fillRect(cx - 12, cy - 16, 24, 5);
        ctx.fillRect(cx - 8, cy - 22, 16, 7);
    }

    // Eyes
    ctx.fillStyle = '#1a1a1a';
    ctx.beginPath();
    ctx.arc(cx - 3, cy - 5, 1.5, 0, Math.PI * 2);
    ctx.arc(cx + 3, cy - 5, 1.5, 0, Math.PI * 2);
    ctx.fill();

    // Smile
    ctx.strokeStyle = '#1a1a1a';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.arc(cx, cy - 1, 2.5, 0, Math.PI);
    ctx.stroke();

    // Accessory icon
    if (npc.accessory) {
        ctx.font = '14px sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText(npc.accessory, cx + 16, cy + 2);
    }

    // Exclamation
    const bounce = Math.sin(Date.now() / 300) * 4;
    ctx.font = 'bold 16px Helvetica';
    ctx.fillStyle = '#FF9800';
    ctx.textAlign = 'center';
    ctx.fillText('!', cx, cy - 22 + bounce);
}

function isNearNPC(npc) {
    const dx = (player.x + player.w / 2) - (npc.x + 10);
    const dy = (player.y + player.h / 2) - (npc.y + 18);
    return Math.sqrt(dx * dx + dy * dy) < 50;
}

// --- PROGRESS (localStorage) ---
function getProgress() {
    try {
        const data = JSON.parse(localStorage.getItem('sapiencia_progress'));
        if (!data) return { answers: {}, avatar: 0 };
        // Migrate old array format to object
        if (Array.isArray(data.answers)) {
            const obj = {};
            data.answers.forEach((v, i) => { obj[i] = v; });
            data.answers = obj;
        }
        return data;
    } catch { return { answers: {}, avatar: 0 }; }
}

function saveProgress(data) {
    localStorage.setItem('sapiencia_progress', JSON.stringify(data));
}

function resetProgress() {
    localStorage.removeItem('sapiencia_progress');
    // Also clear cache
    if ('caches' in window) {
        caches.keys().then(names => { names.forEach(n => caches.delete(n)); });
    }
}

// --- DIALOG ---
const overlay = document.getElementById('overlay');
const dialogBox = document.getElementById('dialogBox');

function showDialog(html) {
    dialogBox.innerHTML = html;
    overlay.classList.add('active');
}

function hideDialog() {
    overlay.classList.remove('active');
}

// --- AVATARS ---
const AVATARS = [
    { name: 'Carlos', skin: '#8D6E63', shirt: '#FF9800', hair: '#212121', hairStyle: 'short', pants: '#333' },
    { name: 'Ana', skin: '#8D6E63', shirt: '#E91E63', hair: '#1B1B1B', hairStyle: 'long', pants: '#444', wheelchair: true },
    { name: 'Julia', skin: '#F5CBA7', shirt: '#9C27B0', hair: '#6D4C41', hairStyle: 'ponytail', pants: '#555' },
    { name: 'Tiago', skin: '#F5CBA7', shirt: '#4CAF50', hair: '#8D6E63', hairStyle: 'spiky', pants: '#3E2723' },
    { name: 'Blu', skin: '#90CAF9', shirt: '#1565C0', hair: '#0D47A1', hairStyle: 'short', pants: '#1A237E', special: 'blue' }
];

// --- EXPORT ---
window.Engine = {
    canvas, ctx, keys, player, AVATARS,
    resizeCanvas, setupDpad, updatePlayer, updateCamera, updateMovingPlatforms, drawPlayer, drawPlatform, drawNPC, isNearNPC,
    getProgress, saveProgress, resetProgress, showDialog, hideDialog,
    setPlatforms,
    get platforms() { return platforms; },
    get currentTheme() { return currentTheme; },
    set currentTheme(v) { currentTheme = v; },
    get W() { return W; }, get H() { return H; },
    get camX() { return camX; }, set camX(v) { camX = v; },
    get camY() { return camY; }, set camY(v) { camY = v; },
    get worldWidth() { return worldWidth; }, set worldWidth(v) { worldWidth = v; },
    get worldHeight() { return worldHeight; }, set worldHeight(v) { worldHeight = v; },
    get groundY() { return groundY; }, set groundY(v) { groundY = v; }
};

import { Hologram } from './hologram.js';
import { initTerminal } from './terminal.js';
import { initLive } from './live.js';
import { initBoard } from './board.js';
import { composeUrls } from './mail.js';

const THEMES = {
    ice: ['#6fd6ff', '#ffb547'],
    gold: ['#ffc861', '#ff6a3d'],
    emerald: ['#5dffc2', '#e4ff6a'],
    crimson: ['#ff6b81', '#ffd27a'],
};
const EMAIL = 'abhashlimbu@gmail.com';

const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;
const portrait = matchMedia('(max-aspect-ratio: 19/20)');
const clamp = (value, min = 0, max = 1) => Math.min(max, Math.max(min, value));

const sections = [...document.querySelectorAll('.stage')];
const links = [...document.querySelectorAll('.topbar nav a')];
const skills = [...document.querySelectorAll('.skill')];
const reticle = document.getElementById('reticle');
const caption = document.getElementById('caption');
const progress = document.getElementById('progress');

skills.forEach((skill) => skill.style.setProperty('--level', skill.dataset.level));

const hologram = new Hologram(document.getElementById('holo'), {
    levels: skills.map((skill) => Number(skill.dataset.level)),
    reducedMotion,
});
if (!hologram.ok) document.body.classList.add('no-webgl');

/* ---------- Scroll choreography ---------- */

let forcedShape = null; // set by the terminal, released on scroll or close

function endProjection() {
    forcedShape = null;
    document.body.classList.remove('projecting');
}

// Where the hologram sits for each shape: [x, y] in clip space, and its size
function placement(stage) {
    const aspect = innerWidth / innerHeight;
    if (portrait.matches) return { x: 0, y: 0.5, scale: Math.min(0.6 * aspect, 0.255) };
    const x = [0.47, -0.48, 0.46, 0.56, -0.48];
    const from = Math.min(3, Math.floor(stage));
    const t = stage - from;
    return {
        x: x[from] + (x[from + 1] - x[from]) * t,
        y: 0.01,
        scale: Math.min(0.6, 0.39 * aspect),
    };
}

function onScroll() {
    const view = innerHeight;
    const tops = sections.map((section) => section.getBoundingClientRect().top);

    // Each boundary morphs the hologram while it crosses the screen
    const stage = tops.slice(1).reduce((sum, top) => sum + clamp((view * 0.85 - top) / (view * 0.7)), 0);
    const current = Math.max(0, tops.findLastIndex((top) => top <= view * 0.5));

    // Fade the hologram back once text scrolls over where it lives
    let dim = 1;
    const past = -tops[current];
    if (portrait.matches) dim = 1 - 0.7 * clamp((past - view * 0.08) / (view * 0.3));
    else if (sections[current].id === 'projects') dim = 1 - 0.74 * clamp((past - view * 0.2) / (view * 0.5));

    if (forcedShape === null) {
        const place = placement(stage);
        hologram.set({ stage, dim, ...place });
    }

    links.forEach((link) => {
        if (link.hash === `#${sections[current].id}`) link.setAttribute('aria-current', 'true');
        else link.removeAttribute('aria-current');
    });
    caption.textContent = sections[current].dataset.caption;
    if (current === 0 && matchMedia('(pointer: coarse)').matches) caption.textContent = 'Tap anywhere to send a pulse.';

    const scrollable = document.documentElement.scrollHeight - view;
    progress.style.transform = `scaleX(${scrollable > 0 ? scrollY / scrollable : 0})`;

    if (!hologram.ok) frameOverlay({ ...placement(current), dim });
}

// Keeps the ring and caption locked to the hologram as it moves
function frameOverlay({ x, y, scale, dim }) {
    const cx = (x * 0.5 + 0.5) * innerWidth;
    const cy = (0.5 - y * 0.5) * innerHeight;
    const size = scale * innerHeight * 1.34;
    reticle.style.width = reticle.style.height = `${size}px`;
    reticle.style.transform = `translate(${cx - size / 2}px, ${cy - size / 2}px)`;
    reticle.style.opacity = dim;
    const captionY = innerHeight - 32;
    caption.style.transform = `translate(${cx - caption.offsetWidth / 2}px, ${captionY}px)`;
    caption.style.opacity = dim < 0.6 ? 0 : 1;
}
hologram.onFrame = frameOverlay;

addEventListener('scroll', () => {
    endProjection();
    onScroll();
}, { passive: true });
addEventListener('resize', () => {
    hologram.ok && hologram.resize();
    onScroll();
});

/* ---------- Pointer: repel, drag to spin, click to pulse ---------- */

const toClip = (e) => [(e.clientX / innerWidth) * 2 - 1, 1 - (e.clientY / innerHeight) * 2];
const isEmptySpace = (target) =>
    !target.closest('a, button, input, textarea, label, h1, h2, h3, p, li, ul, ol, canvas, .glass, .topbar, footer');
let press = null;

addEventListener('pointermove', (e) => {
    if (e.pointerType === 'touch') return;
    hologram.pointer(...toClip(e));
    if (press?.dragging) {
        hologram.drag(e.clientX - press.x, e.clientY - press.y);
        press.x = e.clientX;
        press.y = e.clientY;
    }
});
addEventListener('pointerdown', (e) => {
    if (e.button !== 0 || !isEmptySpace(e.target)) return;
    const dragging = e.pointerType === 'mouse';
    press = { x: e.clientX, y: e.clientY, startX: e.clientX, startY: e.clientY, dragging };
    if (dragging) {
        e.preventDefault(); // no text selection while spinning
        hologram.grab(true);
        document.body.style.cursor = 'grabbing';
    }
});
const release = (e) => {
    if (!press) return;
    if (e.type === 'pointerup' && Math.hypot(e.clientX - press.startX, e.clientY - press.startY) < 6) {
        hologram.pulse(...toClip(e));
    }
    press = null;
    hologram.grab(false);
    document.body.style.cursor = '';
};
addEventListener('pointerup', release);
addEventListener('pointercancel', release);
document.documentElement.addEventListener('pointerleave', () => hologram.pointer(9, 9));

/* ---------- Skills and journey light up their part of the hologram ---------- */

function linkToHologram(buttons, key) {
    let pinned = -1;
    const mark = () => buttons.forEach((button, i) => {
        button.classList.toggle('on', i === pinned);
        if (button.hasAttribute('aria-pressed')) button.setAttribute('aria-pressed', String(i === pinned));
    });
    buttons.forEach((button, i) => {
        const show = () => hologram.set({ [key]: i });
        const restore = () => hologram.set({ [key]: pinned });
        button.addEventListener('pointerenter', show);
        button.addEventListener('pointerleave', restore);
        button.addEventListener('focus', show);
        button.addEventListener('blur', restore);
        button.addEventListener('click', () => {
            pinned = pinned === i ? -1 : i;
            mark();
            restore();
        });
    });
}
linkToHologram(skills, 'ring');
linkToHologram([...document.querySelectorAll('.journey button')], 'node');

/* ---------- Project card tilts toward the pointer ---------- */

const feature = document.getElementById('feature');
if (!reducedMotion) {
    feature.addEventListener('pointermove', (e) => {
        if (e.pointerType === 'touch') return;
        const box = feature.getBoundingClientRect();
        const x = (e.clientX - box.left) / box.width;
        const y = (e.clientY - box.top) / box.height;
        feature.style.setProperty('--ry', `${(x - 0.5) * 7}deg`);
        feature.style.setProperty('--rx', `${(0.5 - y) * 7}deg`);
        feature.style.setProperty('--gx', `${x * 180}%`);
        feature.style.setProperty('--gy', `${y * 100}%`);
    });
    feature.addEventListener('pointerleave', () => {
        feature.style.removeProperty('--rx');
        feature.style.removeProperty('--ry');
    });
}

/* ---------- Contact ---------- */

async function copyEmail() {
    try {
        await navigator.clipboard.writeText(EMAIL);
        return true;
    } catch {
        return false;
    }
}

const copyButton = document.getElementById('copyEmail');
copyButton.addEventListener('click', async () => {
    copyButton.textContent = await copyEmail() ? 'Copied' : 'Copy failed';
    setTimeout(() => { copyButton.textContent = 'Copy'; }, 1800);
});

const contactForm = document.getElementById('contactForm');
// Phones nearly always have an email app, so it becomes the main button there
if (matchMedia('(pointer: coarse)').matches) {
    const app = contactForm.querySelector('[value="app"]');
    const gmail = contactForm.querySelector('[value="gmail"]');
    gmail.before(app);
    app.className = 'btn btn-solid';
    gmail.className = 'btn btn-line';
}

contactForm.addEventListener('submit', (e) => {
    e.preventDefault();
    // No backend, so the visitor sends it from their own email
    const data = new FormData(contactForm);
    const urls = composeUrls(EMAIL, `Portfolio message from ${data.get('name')}`,
        `${data.get('message')}\n\nReply to: ${data.get('email')}`);
    const way = e.submitter?.value || 'gmail';
    const note = document.getElementById('formNote');
    if (way === 'app') {
        location.href = urls.app;
        note.textContent = `If nothing opened, there is no email app set up here. Use Gmail or Outlook, or write to ${EMAIL}.`;
    } else {
        window.open(urls[way], '_blank', 'noopener');
        note.textContent = 'Your message is ready in a new tab. Press send there.';
    }
});

/* ---------- Swipe left or right to change section ---------- */

const goTo = (id) => document.getElementById(id).scrollIntoView();
let touch = null;
addEventListener('touchstart', (e) => {
    const blocked = e.target.closest('input, textarea, .terminal, .skyline');
    touch = !blocked && e.touches.length === 1 ? { x: e.touches[0].clientX, y: e.touches[0].clientY } : null;
}, { passive: true });
addEventListener('touchend', (e) => {
    if (!touch) return;
    const dx = e.changedTouches[0].clientX - touch.x;
    const dy = e.changedTouches[0].clientY - touch.y;
    touch = null;
    if (Math.abs(dx) < 80 || Math.abs(dx) < Math.abs(dy) * 2) return;
    const current = Math.max(0, sections.findLastIndex((s) => s.getBoundingClientRect().top <= innerHeight * 0.5));
    const next = sections[current + (dx < 0 ? 1 : -1)];
    if (next) goTo(next.id);
}, { passive: true });

/* ---------- Colour themes and terminal ---------- */

function setTheme(name) {
    const [holo, solar] = THEMES[name];
    document.documentElement.style.setProperty('--holo', holo);
    document.documentElement.style.setProperty('--solar', solar);
    hologram.theme(holo, solar);
    dispatchEvent(new Event('limbu:theme'));
    try { localStorage.setItem('limbu:theme', name); } catch { /* storage blocked */ }
}

try {
    const saved = localStorage.getItem('limbu:theme');
    if (saved && Object.hasOwn(THEMES, saved)) setTheme(saved);
} catch { /* storage blocked */ }

initTerminal({
    goTo,
    themes: THEMES,
    setTheme,
    copyEmail,
    pulse: () => hologram.pulse(hologram.ok ? hologram.now.x : 0, hologram.ok ? hologram.now.y : 0),
    showShape: (stage) => {
        forcedShape = stage;
        const place = placement(stage);
        // The terminal covers the right side, so project on the left
        if (!portrait.matches) place.x = -0.4;
        hologram.set({ stage, dim: 1, ...place });
        document.body.classList.add('projecting');
        caption.textContent = sections[stage].dataset.caption;
    },
    onClose: () => {
        if (forcedShape === null) return;
        endProjection();
        onScroll();
    },
});

/* ---------- Opening: the name decodes while the particles assemble ---------- */

function decode(node, delay) {
    const text = node.textContent;
    const glyphs = 'ABCDEFGHJKLMNPRSTUVXYZ0123456789';
    const start = performance.now() + delay;
    const tick = (now) => {
        const done = clamp((now - start) / 1100) * (text.length + 1);
        node.textContent = [...text]
            .map((char, i) => (i < done - 1 ? char : glyphs[Math.floor(Math.random() * glyphs.length)]))
            .join('');
        if (done < text.length + 1) requestAnimationFrame(tick);
        else node.textContent = text;
    };
    requestAnimationFrame(tick);
}
if (!reducedMotion) document.querySelectorAll('[data-decode]').forEach((node, i) => decode(node, i * 250));

document.getElementById('year').textContent = new Date().getFullYear();
onScroll();
initLive();
initBoard(document.getElementById('board'), document.getElementById('boardMove'), { reducedMotion });

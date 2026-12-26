import { Hologram } from './hologram.js';
import { initTerminal } from './terminal.js';
import { initLive } from './live.js';
import { initBoard } from './board.js';
import { createPuzzle } from './puzzle.js';
import { composeUrls } from './mail.js';
import { greetingFrom } from './greeting.js';
import { visitorNow, nepalClock } from './places.js';
import { initSync } from './sync.js';
import { initVersus } from './versus.js';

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
const terminal = document.getElementById('terminal');

// A skill's ring is lit by how many projects use it, next to the most used one
const behind = skills.map((skill) => skill.dataset.projects.split(' '));
const most = Math.max(...behind.map((list) => list.length));
skills.forEach((skill, i) => {
    skill.dataset.level = Math.round((behind[i].length / most) * 100);
    skill.style.setProperty('--level', skill.dataset.level);
});

const visitor = visitorNow();
document.getElementById('contact').dataset.caption = visitor.home
    ? "Signals from Nepal. You're in the same time zone."
    : `The bright signal is headed for ${visitor.city}, going by your time zone.`;

const hologram = new Hologram(document.getElementById('holo'), {
    levels: skills.map((skill) => Number(skill.dataset.level)),
    reducedMotion,
    visitor,
});
if (!hologram.ok) document.body.classList.add('no-webgl');

/* ---------- Scroll choreography ---------- */

let projection = null; // what the terminal is showing in place of the page

const puzzle = createPuzzle(document.getElementById('puzzle'), {
    onSolved: () => {
        say('Checkmate');
        hologram.pulse(hologram.ok ? hologram.target.x : 0, hologram.ok ? hologram.target.y : 0);
    },
});

function endProjection() {
    projection = null;
    document.body.classList.remove('projecting', 'shaping', 'spelling', 'puzzling');
    hologram.hush();
    puzzle.stop();
}

// The part of the screen the terminal leaves free: beside it, or above it
function freeArea() {
    const top = document.querySelector('.topbar').offsetHeight;
    if (terminal.hidden) return { left: 0, right: innerWidth, top, bottom: innerHeight };
    const panel = terminal.getBoundingClientRect();
    const beside = { left: 0, right: panel.left, top, bottom: innerHeight };
    const above = { left: 0, right: innerWidth, top, bottom: panel.top };
    const size = (a) => Math.max(0, a.right - a.left) * Math.max(0, a.bottom - a.top);
    return size(beside) > size(above) ? beside : above;
}

// Centre something of the given half size (in hologram units) in that area
function fit({ left, top, right, bottom }, halfWidth, halfHeight, most) {
    return {
        x: ((left + right) / innerWidth) - 1,
        y: 1 - ((top + bottom) / innerHeight),
        scale: Math.min(most, ((right - left) * 0.9) / (halfWidth * innerHeight), ((bottom - top) * 0.84) / (halfHeight * innerHeight)),
    };
}

function project(kind, note, arrange) {
    endProjection();
    terminal.classList.remove('left');
    projection = { from: scrollY, arrange };
    document.body.classList.add('projecting', kind);
    caption.textContent = note;
    arrange(freeArea());
}

function showShape(stage) {
    project('shaping', sections[stage].dataset.caption, (area) => {
        hologram.set({ stage, dim: 1, ...fit(area, 1.3, 1.3, 0.6) });
    });
}

function say(text) {
    if (!hologram.ok) return false;
    let halfHeight;
    project('spelling', '', (area) => {
        // Sampled on the first arrange only: later ones are for a resized window
        halfHeight ??= hologram.say(text)?.halfHeight;
        hologram.set({ dim: 1, ...fit(area, 1, halfHeight ?? 0.5, 1.1) });
    });
    return true;
}

function startPuzzle(report) {
    project('puzzling', '', (area) => {
        hologram.set({ stage: 3, dim: 0.14, ...fit(area, 1.3, 1.3, 0.6) });
        puzzle.place(area);
    });
    puzzle.start(report);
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

    if (!projection) hologram.set({ stage, dim, ...placement(stage) });

    links.forEach((link) => {
        if (link.hash === `#${sections[current].id}`) link.setAttribute('aria-current', 'true');
        else link.removeAttribute('aria-current');
    });
    if (!projection) {
        caption.textContent = sections[current].dataset.caption;
        if (current === 0 && matchMedia('(pointer: coarse)').matches) caption.textContent = 'Tap anywhere to send a pulse.';
    }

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
    // A projection survives a nudge, such as a finger resting on the screen
    if (projection && Math.abs(scrollY - projection.from) > 40) endProjection();
    onScroll();
}, { passive: true });
addEventListener('resize', () => {
    hologram.ok && hologram.resize();
    onScroll();
    projection?.arrange(freeArea());
});

/* ---------- Pointer: repel, drag to spin, click to pulse ---------- */

const toClip = (e) => [(e.clientX / innerWidth) * 2 - 1, 1 - (e.clientY / innerHeight) * 2];
const isEmptySpace = (target) =>
    !target.closest('a, button, input, textarea, label, h1, h2, h3, p, li, ul, ol, canvas, .glass, .puzzle, .topbar, footer');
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

function linkToHologram(buttons, key, onPin) {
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
            onPin?.(pinned);
        });
    });
}
linkToHologram(skills, 'ring', (i) => {
    const proof = document.getElementById('proof');
    proof.textContent = '';
    for (const repo of behind[i] ?? []) {
        const link = document.createElement('a');
        link.textContent = repo;
        link.href = `https://github.com/Abhash157/${repo}`;
        link.target = '_blank';
        link.rel = 'noopener';
        proof.append(link);
    }
});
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

function showLocalTime() {
    const { time, asleep } = nepalClock();
    document.getElementById('localTime').textContent =
        `It's ${time} in Nepal, so ${asleep ? "I'm probably asleep" : 'I should be up'}.`;
}
showLocalTime();
setInterval(showLocalTime, 30000);

/* ---------- Swipe left or right to change section ---------- */

const goTo = (id) => document.getElementById(id).scrollIntoView();
let touch = null;
addEventListener('touchstart', (e) => {
    const blocked = e.target.closest('input, textarea, .terminal, .puzzle, .skyline, .sync, .versus');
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

// Scroll to a section, keeping its words clear of the terminal
function visit(id) {
    endProjection();
    const section = document.getElementById(id);
    terminal.classList.toggle('left', !portrait.matches && section.classList.contains('flip'));
    // Portrait screens put the hologram first and the terminal last, so go straight to the words
    const heading = portrait.matches && id !== 'hero' ? section.querySelector('h2') : null;
    if (heading) scrollTo({ top: heading.getBoundingClientRect().top + scrollY - 84 });
    else section.scrollIntoView();
    onScroll();
}

initTerminal({
    email: EMAIL,
    themes: THEMES,
    setTheme,
    copyEmail,
    visit,
    showShape,
    say,
    puzzle: {
        get active() { return puzzle.active; },
        start: startPuzzle,
        attempt: (text) => puzzle.attempt(text),
        hint: () => puzzle.hint(),
    },
    pulse: () => hologram.pulse(hologram.ok ? hologram.now.x : 0, hologram.ok ? hologram.now.y : 0),
    release: () => {
        endProjection();
        onScroll();
    },
    onClose: () => {
        terminal.classList.remove('left', 'compact');
        if (!projection) return;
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

/* ---------- A link can greet its reader ---------- */

function greet(greeting) {
    const line = document.getElementById('greeting');
    line.textContent = `${greeting}. Thanks for looking.`;
    line.hidden = false;
    if (reducedMotion || !hologram.ok) return;

    // Spell it across the whole screen first, once the display font has arrived
    document.fonts.load('700 140px Saira').finally(() => setTimeout(() => {
        // The visitor may already be busy elsewhere
        if (projection || !terminal.hidden || scrollY > 40) return;
        say(greeting);
        caption.textContent = 'Click or scroll to carry on';
        const mine = projection;
        const events = ['pointerdown', 'keydown'];
        const done = () => {
            clearTimeout(timer);
            events.forEach((type) => removeEventListener(type, done));
            if (projection !== mine) return;
            endProjection();
            onScroll();
        };
        const timer = setTimeout(done, 5000);
        events.forEach((type) => addEventListener(type, done));
    }, 500));
}

document.getElementById('year').textContent = new Date().getFullYear();
onScroll();
const greeting = greetingFrom(location.search);
if (greeting) greet(greeting);
initLive();
initVersus(document.getElementById('versus'));
initSync(document.getElementById('sync'), {
    // Where the hologram is on screen, for files to pass through
    hologramCentre: () => {
        const { x, y } = hologram.ok ? hologram.now : placement(3);
        return { x: (x * 0.5 + 0.5) * innerWidth, y: (0.5 - y * 0.5) * innerHeight };
    },
    pulse: () => hologram.ok && hologram.pulse(hologram.now.x, hologram.now.y),
    reducedMotion,
});
initBoard(document.getElementById('board'), document.getElementById('boardMove'), { reducedMotion });

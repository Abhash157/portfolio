// Everything on the page that comes from GitHub. Each part stays hidden
// (or keeps its plain fallback link) if its request fails.
import { getRepos, getContributions, timeAgo } from './githubService.js';

// Already featured above, or not work worth showing off
const NOT_LISTED = new Set(['portfolio', 'chessweb', 'test', 'abhash157', 'abhash157.github.io']);
const SWATCHES = ['var(--holo)', 'var(--solar)', '#b79bff', '#5dffc2', '#ff8aa0', '#7f95ad'];

const byId = (id) => document.getElementById(id);

function element(tag, text, parent) {
    const node = document.createElement(tag);
    if (text != null) node.textContent = text;
    parent?.append(node);
    return node;
}

export function initLive() {
    getRepos().then((repos) => {
        const own = repos.filter((repo) => !repo.fork);
        showStatus(own[0]);
        showRepos(own);
        showLanguages(own);
    }).catch((error) => console.warn('GitHub repositories unavailable:', error.message));

    getContributions()
        .then(showSkyline)
        .catch((error) => console.warn('Contribution calendar unavailable:', error.message));
}

function showStatus(latest) {
    if (!latest) return;
    const status = byId('status');
    status.textContent = `Last pushed code ${timeAgo(latest.pushed)}, to ${latest.name}`;
    status.hidden = false;
}

function showRepos(repos) {
    const picks = repos.filter((repo) => repo.language && !NOT_LISTED.has(repo.name.toLowerCase())).slice(0, 6);
    if (!picks.length) return;
    const list = byId('repos');
    list.textContent = '';
    for (const repo of picks) {
        const link = element('a', null, element('li', null, list));
        link.href = repo.url;
        element('strong', repo.name, link);
        element('span', repo.description ?? '', link);
        element('span', repo.language, link);
        element('span', timeAgo(repo.pushed), link);
    }
}

function showLanguages(repos) {
    const counts = new Map();
    for (const { language } of repos) {
        if (language) counts.set(language, (counts.get(language) ?? 0) + 1);
    }
    if (!counts.size) return;

    const sorted = [...counts].sort((a, b) => b[1] - a[1]);
    const shown = sorted.slice(0, 5);
    const rest = sorted.slice(5).reduce((sum, [, count]) => sum + count, 0);
    if (rest) shown.push(['Other', rest]);

    shown.forEach(([language, count], index) => {
        const segment = element('i', null, byId('languageBar'));
        const entry = element('li', language, byId('languageLegend'));
        element('span', `${count} ${count === 1 ? 'repo' : 'repos'}`, entry);
        segment.style.flexGrow = count;
        for (const node of [segment, entry]) node.style.setProperty('--swatch', SWATCHES[index]);
    });
    byId('languages').hidden = false;
}

// A year of activity drawn as an isometric skyline, one tower per day
export function showSkyline(calendar) {
    const canvas = byId('skyline');
    const tip = byId('skylineTip');
    const ctx = canvas.getContext('2d');
    const days = calendar.weeks.flatMap((week, w) =>
        week.contributionDays.map((day) => ({ ...day, week: w, weekday: new Date(day.date).getUTCDay() })));
    const busiest = Math.max(1, ...days.map((day) => day.contributionCount));
    const summary = `${calendar.totalContributions} contributions in the last year`;
    canvas.setAttribute('aria-label', summary);
    tip.textContent = summary;
    byId('activity').hidden = false;

    const draw = () => {
        const width = canvas.clientWidth;
        if (!width) return;
        const dpr = Math.min(devicePixelRatio || 1, 2);
        const cw = (width * 2) / (calendar.weeks.length + 8);
        const ch = cw * 0.34;
        const tallest = cw * 3;
        const height = ((calendar.weeks.length + 7) * ch) / 2 + tallest + ch;
        canvas.style.height = `${height}px`;
        canvas.width = width * dpr;
        canvas.height = height * dpr;
        ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

        const styles = getComputedStyle(document.documentElement);
        const holo = styles.getPropertyValue('--holo').trim();
        const solar = styles.getPropertyValue('--solar').trim();

        const face = (points, color, alpha) => {
            const path = new Path2D();
            points.forEach(([x, y], i) => (i ? path.lineTo(x, y) : path.moveTo(x, y)));
            path.closePath();
            ctx.globalAlpha = 1;
            ctx.fillStyle = '#071022';
            ctx.fill(path);
            ctx.globalAlpha = alpha;
            ctx.fillStyle = color;
            ctx.fill(path);
            return path;
        };

        for (const day of days) {
            const x = ((day.week - day.weekday + 7) * cw) / 2;
            const y = tallest + ((day.week + day.weekday) * ch) / 2;
            const ratio = day.contributionCount / busiest;
            const h = day.contributionCount ? 4 + Math.sqrt(ratio) * (tallest - 4) : 1.5;
            const color = ratio > 0.55 ? solar : holo;
            const strength = day.contributionCount ? 0.45 + Math.sqrt(ratio) * 0.55 : 0.13;
            const hw = cw * 0.44;
            const hh = ch * 0.44;
            const top = y - h;
            face([[x - hw, top], [x, top + hh], [x, y + hh], [x - hw, y]], color, strength * 0.5);
            face([[x + hw, top], [x, top + hh], [x, y + hh], [x + hw, y]], color, strength * 0.28);
            day.path = face([[x, top - hh], [x + hw, top], [x, top + hh], [x - hw, top]], color, strength);
        }
        ctx.globalAlpha = 1;
    };

    canvas.addEventListener('pointermove', (e) => {
        const box = canvas.getBoundingClientRect();
        const dpr = canvas.width / box.width;
        const x = (e.clientX - box.left) * dpr;
        const y = (e.clientY - box.top) * dpr;
        const hit = days.findLast((day) => day.path && ctx.isPointInPath(day.path, x, y));
        tip.textContent = hit
            ? `${hit.contributionCount} on ${new Date(hit.date).toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' })}`
            : summary;
    });
    new ResizeObserver(draw).observe(canvas.parentElement);
    addEventListener('limbu:theme', draw);
}

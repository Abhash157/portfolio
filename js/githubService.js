const USER = 'Abhash157';
const CONTRIBUTIONS_URL = `https://vercel-server-henna.vercel.app/api/github-contributions?username=${USER}`;
const HOUR = 3600000;

// Cached in the visitor's browser so reloads don't use up GitHub's rate limit
async function cached(key, load) {
    try {
        const hit = JSON.parse(localStorage.getItem(key));
        if (hit && Date.now() - hit.at < HOUR) return hit.value;
    } catch { /* storage blocked or corrupt: fetch again */ }

    const value = await load();
    try {
        localStorage.setItem(key, JSON.stringify({ at: Date.now(), value }));
    } catch { /* storage full or blocked */ }
    return value;
}

async function json(url) {
    const response = await fetch(url);
    if (!response.ok) throw new Error(`${response.status} from ${new URL(url).host}`);
    return response.json();
}

export const getRepos = () => cached('limbu:repos', async () => {
    const repos = await json(`https://api.github.com/users/${USER}/repos?per_page=100&sort=pushed`);
    return repos.map(({ name, html_url, description, language, fork, pushed_at }) =>
        ({ name, url: html_url, description, language, fork, pushed: pushed_at }));
});

// A repository's README as raw Markdown, or '' if it has none
export const getReadme = (name) => cached(`limbu:readme:${name}`, async () => {
    const response = await fetch(`https://api.github.com/repos/${USER}/${encodeURIComponent(name)}/readme`,
        { headers: { Accept: 'application/vnd.github.raw+json' } });
    if (response.status === 404) return '';
    if (!response.ok) throw new Error(`${response.status} from api.github.com`);
    return (await response.text()).slice(0, 12000);
});

export const getContributions = () => cached('limbu:contributions', async () => {
    const result = await json(CONTRIBUTIONS_URL);
    const calendar = result?.data?.user?.contributionsCollection?.contributionCalendar;
    if (!calendar) throw new Error('No contribution calendar in the response');
    return calendar;
});

export function timeAgo(date) {
    const days = Math.floor((Date.now() - new Date(date)) / 86400000);
    const format = new Intl.RelativeTimeFormat('en', { numeric: 'auto' });
    if (days < 31) return format.format(-days, 'day');
    if (days < 365) return format.format(-Math.floor(days / 30.4), 'month');
    return format.format(-Math.floor(days / 365), 'year');
}

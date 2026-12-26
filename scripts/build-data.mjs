// Collects what the site can't ask GitHub for from a visitor's browser:
// the contribution calendar needs a token, and fetching every README would use
// up a visitor's rate limit.
//
//   node scripts/build-data.mjs            publish to the data branch
//   node scripts/build-data.mjs <folder>   only write the files there
//
// Needs the GitHub CLI, signed in or given GH_TOKEN.
import { execFileSync } from 'node:child_process';
import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, isShown } from '../js/projects.js';
import { publish } from './data-branch.mjs';

const owner = (process.env.GITHUB_REPOSITORY ?? 'Abhash157/portfolio').split('/')[0];
const gh = (...args) => execFileSync('gh', ['api', ...args],
    { encoding: 'utf8', maxBuffer: 64 * 1024 * 1024, stdio: ['ignore', 'pipe', 'pipe'] });

function contributions() {
    const query = `query($login: String!) { user(login: $login) { contributionsCollection {
        contributionCalendar { totalContributions weeks { contributionDays { date contributionCount } } } } } }`;
    const result = JSON.parse(gh('graphql', '-f', `query=${query}`, '-f', `login=${owner}`));
    return result.data.user.contributionsCollection.contributionCalendar;
}

function readme(name) {
    try {
        return gh(`repos/${owner}/${name}/readme`, '-H', 'Accept: application/vnd.github.raw+json').slice(0, 6000);
    } catch (error) {
        if (/HTTP 404/.test(error.stderr)) return ''; // no README
        throw error;
    }
}

function readmes() {
    return JSON.parse(gh(`users/${owner}/repos?per_page=100&sort=pushed`))
        .filter(isShown)
        .map((repo) => ({
            name: repo.name,
            url: repo.html_url,
            description: describe(repo),
            language: repo.language,
            readme: readme(repo.name),
        }));
}

// Collect everything before writing, so a failed request leaves the old data alone
const files = { 'contributions.json': contributions(), 'readmes.json': readmes() };

function write(folder) {
    mkdirSync(folder, { recursive: true });
    for (const [name, data] of Object.entries(files)) writeFileSync(join(folder, name), JSON.stringify(data));
}

if (process.argv[2]) write(process.argv[2]);
else publish('chore(data): refresh repository data', write);

console.log(`${files['contributions.json'].totalContributions} contributions, ${files['readmes.json'].length} repositories`);

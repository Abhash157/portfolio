// Searches my projects for the terminal's `ask`. Matching words needs nothing.
// Matching meaning loads a small language model into the visitor's browser, so
// it only happens when they say so; the question never leaves their machine

import { getRepos, getReadmes } from './githubService.js';
import { readmeLines } from './readme.js';
import { describe, isShown } from './projects.js';

const LIBRARY = 'https://cdn.jsdelivr.net/npm/@huggingface/transformers@4.3.2';
const MODEL = 'Xenova/all-MiniLM-L6-v2';
const PIECE = 420; // characters of README in one searchable piece

const COMMON = new Set(('a an and any anything are been build building built can do does for from has have how i in is it '
    + 'made make me my of on or project projects show some something that the this to use used using was what which with work you your').split(' '));

let library = null; // promise of the pieces
let model = null; // promise of the model and the pieces' meanings
let ready = false;

export const modelReady = () => ready;

// The starter text a new project comes with says nothing about it
const BOILERPLATE = /bootstrapped with \[?`?create-|Welcome to your Expo app/;

// Every project as a few short pieces: what it is, then the start of its README
function split(repos) {
    // This site's own README mentions half of everything, so it isn't searched
    return repos.filter((repo) => repo.name !== 'portfolio').flatMap((repo) => {
        const readme = repo.readme ?? '';
        const { lines } = readmeLines(BOILERPLATE.test(readme) ? '' : readme, 80);
        const pieces = [''];
        for (const { text } of lines) {
            const line = text.trim();
            if (!line) continue;
            if (pieces.at(-1).length + line.length > PIECE) pieces.push('');
            pieces[pieces.length - 1] += `${line} `;
        }
        const about = [repo.description, repo.language].filter(Boolean).join(' ');
        return [about, ...pieces.slice(0, 3)]
            .filter((text) => text.trim())
            .map((text) => ({ repo, text: text.trim() }));
    });
}

// The README collection, or just names and descriptions if it can't be fetched
function load() {
    library ??= getReadmes()
        .catch(async () => (await getRepos()).filter(isShown).map((repo) => ({ ...repo, description: describe(repo) })))
        .then(split);
    library.catch(() => { library = null; });
    return library;
}

const words = (text) => text.toLowerCase().split(/[^\p{L}\p{N}+#]+/u)
    .filter((word) => word.length > 1 && !COMMON.has(word))
    .map((word) => (word.length > 3 ? word.replace(/s$/, '') : word));

// The best piece of each project, strongest first
function best(pieces, scores, floor) {
    const found = new Map();
    pieces.forEach((piece, i) => {
        if (scores[i] > floor && scores[i] > (found.get(piece.repo.name)?.score ?? 0)) {
            found.set(piece.repo.name, { score: scores[i], repo: piece.repo, text: piece.text });
        }
    });
    return [...found.values()].sort((a, b) => b.score - a.score).slice(0, 3).map(({ repo, text }) => ({
        name: repo.name,
        url: repo.url,
        about: repo.description || (text.length > 150 ? `${text.slice(0, 147).trimEnd()}…` : text),
    }));
}

export async function searchWords(question) {
    const pieces = await load();
    const wanted = [...new Set(words(question))];
    const counted = pieces.map(({ repo, text }) => words(`${repo.name} ${text}`));
    // A word that few projects mention says more than one they all do
    const weight = wanted.map((word) => {
        const mentions = new Set(pieces.filter((_, i) => counted[i].includes(word)).map((piece) => piece.repo.name));
        return mentions.size ? Math.log(1 + 40 / mentions.size) : 0;
    });
    const scores = counted.map((piece, at) => wanted.reduce((sum, word, i) => {
        const times = piece.filter((other) => other === word).length;
        const named = word.length > 3 && pieces[at].repo.name.toLowerCase().includes(word) ? 3 : 0;
        return sum + named + weight[i] * (times / (times + 1));
    }, 0));
    return best(pieces, scores, 0);
}

async function loadModel(onProgress) {
    const { pipeline } = await import(LIBRARY);
    const embed = await pipeline('feature-extraction', MODEL, {
        dtype: 'q8',
        progress_callback: ({ status, file, progress }) => {
            if (status === 'progress' && file.endsWith('.onnx')) onProgress(`Loading the model… ${Math.round(progress)}%`);
        },
    });
    const meanings = async (texts) => (await embed(texts, { pooling: 'mean', normalize: true })).tolist();
    const pieces = await load();
    const vectors = [];
    for (let i = 0; i < pieces.length; i += 16) {
        onProgress(`Reading my projects… ${Math.round((i / pieces.length) * 100)}%`);
        vectors.push(...await meanings(pieces.slice(i, i + 16).map(({ repo, text }) => `${repo.name}: ${text}`)));
    }
    return { pieces, vectors, meanings };
}

export async function searchMeaning(question, onProgress = () => {}) {
    model ??= loadModel(onProgress);
    model.catch(() => { model = null; }); // let the next try start over
    const { pieces, vectors, meanings } = await model;
    ready = true;
    const [asked] = await meanings([question]);
    const scores = vectors.map((vector) => vector.reduce((sum, value, i) => sum + value * asked[i], 0));
    return best(pieces, scores, 0.18);
}

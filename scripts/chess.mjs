// The shared game on the site. Visitors play White by opening an issue titled
// "chess: e2e4"; only the repository's owner can answer for Black.
//
// Every open chess issue is handled in the order it was opened, so none is lost
// when several arrive together. Issue titles are untrusted: they are only ever
// matched against the pattern below, never passed to a shell.
import { execFileSync } from 'node:child_process';
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { START, code, find, format, make, notation, outcome, parse } from '../js/rules.js';
import { publish } from './data-branch.mjs';

export const REQUEST = /^chess:\s*(new|[a-h][1-8][- ]?[a-h][1-8](?:=?[qrbn])?)\s*$/i;

export const newGame = (number = 1) => ({ number, fen: START, moves: [], result: null, seen: [] });

// One request against the game: what the game becomes, and what to tell the player
export function play(game, { title, by, issue }, owner) {
    const wanted = title.match(REQUEST)?.[1].toLowerCase();
    if (!wanted) return { game, reply: null };
    const mine = by.toLowerCase() === owner.toLowerCase();
    const no = (reply) => ({ game, reply });

    if (wanted === 'new') {
        if (!game.result && !mine && game.moves.length) return no('A game is still going, so only the owner of this site can restart it.');
        return { game: { ...newGame(game.number + 1), seen: game.seen }, reply: 'The board is set up again. White to move.' };
    }
    if (game.result) return no(`That game is over (${game.result}). Open an issue titled \`chess: new\` to start another.`);

    const position = parse(game.fen);
    if (position.turn === 'b' && !mine) return no("It's Black's turn, and Black is played by the owner of this site. Try again after the reply.");
    const move = find(position, wanted);
    if (!move) return no(`\`${wanted}\` isn't a legal move in the current position. The site's board shows which moves are.`);

    const san = notation(position, move);
    const next = make(position, move);
    const result = outcome(next);
    return {
        game: { ...game, fen: format(next), result, moves: [...game.moves, { code: code(move), san, by, issue }] },
        reply: `Played **${san}**. ${result ?? `${next.turn === 'w' ? 'White' : 'Black'} to move`}.`,
    };
}

function main() {
    const repo = process.env.GITHUB_REPOSITORY ?? 'Abhash157/portfolio';
    const owner = repo.split('/')[0];
    const gh = (...args) => execFileSync('gh', [...args, '--repo', repo], { encoding: 'utf8' });

    const issues = JSON.parse(gh('issue', 'list', '--state', 'open', '--limit', '100', '--json', 'number,title,author'))
        .filter((issue) => REQUEST.test(issue.title))
        .sort((a, b) => a.number - b.number);
    if (!issues.length) return console.log('No moves waiting.');

    const replies = publish('chore(data): play chess moves', (dir) => {
        const file = join(dir, 'game.json');
        let game = existsSync(file) ? JSON.parse(readFileSync(file, 'utf8')) : newGame();
        const said = issues.map(({ number, title, author }) => {
            // Already played by a run that stopped before closing the issue
            if (game.seen.includes(number)) return { number, reply: null };
            const turn = play(game, { title, by: author?.login ?? 'ghost', issue: number }, owner);
            game = { ...turn.game, seen: [...turn.game.seen, number].slice(-200) };
            return { number, reply: turn.reply };
        });
        writeFileSync(file, JSON.stringify(game));
        return said;
    });

    for (const { number, reply } of replies) {
        if (reply) gh('issue', 'comment', String(number), '--body', reply);
        gh('issue', 'close', String(number));
        console.log(`#${number}: ${reply ?? 'already handled'}`);
    }
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) main();

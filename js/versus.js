// The shared game: visitors play White, I answer with Black. A move is sent as a
// GitHub issue, and scripts/chess.mjs plays it
import { addSquares, createBoard } from './board.js';
import { getGame } from './githubService.js';
import { START, code, colour, index, legalMoves, make, name, notation, parse } from './rules.js';

const ISSUES = 'https://github.com/Abhash157/portfolio/issues/new';

const issueUrl = (move) => `${ISSUES}?${new URLSearchParams({
    title: `chess: ${move}`,
    body: 'Press "Create" to play this move. Please leave the title as it is.',
})}`;

export function initVersus(root) {
    const holder = root.querySelector('.puzzle-board');
    const status = root.querySelector('.versus-status');
    const note = root.querySelector('.versus-note');
    const pick = root.querySelector('select');
    const send = root.querySelector('.versus-send');
    const undo = root.querySelector('.versus-undo');
    const record = root.querySelector('.versus-record');
    const board = createBoard(holder);

    let game = { fen: START, moves: [], result: null };
    let position = parse(START);
    let moves = [];
    let picked = -1;
    let chosen = null; // the move waiting to be sent

    addSquares(holder);
    const cells = [...holder.querySelectorAll('.square')];
    const cell = (square) => holder.querySelector(`[data-square="${name(square)}"]`);

    function mark() {
        cells.forEach((node) => node.classList.remove('picked', 'target', 'last'));
        const last = chosen ? code(chosen) : game.moves.at(-1)?.code;
        if (last) [last.slice(0, 2), last.slice(2, 4)].forEach((square) => holder.querySelector(`[data-square="${square}"]`)?.classList.add('last'));
        if (picked < 0) return;
        cell(picked).classList.add('picked');
        for (const move of moves) if (move.from === picked) cell(move.to).classList.add('target');
    }

    function choose(move) {
        chosen = move;
        picked = -1;
        board.show((move ? make(position, move) : position).board);
        mark();
        send.hidden = undo.hidden = !move;
        if (!move) return;
        const written = notation(position, move);
        send.textContent = `Send ${written} on GitHub`;
        send.href = issueUrl(code(move));
        pick.value = code(move);
    }

    function describe() {
        if (game.result) {
            status.textContent = `${game.result}.`;
            send.hidden = false;
            send.textContent = 'Start a new game';
            send.href = issueUrl('new');
        } else {
            status.textContent = position.turn === 'w'
                ? 'White to move: that side is yours.'
                : 'Black to move: waiting for my reply.';
        }
        note.textContent = position.turn === 'b' && !game.result
            ? "Black is mine, so only my account's move counts here."
            : 'Sending needs a GitHub account. The board catches up a few minutes later.';

        pick.textContent = '';
        pick.append(new Option('Or choose from the list', ''));
        for (const move of moves) pick.append(new Option(notation(position, move), code(move)));
        pick.disabled = !moves.length;

        record.textContent = '';
        for (let i = 0; i < game.moves.length; i += 2) {
            const line = document.createElement('li');
            line.textContent = `${game.moves[i].san} ${game.moves[i + 1]?.san ?? ''}`;
            record.append(line);
        }
        const last = game.moves.at(-1);
        root.querySelector('.versus-by').textContent = last ? `Last move, ${last.san}, was sent by ${last.by}.` : 'No moves yet: the first one is yours.';
    }

    function set(next) {
        game = next;
        position = parse(game.fen);
        moves = game.result ? [] : legalMoves(position);
        choose(null);
        describe();
    }

    holder.addEventListener('click', (e) => {
        const square = e.target.closest('.square')?.dataset.square;
        if (!square || game.result) return;
        if (chosen) choose(null); // one move at a time: start again from the real board
        const at = index(square);
        const move = moves.filter((m) => m.from === picked && m.to === at)
            .sort((a, b) => (b.promotion === 'q') - (a.promotion === 'q'))[0];
        if (move) return choose(move);
        const piece = position.board[at];
        picked = piece && colour(piece) === position.turn && picked !== at ? at : -1;
        mark();
    });
    pick.addEventListener('change', () => choose(moves.find((move) => code(move) === pick.value) ?? null));
    undo.addEventListener('click', () => {
        choose(null);
        pick.value = '';
    });

    const refresh = () => getGame()
        .then((latest) => latest && latest.fen !== game.fen && set(latest))
        .catch((error) => console.warn('Shared game unavailable:', error.message));

    set(game);
    refresh();
    // Coming back from GitHub is when the board is most likely to have changed
    document.addEventListener('visibilitychange', () => !document.hidden && refresh());
}

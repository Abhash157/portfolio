// The finish of the Opera Game as a puzzle: the visitor plays Morphy's last two moves
import { createBoard } from './board.js';

const PLAYED = 30; // half-moves already on the board: White to move, mate in two
const LINE = [
    { piece: 'q', from: 'b3', to: 'b8', san: 'Qb8+', reply: { from: 'd7', to: 'b8', san: 'Nxb8' } },
    { piece: 'r', from: 'd1', to: 'd8', san: 'Rd8#' },
];
const HINTS = [
    ['Think about giving up your strongest piece.', 'The queen can check the king from b8.'],
    ['The knight left the d-file open.', 'Rook to d8.'],
];

export function createPuzzle(root, { onSolved }) {
    const holder = root.querySelector('.puzzle-board');
    const status = root.querySelector('p');
    const board = createBoard(holder);
    let tell = () => {};
    let step = 0;
    let hints = 0;
    let picked = null;
    let open = false;
    let busy = false;
    let timers = [];

    const later = (ms, run) => timers.push(setTimeout(run, ms));
    const square = (name) => holder.querySelector(`[data-square="${name}"]`);

    // 64 squares to tap, under the pieces
    for (let rank = 8; rank >= 1; rank--) {
        [...'abcdefgh'].forEach((file, x) => {
            const cell = document.createElement('button');
            cell.type = 'button';
            cell.className = 'square';
            cell.tabIndex = -1; // keyboard players type their moves in the terminal
            cell.dataset.square = file + rank;
            cell.setAttribute('aria-label', file + rank);
            if (rank === 1) cell.dataset.file = file;
            if (file === 'a') cell.dataset.rank = rank;
            cell.style.left = `${x * 12.5}%`;
            cell.style.top = `${(8 - rank) * 12.5}%`;
            holder.append(cell);
        });
    }

    function pick(name) {
        if (picked) square(picked).classList.remove('picked');
        picked = name;
        if (name) square(name).classList.add('picked');
    }

    function wrong() {
        status.textContent = 'Not that one. Black gets away.';
        holder.classList.remove('wrong');
        void holder.offsetWidth; // restart the shake
        holder.classList.add('wrong');
        tell("Not that one. Black gets away. Try again, or type 'hint'.", 'error', ['hint']);
    }

    function move(from, to) {
        const want = LINE[step];
        pick(null);
        if (from !== want.from || to !== want.to) return wrong();

        board.move(from, to);
        hints = 0;
        busy = true;
        if (want.reply) {
            status.textContent = 'Check.';
            later(800, () => {
                board.move(want.reply.from, want.reply.to);
                step++;
                busy = false;
                status.textContent = 'One move left. White to move.';
                tell(`${want.san} You gave up the queen, and Black had to take it: ${want.reply.san}. Now finish it.`, '', ['hint']);
            });
        } else {
            status.textContent = 'Checkmate!';
            tell(`${want.san} Checkmate, exactly as Morphy played it in 1858.`, 'head', ['puzzle', 'say checkmate', 'hire']);
            later(1900, () => {
                open = false;
                root.hidden = true;
                onSolved();
            });
        }
    }

    function tap(name) {
        if (busy) return;
        const piece = board.pieceAt(name);
        if (piece?.classList.contains('white')) pick(name === picked ? null : name);
        else if (picked) move(picked, name);
        else status.textContent = "Pick one of White's pieces first.";
    }

    holder.addEventListener('click', (e) => {
        const cell = e.target.closest('.square');
        if (cell) tap(cell.dataset.square);
    });

    function cancel() {
        timers.forEach(clearTimeout);
        timers = [];
        open = false;
    }

    function stop() {
        cancel();
        root.hidden = true;
    }

    return {
        get active() { return open; },
        stop,

        start(report) {
            cancel();
            tell = report;
            pick(null);
            board.setUp();
            for (let ply = 0; ply < PLAYED; ply++) board.play(ply, true);
            step = 0;
            hints = 0;
            busy = false;
            open = true;
            status.textContent = 'White to move. Mate in two.';
        },

        // Put the board in the part of the screen the terminal leaves free
        place({ left, top, right, bottom }) {
            const width = right - left;
            const height = bottom - top;
            root.style.left = `${left}px`;
            root.style.top = `${top}px`;
            root.style.width = `${width}px`;
            root.style.height = `${height}px`;
            root.style.setProperty('--size', `${Math.max(176, Math.min(480, width * 0.84, height - 76))}px`);
            root.hidden = false;
        },

        hint() {
            const list = HINTS[step];
            tell(list[Math.min(hints++, list.length - 1)]);
        },

        // Moves typed in the terminal: "qb8", "Rd8#" or "b3b8". Returns false for anything else
        attempt(text) {
            const typed = text.toLowerCase().replace(/[+#!?x\s-]/g, '');
            const squares = typed.match(/^([a-h][1-8])([a-h][1-8])$/);
            const named = typed.match(/^([kqrbn]?)([a-h][1-8])$/);
            if (!open || (!squares && !named)) return false;
            if (busy) return true;
            if (squares) {
                move(squares[1], squares[2]);
            } else {
                const want = LINE[step];
                if (named[1] === want.piece && named[2] === want.to) move(want.from, want.to);
                else wrong();
            }
            return true;
        },
    };
}

// A holographic chess board replaying Morphy's "Opera Game" (Paris, 1858)
import { name as squareName } from './rules.js';

// from-square, to-square, then how a scoresheet writes it
const GAME = `e2e4 e4|e7e5 e5|g1f3 Nf3|d7d6 d6|d2d4 d4|c8g4 Bg4|d4e5 dxe5|g4f3 Bxf3|d1f3 Qxf3|d6e5 dxe5|
f1c4 Bc4|g8f6 Nf6|f3b3 Qb3|d8e7 Qe7|b1c3 Nc3|c7c6 c6|c1g5 Bg5|b7b5 b5|c3b5 Nxb5|c6b5 cxb5|c4b5 Bxb5+|
b8d7 Nbd7|e1c1 O-O-O|a8d8 Rd8|d1d7 Rxd7|d8d7 Rxd7|h1d1 Rd1|e7e6 Qe6|b5d7 Bxd7+|f6d7 Nxd7|b3b8 Qb8+|
d7b8 Nxb8|d1d8 Rd8#`.split('|').map((move) => move.trim().split(' '));

// The variation selector stops phones drawing these as emoji
const GLYPHS = { r: '♜', n: '♞', b: '♝', q: '♛', k: '♚', p: '♟' };
const BACK_RANK = 'rnbqkbnr';

const at = (square) => ({ file: square.charCodeAt(0) - 97, rank: 8 - Number(square[1]) });

// 64 squares to tap, under the pieces
export function addSquares(holder) {
    for (let rank = 8; rank >= 1; rank--) {
        [...'abcdefgh'].forEach((file, x) => {
            const cell = document.createElement('button');
            cell.type = 'button';
            cell.className = 'square';
            cell.tabIndex = -1; // keyboard players have another way to name a move
            cell.dataset.square = file + rank;
            cell.setAttribute('aria-label', file + rank);
            if (rank === 1) cell.dataset.file = file;
            if (file === 'a') cell.dataset.rank = rank;
            cell.style.left = `${x * 12.5}%`;
            cell.style.top = `${(8 - rank) * 12.5}%`;
            holder.append(cell);
        });
    }
}

// Pieces on a board element: used by the replay on the project card, the puzzle
// and the shared game
export function createBoard(root) {
    let pieces = new Map(); // square name -> element

    const place = (piece, square) => {
        const { file, rank } = at(square);
        piece.style.left = `${file * 12.5}%`;
        piece.style.top = `${rank * 12.5}%`;
    };

    function add(square, type, side) {
        const piece = document.createElement('span');
        piece.className = `piece ${side}`;
        const glyph = document.createElement('b');
        glyph.textContent = `${GLYPHS[type]}\uFE0E`;
        piece.append(glyph);
        place(piece, square);
        root.append(piece);
        pieces.set(square, piece);
    }

    function clear() {
        root.querySelectorAll('.piece').forEach((piece) => piece.remove());
        pieces = new Map();
    }

    // Any position, as 64 squares from a1 holding FEN letters or null
    function show(squares) {
        clear();
        squares.forEach((letter, i) => {
            if (letter) add(squareName(i), letter.toLowerCase(), letter === letter.toUpperCase() ? 'white' : 'black');
        });
    }

    function setUp() {
        clear();
        [...'abcdefgh'].forEach((file, i) => {
            add(`${file}8`, BACK_RANK[i], 'black');
            add(`${file}7`, 'p', 'black');
            add(`${file}2`, 'p', 'white');
            add(`${file}1`, BACK_RANK[i], 'white');
        });
    }

    function move(from, to, instant = false) {
        const piece = pieces.get(from);
        const taken = pieces.get(to);
        if (taken) {
            if (instant) {
                taken.remove();
            } else {
                taken.classList.add('taken');
                setTimeout(() => taken.remove(), 500);
            }
        }
        pieces.delete(from);
        pieces.set(to, piece);
        place(piece, to);
    }

    // Plays one half-move of the game and returns how a scoresheet writes it
    function play(ply, instant = false) {
        const [squares, notation] = GAME[ply];
        move(squares.slice(0, 2), squares.slice(2), instant);
        if (notation === 'O-O-O') move('a1', 'd1', instant);
        return notation;
    }

    return { setUp, show, move, play, pieceAt: (square) => pieces.get(square) };
}

export function initBoard(root, moveLabel, { reducedMotion }) {
    const board = createBoard(root);
    let ply = 0;
    let timer = null;
    let visible = false;

    function setUp() {
        board.setUp();
        ply = 0;
        moveLabel.textContent = 'White to move';
    }

    function step() {
        const notation = board.play(ply);
        const number = Math.floor(ply / 2) + 1;
        moveLabel.textContent = ply === GAME.length - 1
            ? `${number}. ${notation}  Checkmate`
            : `${number}${ply % 2 ? '...' : '.'} ${notation}`;
        ply++;
    }

    function schedule(delay) {
        clearTimeout(timer);
        if (!visible) return;
        timer = setTimeout(() => {
            if (ply >= GAME.length) setUp();
            else step();
            schedule(ply >= GAME.length ? 5000 : 1300);
        }, delay);
    }

    setUp();
    if (reducedMotion) {
        while (ply < GAME.length) step();
        return;
    }
    new IntersectionObserver(([entry]) => {
        visible = entry.isIntersecting;
        schedule(900);
    }, { threshold: 0.35 }).observe(root.parentElement);
}

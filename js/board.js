// A holographic chess board replaying Morphy's "Opera Game" (Paris, 1858)

// from-square, to-square, then how a scoresheet writes it
const GAME = `e2e4 e4|e7e5 e5|g1f3 Nf3|d7d6 d6|d2d4 d4|c8g4 Bg4|d4e5 dxe5|g4f3 Bxf3|d1f3 Qxf3|d6e5 dxe5|
f1c4 Bc4|g8f6 Nf6|f3b3 Qb3|d8e7 Qe7|b1c3 Nc3|c7c6 c6|c1g5 Bg5|b7b5 b5|c3b5 Nxb5|c6b5 cxb5|c4b5 Bxb5+|
b8d7 Nbd7|e1c1 O-O-O|a8d8 Rd8|d1d7 Rxd7|d8d7 Rxd7|h1d1 Rd1|e7e6 Qe6|b5d7 Bxd7+|f6d7 Nxd7|b3b8 Qb8+|
d7b8 Nxb8|d1d8 Rd8#`.split('|').map((move) => move.trim().split(' '));

// The variation selector stops phones drawing these as emoji
const GLYPHS = { r: '♜', n: '♞', b: '♝', q: '♛', k: '♚', p: '♟' };
const BACK_RANK = 'rnbqkbnr';

const at = (square) => ({ file: square.charCodeAt(0) - 97, rank: 8 - Number(square[1]) });

export function initBoard(root, moveLabel, { reducedMotion }) {
    let pieces = new Map(); // square name -> element
    let ply = 0;
    let timer = null;
    let visible = false;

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

    function setUp() {
        root.textContent = '';
        pieces = new Map();
        ply = 0;
        [...'abcdefgh'].forEach((file, i) => {
            add(`${file}8`, BACK_RANK[i], 'black');
            add(`${file}7`, 'p', 'black');
            add(`${file}2`, 'p', 'white');
            add(`${file}1`, BACK_RANK[i], 'white');
        });
        moveLabel.textContent = 'White to move';
    }

    function move(from, to) {
        const piece = pieces.get(from);
        const taken = pieces.get(to);
        if (taken) {
            taken.classList.add('taken');
            setTimeout(() => taken.remove(), 500);
        }
        pieces.delete(from);
        pieces.set(to, piece);
        place(piece, to);
    }

    function step() {
        const [squares, notation] = GAME[ply];
        const from = squares.slice(0, 2);
        const to = squares.slice(2);
        move(from, to);
        if (notation === 'O-O-O') move('a1', 'd1');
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

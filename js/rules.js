// Enough chess to play a game: legal moves, notation and how it ends. Used by the
// board on the page and by the script that accepts moves (scripts/chess.mjs)

export const START = 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1';

// Squares are numbered 0 (a1) to 63 (h8)
const FILES = 'abcdefgh';
export const name = (square) => `${FILES[square % 8]}${Math.floor(square / 8) + 1}`;
export const index = (text) => FILES.indexOf(text[0]) + (Number(text[1]) - 1) * 8;

export const colour = (piece) => (piece === piece.toUpperCase() ? 'w' : 'b');
const other = (side) => (side === 'w' ? 'b' : 'w');

const KNIGHT = [[1, 2], [2, 1], [2, -1], [1, -2], [-1, -2], [-2, -1], [-2, 1], [-1, 2]];
const DIAGONAL = [[1, 1], [-1, 1], [-1, -1], [1, -1]];
const STRAIGHT = [[1, 0], [0, 1], [-1, 0], [0, -1]];
const KING = [...STRAIGHT, ...DIAGONAL];
const SLIDES = { b: DIAGONAL, r: STRAIGHT, q: KING };

const step = (square, file, rank) => {
    const x = (square % 8) + file;
    const y = Math.floor(square / 8) + rank;
    return x < 0 || x > 7 || y < 0 || y > 7 ? -1 : y * 8 + x;
};

export function parse(fen) {
    const [placement, turn, castling, passing, half, full] = fen.split(' ');
    const board = Array(64).fill(null);
    placement.split('/').forEach((row, i) => {
        let file = 0;
        for (const character of row) {
            if (/\d/.test(character)) file += Number(character);
            else board[(7 - i) * 8 + file++] = character;
        }
    });
    return {
        board,
        turn,
        castling: castling.replace('-', ''),
        passing: passing === '-' ? -1 : index(passing),
        half: Number(half),
        full: Number(full),
    };
}

export function format({ board, turn, castling, passing, half, full }) {
    const rows = [];
    for (let rank = 7; rank >= 0; rank--) {
        const row = board.slice(rank * 8, rank * 8 + 8).map((piece) => piece ?? '1').join('');
        rows.push(row.replace(/1+/g, (ones) => ones.length));
    }
    return [rows.join('/'), turn, castling || '-', passing < 0 ? '-' : name(passing), half, full].join(' ');
}

function attacked(board, square, by) {
    const is = (from, types) => from >= 0 && board[from] !== null && colour(board[from]) === by
        && types.includes(board[from].toLowerCase());
    const behind = by === 'w' ? -1 : 1; // where an attacking pawn stands
    if (is(step(square, -1, behind), 'p') || is(step(square, 1, behind), 'p')) return true;
    if (KNIGHT.some(([x, y]) => is(step(square, x, y), 'n'))) return true;
    if (KING.some(([x, y]) => is(step(square, x, y), 'k'))) return true;
    return [[DIAGONAL, 'bq'], [STRAIGHT, 'rq']].some(([lines, types]) => lines.some(([x, y]) => {
        let at = step(square, x, y);
        while (at >= 0 && board[at] === null) at = step(at, x, y);
        return is(at, types);
    }));
}

export function inCheck({ board }, side) {
    return attacked(board, board.indexOf(side === 'w' ? 'K' : 'k'), other(side));
}

// Moves by the pieces' own rules, before asking whether the king is left in check
function reachable(position) {
    const { board, turn, castling, passing } = position;
    const moves = [];
    const enemy = (at) => board[at] !== null && colour(board[at]) !== turn;
    const free = (at) => at >= 0 && (board[at] === null || enemy(at));

    board.forEach((piece, from) => {
        if (piece === null || colour(piece) !== turn) return;
        const type = piece.toLowerCase();
        const add = (to) => moves.push({ from, to });

        if (type === 'p') {
            const ahead = turn === 'w' ? 1 : -1;
            const advance = (to) => {
                if (to < 8 || to >= 56) for (const promotion of 'qrbn') moves.push({ from, to, promotion });
                else add(to);
            };
            const one = step(from, 0, ahead);
            if (one >= 0 && board[one] === null) {
                advance(one);
                const two = step(from, 0, ahead * 2);
                if (Math.floor(from / 8) === (turn === 'w' ? 1 : 6) && board[two] === null) add(two);
            }
            for (const x of [-1, 1]) {
                const to = step(from, x, ahead);
                if (to >= 0 && (enemy(to) || to === passing)) advance(to);
            }
        } else if (SLIDES[type]) {
            for (const [x, y] of SLIDES[type]) {
                for (let to = step(from, x, y); free(to); to = step(to, x, y)) {
                    add(to);
                    if (board[to] !== null) break;
                }
            }
        } else {
            for (const [x, y] of type === 'n' ? KNIGHT : KING) {
                const to = step(from, x, y);
                if (free(to)) add(to);
            }
        }
    });

    // Castling: nothing in between, and the king neither leaves nor crosses a check
    const home = turn === 'w' ? 4 : 60;
    const side = other(turn);
    const own = (letter) => (turn === 'w' ? letter.toUpperCase() : letter);
    if (board[home] === own('k') && !attacked(board, home, side)) {
        const empty = (...offsets) => offsets.every((offset) => board[home + offset] === null);
        if (castling.includes(own('k')) && board[home + 3] === own('r') && empty(1, 2) && !attacked(board, home + 1, side)) {
            moves.push({ from: home, to: home + 2 });
        }
        if (castling.includes(own('q')) && board[home - 4] === own('r') && empty(-1, -2, -3) && !attacked(board, home - 1, side)) {
            moves.push({ from: home, to: home - 2 });
        }
    }
    return moves;
}

export function make(position, { from, to, promotion }) {
    const board = [...position.board];
    const piece = board[from];
    const type = piece.toLowerCase();
    const taken = board[to] !== null || (type === 'p' && to === position.passing);

    board[to] = promotion ? (position.turn === 'w' ? promotion.toUpperCase() : promotion) : piece;
    board[from] = null;
    if (type === 'p' && to === position.passing) board[to + (position.turn === 'w' ? -8 : 8)] = null;
    if (type === 'k' && Math.abs(to - from) === 2) {
        const [corner, beside] = to > from ? [from + 3, from + 1] : [from - 4, from - 1];
        board[beside] = board[corner];
        board[corner] = null;
    }

    // Moving from, or capturing on, a king's or rook's square ends that right
    const RIGHTS = { 4: 'KQ', 60: 'kq', 0: 'Q', 7: 'K', 56: 'q', 63: 'k' };
    const lost = `${RIGHTS[from] ?? ''}${RIGHTS[to] ?? ''}`;

    return {
        board,
        turn: other(position.turn),
        castling: [...position.castling].filter((right) => !lost.includes(right)).join(''),
        passing: type === 'p' && Math.abs(to - from) === 16 ? (from + to) / 2 : -1,
        half: type === 'p' || taken ? 0 : position.half + 1,
        full: position.full + (position.turn === 'b' ? 1 : 0),
    };
}

export const legalMoves = (position) => reachable(position)
    .filter((move) => !inCheck(make(position, move), position.turn));

// How a move is written in an issue title: e2e4, or e7e8q for a promotion
export const code = ({ from, to, promotion = '' }) => `${name(from)}${name(to)}${promotion}`;

// The legal move a typed code means, promoting to a queen unless it says otherwise
export function find(position, text) {
    const wanted = text.toLowerCase().replace(/[^a-h1-8qrn]/g, '');
    const moves = legalMoves(position);
    return moves.find((move) => code(move) === wanted) ?? moves.find((move) => code(move) === `${wanted}q`) ?? null;
}

// Scoresheet notation, such as Nbd7, exd5, O-O or Qxf7#
export function notation(position, move) {
    const { from, to, promotion } = move;
    const type = position.board[from].toLowerCase();
    let text;
    if (type === 'k' && Math.abs(to - from) === 2) {
        text = to > from ? 'O-O' : 'O-O-O';
    } else {
        const takes = position.board[to] !== null || (type === 'p' && to === position.passing);
        let which = '';
        if (type === 'p') {
            if (takes) which = name(from)[0];
        } else {
            const rivals = legalMoves(position).filter((m) => m.to === to && m.from !== from
                && position.board[m.from] === position.board[from]);
            if (rivals.length) {
                if (rivals.every((m) => m.from % 8 !== from % 8)) which = name(from)[0];
                else if (rivals.every((m) => Math.floor(m.from / 8) !== Math.floor(from / 8))) which = name(from)[1];
                else which = name(from);
            }
        }
        text = `${type === 'p' ? '' : type.toUpperCase()}${which}${takes ? 'x' : ''}${name(to)}`;
        if (promotion) text += `=${promotion.toUpperCase()}`;
    }
    const next = make(position, move);
    if (inCheck(next, next.turn)) text += legalMoves(next).length ? '+' : '#';
    return text;
}

// null while the game goes on, otherwise the result in words
export function outcome(position) {
    if (!legalMoves(position).length) {
        if (!inCheck(position, position.turn)) return 'Draw by stalemate';
        return position.turn === 'w' ? 'Black wins by checkmate' : 'White wins by checkmate';
    }
    if (position.half >= 100) return 'Draw by the fifty-move rule';
    const rest = position.board.filter((piece) => piece && piece.toLowerCase() !== 'k');
    if (!rest.length || (rest.length === 1 && 'bn'.includes(rest[0].toLowerCase()))) return 'Draw: not enough pieces to mate';
    return null;
}

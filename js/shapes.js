// Point clouds for the hologram. Every particle has a home in all five shapes,
// so the shader can morph between them without touching the buffers again.

const TAU = Math.PI * 2;
const NODE_HEIGHTS = [0.9, 0.64, 0.36, 0.1]; // first journey step sits at the top
const KNIGHT_SIZE = 220;

export function buildShapes(count, levels) {
    let state = 1234567;
    const rand = () => (state = (state * 16807) % 2147483647) / 2147483647;
    const spread = (width) => (rand() - 0.5) * width;
    const pick = (list) => list[Math.floor(rand() * list.length)];

    const shapes = Array.from({ length: 5 }, () => new Float32Array(count * 4));
    const seed = new Float32Array(count * 4);
    // group, skill ring, journey node, position along a globe arc
    const meta = new Float32Array(count * 4);

    const sphere = (radius) => {
        const u = rand() * 2 - 1;
        const a = rand() * TAU;
        const q = Math.sqrt(1 - u * u);
        return [q * Math.cos(a) * radius, u * radius, q * Math.sin(a) * radius];
    };

    // Gyroscope: a bright heart inside three tumbling rings
    function core(i) {
        const r = rand();
        if (r < 0.34) {
            const inner = rand() < 0.25;
            meta[i * 4] = 0;
            return [...sphere(inner ? rand() * 0.2 : 0.37 + spread(0.015)), inner ? 0.7 : 0.45];
        }
        if (r < 0.88) {
            const k = Math.floor((r - 0.34) / 0.18);
            let a = rand() * TAU;
            if (k === 1) {
                const step = TAU / 28;
                a = Math.floor(a / step) * step + rand() * step * 0.6;
            }
            const radius = [0.66, 0.85, 1.04][k] + spread(k === 2 ? 0.05 : 0.016);
            meta[i * 4] = k + 1;
            return [Math.cos(a) * radius, spread(0.012), Math.sin(a) * radius, 0.6];
        }
        meta[i * 4] = 4;
        return [...sphere(1.16 + rand() * 0.22), 0.2];
    }

    // Double helix with one bright node per journey step
    function helix(i) {
        const r = rand();
        const at = (t, phase) => {
            const a = t * TAU * 2.25 + phase;
            return [Math.cos(a) * 0.44, (t - 0.5) * 2.2, Math.sin(a) * 0.44];
        };
        if (r < 0.58) {
            const [x, y, z] = at(rand(), r < 0.29 ? 0 : Math.PI);
            return [x + spread(0.03), y + spread(0.03), z + spread(0.03), 0.55];
        }
        if (r < 0.76) {
            const t = (Math.floor(rand() * 24) + 0.5) / 24;
            const a = at(t, 0);
            const b = at(t, Math.PI);
            const u = rand();
            return [a[0] + (b[0] - a[0]) * u, a[1], a[2] + (b[2] - a[2]) * u, 0.24];
        }
        if (r < 0.94) {
            const n = Math.floor((r - 0.76) / 0.045);
            const c = at(NODE_HEIGHTS[n], n % 2 ? Math.PI : 0);
            const [x, y, z] = sphere(rand() < 0.6 ? 0.11 : rand() * 0.05);
            meta[i * 4 + 2] = n;
            return [c[0] + x, c[1] + y, c[2] + z, 0.5];
        }
        return [...sphere(0.7 + rand() * 0.5), 0.14];
    }

    // One ring per skill; the lit arc runs clockwise from the top
    const radii = levels.map((_, k) => 0.34 + k * 0.15);
    const circumference = radii.reduce((sum, radius) => sum + radius, 0);
    function rings(i) {
        const r = rand();
        if (r < 0.86) {
            let mark = rand() * circumference;
            let k = 0;
            while (k < radii.length - 1 && mark > radii[k]) mark -= radii[k++];
            meta[i * 4 + 1] = k;
            if (rand() < 0.05) { // bead at the end of the lit arc
                const end = Math.PI / 2 - (levels[k] / 100) * TAU;
                const [x, y, z] = sphere(rand() * 0.045);
                return [Math.cos(end) * radii[k] + x, Math.sin(end) * radii[k] + y, z, 0.5];
            }
            const q = rand();
            const lit = q * 100 <= levels[k];
            const a = Math.PI / 2 - q * TAU;
            const radius = radii[k] + spread(lit ? 0.04 : 0.004);
            return [Math.cos(a) * radius, Math.sin(a) * radius, spread(lit ? 0.03 : 0.002), lit ? 0.7 : 0.035];
        }
        if (r < 0.96) {
            const tick = rand() < 0.5;
            const a = tick ? (Math.floor(rand() * 40) / 40) * TAU : rand() * TAU;
            const radius = tick ? 1.2 + rand() * 0.07 : 1.2;
            return [Math.cos(a) * radius, Math.sin(a) * radius, 0, 0.32];
        }
        return [...sphere(rand() * 0.16), 0.6];
    }

    // Chess knight, sampled from a silhouette drawn here
    const { edges, fill } = sampleKnight();
    function knight() {
        const r = rand();
        if (r < 0.8) {
            const outline = r < 0.46;
            const [px, py] = pick(outline ? edges : fill);
            const x = (px / KNIGHT_SIZE - 0.5) * 2.15;
            const y = -(py / KNIGHT_SIZE - 0.55) * 2.15;
            let z = (rand() < 0.5 ? -0.14 : 0.14) + spread(0.02);
            if (outline && rand() < 0.35) z = spread(0.28);
            return [x, y, z, outline ? 0.7 : 0.2];
        }
        const line = Math.floor(rand() * 9) / 8 - 0.5;
        const along = rand() - 0.5;
        return rand() < 0.5
            ? [line * 2.1, -1.02, along * 1.3, 0.34]
            : [along * 2.1, -1.02, line * 1.3, 0.34];
    }

    // Globe with signal arcs leaving one point
    const onGlobe = (lat, lon, radius) => {
        const a = (lat * Math.PI) / 180;
        const b = (lon * Math.PI) / 180;
        return [radius * Math.cos(a) * Math.sin(b), radius * Math.sin(a), radius * Math.cos(a) * Math.cos(b)];
    };
    const hub = onGlobe(22, 10, 1);
    const targets = [[50, -55], [-5, -70], [-32, 35], [48, 95], [-18, 130], [30, -140]]
        .map(([lat, lon]) => onGlobe(lat, lon, 1));
    const isLand = ([x, y, z]) =>
        Math.sin(3.1 * x + 1.7) * Math.sin(2.7 * y + 4.2) * Math.sin(3.3 * z + 0.6) +
        0.5 * Math.sin(6.7 * x + 4 * y) * Math.sin(5.9 * z - 3 * x) > 0.22;

    function globe(i) {
        const r = rand();
        const R = 0.98;
        if (r < 0.2) return [...onGlobe((Math.floor(rand() * 7) - 3) * 22.5, rand() * 360, R), 0.2];
        if (r < 0.36) return [...onGlobe(rand() * 180 - 90, Math.floor(rand() * 12) * 30, R), 0.17];
        if (r < 0.78) {
            let p = sphere(R);
            while (!isLand(p)) p = sphere(R);
            return [...p, 0.6];
        }
        if (r < 0.95) {
            const k = Math.floor(rand() * targets.length);
            const q = rand();
            const p = hub.map((v, axis) => v + (targets[k][axis] - v) * q);
            const lift = (R * (1 + Math.sin(q * Math.PI) * 0.3)) / Math.hypot(...p);
            meta[i * 4 + 3] = (q * 0.999 + k * 0.17) % 1;
            return [p[0] * lift, p[1] * lift, p[2] * lift, 0.7];
        }
        meta[i * 4 + 3] = 0.5;
        const [x, y, z] = sphere(rand() * 0.07);
        return [hub[0] * R + x, hub[1] * R + y, hub[2] * R + z, 0.8];
    }

    const stars = Math.floor(count * 0.05);
    const emitter = Math.floor(count * 0.09);
    const body = count - stars - emitter;
    const builders = [core, helix, rings, knight, globe];

    for (let i = 0; i < count; i++) {
        seed.set([rand(), rand(), rand(), rand()], i * 4);
        meta.set([0, -1, -1, -1], i * 4);

        if (i < body) {
            builders.forEach((build, shape) => shapes[shape].set(build(i), i * 4));
        } else if (i < body + stars) {
            meta[i * 4] = 8;
            shapes[0].set([spread(2.3), spread(2.3), rand(), 0.12 + rand() * 0.42], i * 4);
        } else {
            // Projector table under the hologram, plus motes rising from it
            meta[i * 4] = 9;
            const mote = rand() < 0.28;
            if (mote) meta[i * 4 + 3] = 1;
            const k = Math.floor(rand() * 3);
            let a = rand() * TAU;
            if (!mote && k === 1) {
                const step = TAU / 40;
                a = Math.floor(a / step) * step + rand() * step * 0.5;
            }
            const radius = mote ? Math.sqrt(rand()) * 0.7 : [0.42, 0.7, 0.98][k];
            shapes[0].set([Math.cos(a) * radius, -1.22, Math.sin(a) * radius, mote ? 0.5 : 0.36], i * 4);
        }
    }

    return { shapes, seed, meta };
}

// Points that spell a short message, one for every particle. The text is 2 units wide
export function sampleText(text, count) {
    const lines = [];
    for (const word of text.trim().slice(0, 28).split(/\s+/)) {
        const joined = lines.length ? `${lines.at(-1)} ${word}` : word;
        if (lines.length && (joined.length <= 11 || lines.length === 3)) lines[lines.length - 1] = joined;
        else lines.push(word);
    }

    const size = 140;
    const canvas = document.createElement('canvas');
    const ctx = canvas.getContext('2d', { willReadFrequently: true });
    const font = `700 ${size}px Saira, 'Segoe UI', sans-serif`;
    ctx.font = font;
    // A minimum width stops one or two letters from being blown up to fill the screen
    const width = Math.ceil(Math.max(size * 3, ...lines.map((line) => ctx.measureText(line).width))) + 24;
    const height = Math.ceil(lines.length * size * 1.05) + 24;
    canvas.width = width;
    canvas.height = height;
    ctx.font = font;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = '#fff';
    lines.forEach((line, i) => ctx.fillText(line, width / 2, 12 + size * 1.05 * (i + 0.5)));

    const { edges, fill } = outline(ctx, width, height);
    if (!edges.length) return null;

    const unit = 2 / width;
    const halfHeight = height / width;
    const points = new Float32Array(count * 4);
    const spread = (amount) => (Math.random() - 0.5) * amount;
    for (let i = 0; i < count; i++) {
        const r = Math.random();
        if (r > 0.92) { // loose dust around the words
            points.set([spread(2.3), spread(halfHeight * 2 + 0.5), spread(0.5), 0.3], i * 4);
            continue;
        }
        const list = r < 0.5 || !fill.length ? edges : fill;
        const [px, py] = list[Math.floor(Math.random() * list.length)];
        points.set([(px - width / 2 + spread(1.5)) * unit, (height / 2 - py + spread(1.5)) * unit, spread(0.03), 1], i * 4);
    }
    return { points, halfHeight, ink: (edges.length + fill.length) * unit * unit };
}

// Lit pixels of a drawing, split into its outline and its inside
function outline(ctx, width, height) {
    const { data } = ctx.getImageData(0, 0, width, height);
    const filled = (x, y) => x >= 0 && y >= 0 && x < width && y < height && data[(y * width + x) * 4 + 3] > 128;
    const edges = [];
    const fill = [];
    for (let y = 0; y < height; y++) {
        for (let x = 0; x < width; x++) {
            if (!filled(x, y)) continue;
            const inside = filled(x - 2, y) && filled(x + 2, y) && filled(x, y - 2) && filled(x, y + 2);
            (inside ? fill : edges).push([x, y]);
        }
    }
    return { edges, fill };
}

function sampleKnight() {
    const size = KNIGHT_SIZE;
    const canvas = document.createElement('canvas');
    canvas.width = canvas.height = size;
    const ctx = canvas.getContext('2d', { willReadFrequently: true });
    ctx.scale(size / 100, size / 100);
    ctx.fillStyle = '#fff';

    ctx.beginPath();
    ctx.moveTo(30, 84);
    ctx.bezierCurveTo(29, 70, 46, 66, 52, 48); // chest
    ctx.bezierCurveTo(46, 52, 40, 50, 34, 55); // under the jaw
    ctx.bezierCurveTo(30, 62, 21, 61, 18, 56); // chin
    ctx.bezierCurveTo(13, 53, 13, 47, 17, 43); // muzzle
    ctx.bezierCurveTo(24, 36, 31, 30, 36, 21); // face
    ctx.lineTo(39, 6);                         // ears
    ctx.lineTo(47, 17);
    ctx.lineTo(54, 7);
    ctx.lineTo(57, 19);
    ctx.bezierCurveTo(75, 23, 84, 43, 81, 58); // mane
    ctx.bezierCurveTo(79, 70, 72, 74, 73, 84);
    ctx.closePath();
    ctx.fill();
    ctx.fillRect(25, 85.5, 53, 5);
    ctx.fillRect(19, 92, 65, 7);

    ctx.globalCompositeOperation = 'destination-out';
    ctx.beginPath();
    ctx.arc(37, 29, 3.2, 0, TAU);
    ctx.fill();
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.moveTo(54, 24);
    ctx.bezierCurveTo(68, 30, 75, 42, 74, 58);
    ctx.moveTo(55, 33);
    ctx.bezierCurveTo(65, 41, 69, 54, 62, 70);
    ctx.stroke();

    return outline(ctx, size, size);
}

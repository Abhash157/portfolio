// A demonstration of mysync: two devices that find each other and pass files
// across. Open the page in a second window and the particles travel between the
// two; on its own, the second device is the other half of the card. Only file
// names move, between windows of this one browser

const CHANNEL = 'limbu:sync';
const STARTING = ['notes.md', 'holiday.jpg', 'todo.txt'];
const IDEAS = ['ideas.md', 'resume.pdf', 'momo-recipe.txt', 'opening.pgn', 'route-12.gpx', 'demo.mp4'];
const DRAG = 'application/x-limbu-file';

export function initSync(root, { hologramCentre, pulse, reducedMotion }) {
    const status = root.querySelector('#syncStatus');
    const here = root.querySelector('#deviceHere');
    const there = root.querySelector('#deviceThere');
    const openButton = root.querySelector('#syncOpen');
    const second = new URLSearchParams(location.search).has('sync');
    const channel = 'BroadcastChannel' in window ? new BroadcastChannel(CHANNEL) : null;
    const id = Math.random().toString(36).slice(2);
    const peers = new Map(); // id -> where that window's centre is on the screen
    const files = new Set(second ? [] : STARTING);
    const remote = new Set(); // what the other half of the card holds when alone
    const stream = createStream(reducedMotion);
    let ideas = 0;

    const centre = () => ({ x: screenX + outerWidth / 2, y: screenY + outerHeight / 2 });
    const send = (message) => channel?.postMessage({ ...message, id, at: centre() });

    // Which way the other window lies; to the right when they're stacked
    function towards(at) {
        const me = centre();
        const [x, y] = [at.x - me.x, at.y - me.y];
        const length = Math.hypot(x, y);
        return length < 40 ? { x: 1, y: 0 } : { x: x / length, y: y / length };
    }

    // The point where a line from the hologram leaves the window in that direction
    function edge(direction) {
        const from = hologramCentre();
        const reach = Math.min(
            direction.x > 0 ? (innerWidth - from.x) / direction.x : direction.x < 0 ? -from.x / direction.x : Infinity,
            direction.y > 0 ? (innerHeight - from.y) / direction.y : direction.y < 0 ? -from.y / direction.y : Infinity,
        );
        return { x: from.x + direction.x * (reach + 60), y: from.y + direction.y * (reach + 60) };
    }

    const middle = (node) => {
        const box = node.getBoundingClientRect();
        return { x: box.left + box.width / 2, y: box.top + box.height / 2 };
    };

    const item = (device, name) => [...device.querySelectorAll('li button')].find((node) => node.textContent === name);

    function draw(device, names, fresh) {
        const list = device.querySelector('ul');
        list.textContent = '';
        for (const name of names) {
            const button = document.createElement('button');
            button.type = 'button';
            button.textContent = name;
            button.draggable = true;
            button.classList.toggle('fresh', name === fresh);
            button.addEventListener('dragstart', (e) => {
                e.dataTransfer.setData(DRAG, JSON.stringify({ name, from: id }));
                e.dataTransfer.effectAllowed = 'copy';
            });
            button.addEventListener('click', () => share(name));
            const entry = document.createElement('li');
            entry.append(button);
            list.append(entry);
        }
        if (!names.size) list.innerHTML = '<li class="empty">Nothing yet</li>';
    }

    const redraw = (fresh) => {
        draw(here, files, fresh);
        draw(there, peers.size ? new Set() : remote, fresh);
    };

    function describe() {
        there.hidden = peers.size > 0;
        status.textContent = peers.size
            ? `Found ${peers.size === 1 ? 'the other window' : `${peers.size} other windows`}. Tap a file, or drag it across.`
            : 'Tap a file and it syncs to the other device.';
    }

    function add(name) {
        const isNew = !files.has(name);
        files.add(name);
        redraw(isNew ? name : undefined);
    }

    // Sends a copy of one of this window's files to every other device
    function share(name) {
        const source = item(here, name) ?? here;
        if (!peers.size) {
            stream.fly([middle(source), hologramCentre(), middle(there)], () => {
                remote.add(name);
                redraw(name);
                pulse();
            });
            return;
        }
        pulse();
        for (const [peer, at] of peers) {
            stream.fly([middle(source), hologramCentre(), edge(towards(at))]);
            send({ type: 'file', to: peer, name });
        }
    }

    function receive(name, at) {
        stream.fly([edge(towards(at)), hologramCentre(), middle(here)], () => {
            add(name);
            pulse();
        });
    }

    channel?.addEventListener('message', ({ data }) => {
        if (data.id === id) return;
        if (data.type === 'bye') {
            peers.delete(data.id);
        } else if (data.type === 'hello' || data.type === 'welcome' || data.type === 'at') {
            const isNew = !peers.has(data.id);
            peers.set(data.id, data.at);
            if (data.type === 'hello') {
                send({ type: 'welcome' });
                // A newcomer is brought up to date, as a new device would be
                if (isNew) setTimeout(() => [...files].forEach((name, i) => setTimeout(() => share(name), i * 500)), 700);
            }
            if (!isNew) return;
        } else if (data.to !== id) {
            return;
        } else if (data.type === 'file') {
            receive(data.name, data.at);
            return;
        } else if (data.type === 'want') {
            if (files.has(data.name)) share(data.name);
            return;
        }
        describe();
        redraw();
    });

    // A file dragged in from the other window, or from the other half of the card
    for (const device of [here, there]) {
        device.addEventListener('dragover', (e) => {
            if (!e.dataTransfer.types.includes(DRAG)) return;
            e.preventDefault();
            device.classList.add('over');
        });
        device.addEventListener('dragleave', () => device.classList.remove('over'));
        device.addEventListener('drop', (e) => {
            device.classList.remove('over');
            let file;
            try {
                file = JSON.parse(e.dataTransfer.getData(DRAG));
            } catch {
                return;
            }
            e.preventDefault();
            if (file.from !== id && peers.has(file.from)) send({ type: 'want', to: file.from, name: file.name });
            else if (file.from === id && device === there) share(file.name);
            else if (file.from === id && remote.has(file.name)) add(file.name);
        });
    }

    root.querySelector('#syncNew').addEventListener('click', () => {
        const name = IDEAS.find((idea) => !files.has(idea)) ?? `draft-${++ideas}.txt`;
        add(name);
        share(name);
    });

    // Phones can't show two windows side by side
    if (channel && !second && !matchMedia('(pointer: coarse)').matches) {
        openButton.hidden = false;
        openButton.addEventListener('click', () => {
            const width = Math.min(520, screen.availWidth / 2);
            const url = new URL(location.pathname, location.origin);
            url.searchParams.set('sync', '1');
            url.hash = 'sync';
            open(url, 'limbu-sync', `popup,width=${width},height=${Math.min(820, screen.availHeight)},left=${screenX + outerWidth - width},top=${screenY}`);
        });
    }

    describe();
    redraw();
    send({ type: 'hello' });
    addEventListener('pagehide', () => send({ type: 'bye' }));
    addEventListener('pageshow', (e) => e.persisted && send({ type: 'hello' }));

    // Windows get moved about, so the direction of travel is kept current
    let last = '';
    setInterval(() => {
        const now = `${screenX},${screenY}`;
        if (peers.size && now !== last) send({ type: 'at' });
        last = now;
    }, 1000);
}

// Particles flying along a curve, on a canvas above the page
function createStream(reducedMotion) {
    const canvas = document.createElement('canvas');
    canvas.className = 'stream';
    canvas.setAttribute('aria-hidden', 'true');
    document.body.append(canvas);
    const ctx = canvas.getContext('2d');
    let flights = [];
    let frame = 0;

    function paint(now) {
        const dpr = Math.min(devicePixelRatio || 1, 2);
        if (canvas.width !== Math.round(innerWidth * dpr) || canvas.height !== Math.round(innerHeight * dpr)) {
            canvas.width = Math.round(innerWidth * dpr);
            canvas.height = Math.round(innerHeight * dpr);
        }
        ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
        ctx.clearRect(0, 0, innerWidth, innerHeight);
        ctx.globalCompositeOperation = 'lighter';
        const styles = getComputedStyle(document.documentElement);
        const colours = [styles.getPropertyValue('--holo'), styles.getPropertyValue('--solar')];

        flights = flights.filter((flight) => {
            const t = (now - flight.start) / 1300;
            const [a, b, c] = flight.path;
            for (const mote of flight.motes) {
                const q = Math.min(1, Math.max(0, t * 1.5 - mote.delay));
                if (q <= 0 || q >= 1) continue;
                const s = q * q * (3 - 2 * q);
                const spread = Math.sin(s * Math.PI) * 26 + 3;
                const x = (1 - s) ** 2 * a.x + 2 * (1 - s) * s * b.x + s * s * c.x + mote.x * spread;
                const y = (1 - s) ** 2 * a.y + 2 * (1 - s) * s * b.y + s * s * c.y + mote.y * spread;
                ctx.fillStyle = colours[mote.warm];
                ctx.beginPath();
                ctx.arc(x, y, mote.size, 0, Math.PI * 2);
                ctx.fill();
            }
            return t < 1.05;
        });
        frame = flights.length ? requestAnimationFrame(paint) : 0;
        if (!frame) ctx.clearRect(0, 0, innerWidth, innerHeight);
    }

    return {
        // path is [start, control point, end] in window pixels. `done` runs on a
        // timer, so a file still arrives in a window that isn't being painted
        fly(path, done) {
            if (reducedMotion) return done?.();
            const motes = Array.from({ length: 220 }, () => ({
                delay: Math.random() * 0.5,
                x: Math.random() * 2 - 1,
                y: Math.random() * 2 - 1,
                size: Math.random() * 1.5 + 0.5,
                warm: Math.random() < 0.25 ? 1 : 0,
            }));
            flights.push({ path, motes, start: performance.now() });
            frame ||= requestAnimationFrame(paint);
            if (done) setTimeout(done, 1360);
        },
    };
}

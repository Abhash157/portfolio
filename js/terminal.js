import { getRepos, timeAgo } from './githubService.js';

const BANNER = String.raw` _    ___ __  __ ___ _   _
| |  |_ _|  \/  | _ ) | | |
| |__ | || |\/| | _ \ |_| |
|____|___|_|  |_|___/\___/ `;

const SHAPES = { core: 0, helix: 1, rings: 2, knight: 3, globe: 4 };
const SECTIONS = { home: 'hero', about: 'about', skills: 'skills', work: 'projects', projects: 'projects', contact: 'contact' };

export function initTerminal({ goTo, showShape, onClose, pulse, setTheme, themes, copyEmail }) {
    const panel = document.getElementById('terminal');
    const log = document.getElementById('termLog');
    const form = document.getElementById('termForm');
    const input = document.getElementById('termInput');
    const toggle = document.getElementById('termToggle');
    const history = [];
    let cursor = 0;
    let greeted = false;

    function print(text, kind = '') {
        const line = document.createElement('div');
        line.textContent = text;
        line.className = kind;
        log.append(line);
        log.scrollTop = log.scrollHeight;
        return line;
    }

    function setOpen(open) {
        panel.hidden = !open;
        toggle.setAttribute('aria-expanded', String(open));
        if (!open) {
            onClose();
            toggle.focus({ preventScroll: true });
            return;
        }
        if (!greeted) {
            greeted = true;
            print(BANNER, 'art');
            print("Online. Type 'help' to see what I can do.");
        }
        input.focus({ preventScroll: true });
    }

    const commands = {
        help: ['list commands', () => print(
            Object.entries(commands)
                .filter(([, [about]]) => about)
                .map(([name, [about]]) => `${name.padEnd(15)}${about}`)
                .join('\n'))],
        about: ['who built this', () => {
            goTo('about');
            print('Abhash Limbu, full stack developer and AI enthusiast.\nStarted learning to code without a PC or a laptop.');
        }],
        skills: ['what I build with', () => {
            goTo('skills');
            print([...document.querySelectorAll('.skill')]
                .map((skill) => {
                    const [name, level] = skill.querySelectorAll('span');
                    const filled = Math.round(skill.dataset.level / 5);
                    return `${name.textContent.padEnd(16)}${'█'.repeat(filled)}${'░'.repeat(20 - filled)} ${level.textContent}`;
                })
                .join('\n'));
        }],
        projects: ['jump to my work', () => {
            goTo('projects');
            print('Chess: web chess against a Stockfish AI, online, or two players on one device.\nType \'chess\' to play it.');
        }],
        contact: ['how to reach me', () => {
            goTo('contact');
            print('Email     abhashlimbu@gmail.com\nGitHub    github.com/Abhash157\nLinkedIn  linkedin.com/in/abhash-limbu-a33872281');
        }],
        github: ['latest code activity', async () => {
            const waiting = print('Asking GitHub…');
            try {
                const repos = (await getRepos()).filter((repo) => !repo.fork).slice(0, 5);
                waiting.textContent = repos.map((repo) => `${repo.name.padEnd(22)} ${timeAgo(repo.pushed)}`).join('\n');
            } catch {
                waiting.textContent = "GitHub didn't answer. Try again in a few minutes.";
                waiting.className = 'error';
            }
            log.scrollTop = log.scrollHeight;
        }],
        show: ['reshape the hologram', ([name]) => {
            if (!Object.hasOwn(SHAPES, name ?? '')) return print(`Try: show ${Object.keys(SHAPES).join(' | ')}`);
            showShape(SHAPES[name]);
            print(`Projecting ${name}.`);
        }],
        theme: ['change the colours', ([name]) => {
            if (!Object.hasOwn(themes, name ?? '')) return print(`Try: theme ${Object.keys(themes).join(' | ')}`);
            setTheme(name);
            print(`Colours set to ${name}.`);
        }],
        pulse: ['send a shockwave', () => {
            pulse();
            print('Pulse sent.');
        }],
        chess: ['play my chess app', () => {
            window.open('https://abhashlimbu.com.np/ChessWeb/', '_blank', 'noopener');
            print('Opening the board in a new tab.');
        }],
        email: ['copy my email', async () => print(await copyEmail() ? 'Email address copied.' : 'abhashlimbu@gmail.com')],
        date: ['your local time', () => print(new Date().toLocaleString())],
        clear: ['wipe the screen', () => { log.textContent = ''; }],
        exit: ['close the terminal', () => setOpen(false)],
        home: ['', () => goTo('hero')],
        work: ['', () => commands.projects[1]([])],
        sudo: ['', () => print('Nice try. You are still a visitor.', 'error')],
    };

    async function run(text) {
        print(`$ ${text}`, 'said');
        const [name, ...args] = text.toLowerCase().split(/\s+/);
        if (name === 'cd' && Object.hasOwn(SECTIONS, args[0] ?? '')) return goTo(SECTIONS[args[0]]);
        if (!Object.hasOwn(commands, name)) return print(`I don't know '${name}'. Type 'help' for the list.`, 'error');
        await commands[name][1](args);
    }

    form.addEventListener('submit', (e) => {
        e.preventDefault();
        const text = input.value.trim();
        if (!text) return;
        input.value = '';
        history.push(text);
        cursor = history.length;
        run(text);
    });

    input.addEventListener('keydown', (e) => {
        if (e.key === 'ArrowUp' || e.key === 'ArrowDown') {
            e.preventDefault();
            cursor = Math.max(0, Math.min(history.length, cursor + (e.key === 'ArrowUp' ? -1 : 1)));
            input.value = history[cursor] ?? '';
        } else if (e.key === 'Tab' && input.value.trim()) {
            const matches = Object.keys(commands).filter((name) => commands[name][0] && name.startsWith(input.value.toLowerCase()));
            if (!matches.length) return;
            e.preventDefault();
            if (matches.length === 1) input.value = `${matches[0]} `;
            else print(matches.join('  '));
        }
    });

    toggle.addEventListener('click', () => setOpen(panel.hidden));
    document.getElementById('termClose').addEventListener('click', () => setOpen(false));

    addEventListener('keydown', (e) => {
        const typing = e.target.closest?.('input, textarea');
        const shortcut = (e.key === '`' && !typing) || (e.key.toLowerCase() === 'k' && (e.ctrlKey || e.metaKey));
        if (shortcut) {
            e.preventDefault();
            setOpen(panel.hidden);
        } else if (!panel.hidden && (e.key === 'Escape' || (e.key === '`' && e.target === input && !input.value))) {
            e.preventDefault();
            setOpen(false);
        }
    });
}

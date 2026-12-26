import { getRepos, getReadme, timeAgo } from './githubService.js';
import { readmeLines } from './readme.js';
import { composeUrls } from './mail.js';
import { searchWords, searchMeaning, modelReady } from './ask.js';
import { describe, isShown } from './projects.js';

const BANNER = String.raw` _    ___ __  __ ___ _   _
| |  |_ _|  \/  | _ ) | | |
| |__ | || |\/| | _ \ |_| |
|____|___|_|  |_|___/\___/ `;

const SHAPES = { core: 0, helix: 1, rings: 2, knight: 3, globe: 4 };
const SECTIONS = { home: 'hero', about: 'about', skills: 'skills', work: 'projects', projects: 'projects', contact: 'contact' };
const STARTERS = ['tour', 'ls', 'say hello', 'puzzle', 'hire'];
const PROJECTIONS = new Set(['say', 'show', 'puzzle']); // these draw on the page beside the terminal

const HELP = [
    ['Look around', ['tour', 'ls', 'open <name>', 'ask <question>', 'about', 'skills', 'projects', 'contact']],
    ['Play', ['say <words>', 'show <shape>', 'puzzle', 'theme <name>', 'pulse']],
    ['Reach me', ['hire', 'email']],
];

const REASONS = {
    'A full-time role': "I'd like to talk to you about a full-time role.",
    'A freelance project': "I have a freelance project I'd like to talk about.",
    'Just saying hi': 'I had a look around your portfolio and wanted to say hi.',
};

const TOUR = [
    { id: 'hero', text: () => "I'm Abhash, a full stack developer and AI enthusiast. Five stops, about a minute." },
    { id: 'about', text: () => 'I started without a PC or a laptop. I learned Python, JavaScript and HTML, moved into AI and machine learning, and built projects with teams.' },
    {
        id: 'skills',
        text: () => {
            const best = [...document.querySelectorAll('.skill')]
                .sort((a, b) => b.dataset.level - a.dataset.level)
                .slice(0, 3)
                .map((skill) => {
                    const [name, count] = skill.querySelectorAll('span');
                    return `${name.textContent} (${count.textContent})`;
                });
            return `Most used in my projects: ${best.join(', ')}. Tap a skill to see them.`;
        },
    },
    { id: 'projects', text: () => 'My main project is a chess app with a Stockfish opponent. I also built mysync, which syncs folders over your local network.', more: ['puzzle', 'open mysync'] },
    { id: 'contact', text: () => "That's the tour. Email is the quickest way to reach me.", more: ['hire', 'email', 'ls'] },
];

// Edits needed to turn one word into another; swapped neighbours count as one
function distance(a, b) {
    const d = Array.from({ length: a.length + 1 }, (_, i) => [i, ...Array(b.length).fill(0)]);
    for (let j = 1; j <= b.length; j++) d[0][j] = j;
    for (let i = 1; i <= a.length; i++) {
        for (let j = 1; j <= b.length; j++) {
            d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
            if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) d[i][j] = Math.min(d[i][j], d[i - 2][j - 2] + 1);
        }
    }
    return d[a.length][b.length];
}

function closest(word, names) {
    let best = null;
    let limit = word.length <= 3 ? 2 : 3;
    for (const name of names) {
        const score = distance(word, name.toLowerCase());
        if (score < limit) [best, limit] = [name, score];
    }
    return best;
}

export function initTerminal(page) {
    const panel = document.getElementById('terminal');
    const log = document.getElementById('termLog');
    const chips = document.getElementById('termChips');
    const form = document.getElementById('termForm');
    const input = document.getElementById('termInput');
    const label = form.querySelector('label');
    const toggle = document.getElementById('termToggle');
    const prompt = label.textContent;
    const touch = matchMedia('(pointer: coarse)');
    const history = [];
    let cursor = 0;
    let greeted = false;
    let question = null; // what `hire` is waiting to hear
    let tourAt = -1;
    let turn = 0;
    let known = []; // repository names, once fetched

    /* ---------- Output ---------- */

    function add(node, into = log) {
        into.append(node);
        log.scrollTop = log.scrollHeight;
        return node;
    }

    function print(text, kind = '', into = log) {
        const line = document.createElement('div');
        line.textContent = text;
        line.className = kind;
        return add(line, into);
    }

    function button(text, className, onClick) {
        const node = document.createElement('button');
        node.type = 'button';
        node.className = className;
        node.textContent = text;
        node.addEventListener('click', onClick);
        return node;
    }

    // A tappable line: runs its command, or puts it in the prompt if it needs more words
    function row(cells, command, kind, into) {
        const node = button('', `row ${kind}`, () => {
            if (question) ask(null);
            if (command.endsWith(' ')) {
                input.value = command;
                input.focus({ preventScroll: true });
            } else {
                run(command);
            }
        });
        for (const cell of cells) {
            const span = document.createElement('span');
            span.textContent = cell;
            node.append(span);
        }
        return add(node, into);
    }

    function link(text, href, into) {
        const node = document.createElement('a');
        node.textContent = text;
        node.href = href;
        node.target = '_blank';
        node.rel = 'noopener';
        node.className = 'act';
        return add(node, into);
    }

    // Long output reads from its first line, not its last
    const reveal = (node) => { log.scrollTop = node.offsetTop - log.offsetTop - 8; };

    function suggest(list = STARTERS) {
        const all = tourAt >= 0 && !question && !list.includes('next') ? ['next', ...list] : list;
        chips.textContent = '';
        for (const text of all) {
            chips.append(button(text, '', () => {
                run(text);
                if (!touch.matches && !panel.hidden) input.focus({ preventScroll: true });
            }));
        }
        chips.scrollLeft = 0;
    }

    function setOpen(open) {
        panel.hidden = !open;
        toggle.setAttribute('aria-expanded', String(open));
        if (!open) {
            page.onClose();
            toggle.focus({ preventScroll: true });
            return;
        }
        if (!greeted) {
            greeted = true;
            print(BANNER, 'art');
            print("Online. Tap a suggestion below, or type 'help'.");
            suggest();
        }
        // On phones the keyboard would cover the suggestions, so wait to be asked
        (touch.matches ? panel : input).focus({ preventScroll: true });
    }

    /* ---------- Projects ---------- */

    async function repositories() {
        const repos = (await getRepos()).filter(isShown);
        known = repos.map((repo) => repo.name);
        return repos;
    }

    function githubDown(into) {
        print("GitHub didn't answer. Try again in a few minutes.", 'error', into);
        link('See my repositories on GitHub', 'https://github.com/Abhash157?tab=repositories', into);
    }

    async function list() {
        const block = add(document.createElement('div'));
        const head = print('Asking GitHub…', '', block);
        try {
            const repos = await repositories();
            head.textContent = `${repos.length} repositories, newest first. Tap one, or type open <name>.`;
            for (const repo of repos) {
                row([repo.name, repo.language ?? '', timeAgo(repo.pushed)], `open ${repo.name}`, 'repo', block);
            }
            reveal(head);
            return [...repos.slice(0, 2).map((repo) => `open ${repo.name}`), 'tour'];
        } catch {
            head.remove();
            githubDown(block);
            return undefined;
        }
    }

    async function read([wanted]) {
        if (!wanted) return list();
        const block = add(document.createElement('div'));
        try {
            const repos = await repositories();
            const key = wanted.toLowerCase() === 'chess' ? 'chessweb' : wanted.toLowerCase();
            const starting = repos.filter((repo) => repo.name.toLowerCase().startsWith(key));
            const repo = repos.find((r) => r.name.toLowerCase() === key) ?? (starting.length === 1 ? starting[0] : null);
            if (!repo) {
                const near = closest(key, known);
                print(`I have no repository called '${wanted}'.${near ? ` Did you mean ${near}?` : ''}`, 'error', block);
                return near ? [`open ${near}`, 'ls'] : ['ls'];
            }

            const head = print(repo.name, 'head', block);
            print([repo.language, `updated ${timeAgo(repo.pushed)}`].filter(Boolean).join(', '), 'dim', block);
            if (describe(repo)) print(describe(repo), '', block);
            const waiting = print('Reading the README…', 'dim', block);
            const { lines, more } = readmeLines(await getReadme(repo.name));
            waiting.remove();
            // A title that only repeats the name printed above adds nothing
            if (lines[0]?.text.toLowerCase() === repo.name.toLowerCase()) {
                lines.shift();
                while (lines.length && !lines[0].text.trim()) lines.shift();
            }
            if (lines.length) {
                print('', '', block);
                for (const line of lines) print(line.text, line.kind, block);
                if (more) print('…', 'dim', block);
            } else {
                print('No README yet.', 'dim', block);
            }
            link('Read it on GitHub', repo.url, block);
            reveal(head);

            const next = repos[(repos.indexOf(repo) + 1) % repos.length];
            return repo.name.toLowerCase() === 'chessweb'
                ? ['puzzle', 'chess', 'ls', 'hire']
                : [`open ${next.name}`, 'ls', 'hire'];
        } catch {
            githubDown(block);
            return undefined;
        }
    }

    /* ---------- Ask ---------- */

    function answers(found, block) {
        if (!found.length) print('Nothing of mine matches that. Try other words, or ls.', 'dim', block);
        for (const { name, about } of found) {
            row([name], `open ${name}`, 'repo found', block);
            if (about) print(about, 'dim', block);
        }
    }

    async function meaning(question, block) {
        const waiting = print('Loading the model…', 'dim', block);
        try {
            const found = await searchMeaning(question, (text) => { waiting.textContent = text; });
            waiting.textContent = 'Closest in meaning:';
            answers(found, block);
        } catch (error) {
            console.warn('Meaning search unavailable:', error);
            waiting.textContent = "The model didn't load. Word matching still works.";
            waiting.className = 'error';
        }
        log.scrollTop = log.scrollHeight;
    }

    async function findProjects(args) {
        const question = args.join(' ').slice(0, 200);
        if (!question) {
            print('Ask about my work, like: ask anything that runs on a phone?');
            return ['ask maps', 'ask phone apps', 'ask chess'];
        }
        const block = add(document.createElement('div'));
        if (modelReady()) {
            await meaning(question, block);
        } else {
            try {
                const found = await searchWords(question);
                print('Projects that mention it:', 'dim', block);
                answers(found, block);
                const deeper = button('Search by meaning instead (loads about 30 MB once)', 'act', () => {
                    deeper.remove();
                    meaning(question, block);
                });
                add(deeper, block);
            } catch {
                githubDown(block);
            }
        }
        return ['ls', 'hire'];
    }

    /* ---------- Tour ---------- */

    function visit(stop) {
        const { id, text, more = [] } = TOUR[stop];
        const last = stop === TOUR.length - 1;
        tourAt = last ? -1 : stop;
        page.visit(id);
        print(`${text()}  (${stop + 1} of ${TOUR.length})`);
        return last ? more : ['next', ...more, 'stop'];
    }

    /* ---------- Hire: two questions, then a draft ---------- */

    function ask(next) {
        question = next;
        label.textContent = next ? (next.step === 'name' ? 'your name:' : 'about:') : prompt;
    }

    function answer(text) {
        print(`> ${text}`, 'said');
        if (/^(cancel|stop|exit)$/i.test(text)) {
            ask(null);
            print('Cancelled. Nothing was drafted or sent.');
            return suggest();
        }
        if (question.step === 'name') {
            const name = text.slice(0, 60);
            ask({ step: 'about', name });
            print(`Good to meet you, ${name}. What do you have in mind? Pick one or type your own.`);
            return suggest([...Object.keys(REASONS), 'cancel']);
        }

        const { name } = question;
        const line = Object.hasOwn(REASONS, text) ? REASONS[text] : `I'd like to talk about this: ${text.slice(0, 300)}`;
        const subject = `Hello from ${name}`;
        const body = `Hi Abhash,\n\nI'm ${name}. ${line}\n\n${name}`;
        ask(null);

        const block = add(document.createElement('div'));
        const head = print("Here's your draft:", 'head', block);
        print(`To: ${page.email}\nSubject: ${subject}\n\n${body}\n`, 'dim', block);
        const urls = composeUrls(page.email, subject, body);
        const ways = [['Open in Gmail', 'gmail'], ['Open in Outlook', 'outlook'], ['Email app', 'app']];
        // Phones nearly always have an email app, so it goes first there
        if (touch.matches) ways.unshift(ways.pop());
        for (const [text, way] of ways) {
            const node = link(text, urls[way], block);
            if (way !== 'app') continue;
            node.removeAttribute('target');
            node.addEventListener('click', () => {
                print('If nothing opened, there is no email app set up here. Use Gmail or Outlook instead.', 'dim', block);
            }, { once: true });
        }
        add(button('Copy message', 'act', async () => {
            try {
                await navigator.clipboard.writeText(`To: ${page.email}\nSubject: ${subject}\n\n${body}`);
                print('Copied.', '', block);
            } catch {
                print("Your browser didn't allow copying. Select the text above instead.", 'error', block);
            }
        }), block);
        reveal(head);
        return suggest(['tour', 'ls', 'puzzle']);
    }

    /* ---------- Commands ---------- */

    const hidden = (run) => ({ about: '', run });
    const command = (about, run) => ({ about, run });

    function help() {
        const block = add(document.createElement('div'));
        let first = null;
        for (const [title, usages] of HELP) {
            const head = print(title, 'head', block);
            first ??= head;
            for (const usage of usages) {
                const name = usage.split(' ')[0];
                row([usage, commands[name].about], usage.includes('<') ? `${name} ` : name, 'help', block);
            }
        }
        print('Also: github, chess, date, clear, exit', 'dim', block);
        reveal(first);
    }

    const commands = {
        help: command('list commands', help),
        tour: command('one-minute walkthrough', () => visit(0)),
        ls: command('my repositories', list),
        open: command('read a project', read),
        ask: command('search my projects', findProjects),
        about: command('who built this', () => {
            page.visit('about');
            print('Abhash Limbu, full stack developer and AI enthusiast.\nStarted learning to code without a PC or a laptop.');
            return ['skills', 'tour', 'ls'];
        }),
        skills: command('what I build with', () => {
            page.visit('skills');
            print([...document.querySelectorAll('.skill')]
                .map((skill) => {
                    const [name, level] = skill.querySelectorAll('span');
                    const filled = Math.round(skill.dataset.level / 10);
                    return `${name.textContent.padEnd(15)}${'█'.repeat(filled)}${'░'.repeat(10 - filled)} ${level.textContent}`;
                })
                .join('\n'));
            return ['projects', 'ls', 'hire'];
        }),
        projects: command('jump to my work', () => {
            page.visit('projects');
            print("Chess: web chess against a Stockfish AI, online, or two players on one device.\nType 'ls' for everything else.");
            return ['puzzle', 'ls', 'chess'];
        }),
        contact: command('how to reach me', () => {
            page.visit('contact');
            print(`Email     ${page.email}\nGitHub    github.com/Abhash157\nLinkedIn  linkedin.com/in/abhash-limbu-a33872281`);
            return ['hire', 'email'];
        }),
        say: command('spell it in particles', (args) => {
            const words = args.join(' ').slice(0, 28);
            if (!words) {
                print('Type say and a few words, like: say hello');
                return ['say hello', 'say limbu'];
            }
            if (page.say(words)) print(`Spelling "${words}". Scroll to go back.`);
            else print("This browser can't draw the hologram, so there's nothing to spell with.", 'error');
            return ['say hello', 'show knight', 'puzzle'];
        }),
        show: command('reshape the hologram', ([name = '']) => {
            const shape = name.toLowerCase();
            const all = Object.keys(SHAPES).map((key) => `show ${key}`);
            if (!Object.hasOwn(SHAPES, shape)) {
                print(`Try: show ${Object.keys(SHAPES).join(' | ')}`);
                return all;
            }
            page.showShape(SHAPES[shape]);
            print(`Projecting ${shape}.`);
            return [...all.filter((item) => item !== `show ${shape}`), 'say hello'];
        }),
        puzzle: command("find Morphy's mate", () => {
            print('Paris, 1858. You are Morphy, playing White. Checkmate in two moves.\nTap a piece and then a square, or type a move such as bf6.');
            page.puzzle.start((text, kind, ideas) => {
                print(text, kind);
                if (ideas) suggest(ideas);
            });
            return ['hint'];
        }),
        theme: command('change the colours', ([name = '']) => {
            const theme = name.toLowerCase();
            const all = Object.keys(page.themes).map((key) => `theme ${key}`);
            if (!Object.hasOwn(page.themes, theme)) {
                print(`Try: theme ${Object.keys(page.themes).join(' | ')}`);
                return all;
            }
            page.setTheme(theme);
            print(`Colours set to ${theme}.`);
            return all.filter((item) => item !== `theme ${theme}`);
        }),
        pulse: command('send a shockwave', () => {
            page.pulse();
            print('Pulse sent.');
        }),
        hire: command('draft me an email', () => {
            tourAt = -1;
            ask({ step: 'name' });
            print("Happy to. Two quick questions, then I'll draft the email.\nWhat's your name, or your company's?");
            return ['cancel'];
        }),
        email: command('copy my address', async () => {
            print(await page.copyEmail() ? 'Email address copied.' : page.email);
            return ['hire'];
        }),
        github: command('latest code activity', async () => {
            const block = add(document.createElement('div'));
            const waiting = print('Asking GitHub…', '', block);
            try {
                const repos = (await repositories()).slice(0, 5);
                waiting.textContent = repos.map((repo) => `${repo.name.padEnd(22)} ${timeAgo(repo.pushed)}`).join('\n');
            } catch {
                waiting.remove();
                githubDown(block);
            }
            return ['ls'];
        }),
        chess: command('play my chess app', () => {
            window.open('https://abhashlimbu.com.np/ChessWeb/', '_blank', 'noopener');
            print('Opening the board in a new tab.');
            return ['puzzle'];
        }),
        date: command('your local time', () => { print(new Date().toLocaleString()); }),
        clear: command('wipe the screen', () => { log.textContent = ''; }),
        exit: command('close the terminal', () => setOpen(false)),

        next: hidden(() => {
            if (tourAt < 0) {
                print("No tour is running. Type 'tour' to start one.");
                return ['tour'];
            }
            return visit(tourAt + 1);
        }),
        stop: hidden(() => {
            const touring = tourAt >= 0;
            tourAt = -1;
            page.release();
            print(touring ? 'Tour ended.' : 'Back to the page.');
        }),
        hint: hidden(() => {
            if (page.puzzle.active) {
                page.puzzle.hint();
                return ['hint'];
            }
            print("Start a puzzle first: type 'puzzle'.");
            return ['puzzle'];
        }),
        repos: hidden(list),
        home: hidden(() => page.visit('hero')),
        work: hidden(() => commands.projects.run([])),
        hi: hidden(() => { print('Hello! Tap a suggestion below to look around.'); }),
        hello: hidden(() => commands.hi.run([])),
        hey: hidden(() => commands.hi.run([])),
        cv: hidden(() => {
            // The contact section's link is unhidden once cv.pdf is added
            if (document.getElementById('cvLink').hidden) {
                print("There's no CV here yet, but I can draft an email asking for one.");
            } else {
                link('Open my CV (PDF)', 'cv.pdf', add(document.createElement('div')));
            }
            return ['hire'];
        }),
        resume: hidden(() => commands.cv.run([])),
        sudo: hidden(() => { print('Nice try. You are still a visitor.', 'error'); }),
    };
    const listed = () => Object.keys(commands).filter((name) => commands[name].about);

    async function run(text) {
        if (question) return answer(text);
        const mine = ++turn;
        print(`$ ${text}`, 'said');
        // During a puzzle, anything that reads as a chess move is one
        if (page.puzzle.active && page.puzzle.attempt(text)) return;

        const [word, ...args] = text.split(/\s+/);
        const name = word.toLowerCase();
        if (name === 'cd' && Object.hasOwn(SECTIONS, args[0]?.toLowerCase() ?? '')) return page.visit(SECTIONS[args[0].toLowerCase()]);
        if (!Object.hasOwn(commands, name)) {
            const near = closest(name, [...listed(), 'next', 'stop', 'hint']);
            print(near ? `I don't know '${word}'. Did you mean ${near}?` : `I don't know '${word}'. Tap a suggestion, or type 'help'.`, 'error');
            return suggest(near ? [[near, ...args].join(' '), 'help'] : STARTERS);
        }

        // Projections need room on small screens
        if (PROJECTIONS.has(name)) tourAt = -1;
        panel.classList.toggle('compact', PROJECTIONS.has(name) || name === 'tour' || (name === 'next' && tourAt >= 0));
        if (PROJECTIONS.has(name) && touch.matches) input.blur(); // drop the keyboard

        const ideas = await commands[name].run(args);
        // A slower command must not overwrite the suggestions of a newer one
        if (mine === turn) suggest(Array.isArray(ideas) ? ideas : undefined);
    }

    /* ---------- Input ---------- */

    form.addEventListener('submit', (e) => {
        e.preventDefault();
        const text = input.value.trim();
        input.value = '';
        if (!text) {
            if (tourAt >= 0 && !question) run('next');
            return;
        }
        if (!question) {
            history.push(text);
            cursor = history.length;
        }
        run(text);
    });

    function completions(value) {
        const [head, arg] = value.toLowerCase().split(/\s+/);
        if (arg === undefined) return listed().filter((name) => name.startsWith(head));
        const options = { open: known, show: Object.keys(SHAPES), theme: Object.keys(page.themes) };
        if (!Object.hasOwn(options, head)) return [];
        return options[head].filter((item) => item.toLowerCase().startsWith(arg)).map((item) => `${head} ${item}`);
    }

    input.addEventListener('keydown', (e) => {
        if (e.key === 'ArrowUp' || e.key === 'ArrowDown') {
            e.preventDefault();
            cursor = Math.max(0, Math.min(history.length, cursor + (e.key === 'ArrowUp' ? -1 : 1)));
            input.value = history[cursor] ?? '';
        } else if (e.key === 'Tab' && !e.shiftKey && input.value.trim() && !question) {
            const matches = completions(input.value);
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

// Writes generated files to the `data` branch, which the site reads directly.
// Nothing lands on main, so a refresh never redeploys the site.
import { execFileSync } from 'node:child_process';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { basename, join } from 'node:path';

const BOT = ['-c', 'user.name=github-actions[bot]', '-c', 'user.email=41898282+github-actions[bot]@users.noreply.github.com'];

const git = (cwd, ...args) => execFileSync('git', args, { cwd, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] });

// A spare working tree holding the data branch, or an empty one the first time
function checkout(repo) {
    const exists = git(repo, 'ls-remote', '--heads', 'origin', 'data').trim() !== '';
    const dir = mkdtempSync(join(tmpdir(), 'data-'));
    let scratch = null;
    if (exists) {
        git(repo, 'fetch', '--quiet', 'origin', 'data');
        git(repo, 'worktree', 'add', '--quiet', '--detach', dir, 'FETCH_HEAD');
    } else {
        git(repo, 'worktree', 'add', '--quiet', '--detach', dir, 'HEAD');
        scratch = `new-${basename(dir)}`;
        git(dir, 'checkout', '--quiet', '--orphan', scratch);
        git(dir, 'rm', '-rfq', '.');
    }
    const remove = () => {
        git(repo, 'worktree', 'remove', '--force', dir);
        rmSync(dir, { recursive: true, force: true });
        if (scratch) {
            try { git(repo, 'branch', '-D', scratch); } catch { /* nothing was committed */ }
        }
    };
    return { dir, remove };
}

// Runs `change(dir)` on a fresh copy and pushes what it wrote. If another run
// pushed first, it starts again from the new copy
export function publish(message, change, { repo = process.cwd(), attempts = 3 } = {}) {
    for (let attempt = 1; ; attempt++) {
        const { dir, remove } = checkout(repo);
        try {
            const result = change(dir);
            git(dir, 'add', '-A');
            if (git(dir, 'status', '--porcelain').trim()) {
                git(dir, ...BOT, 'commit', '--quiet', '-m', message);
                try {
                    git(dir, 'push', '--quiet', 'origin', 'HEAD:refs/heads/data');
                } catch (error) {
                    if (attempt >= attempts) throw error;
                    continue;
                }
            }
            return result;
        } finally {
            remove();
        }
    }
}

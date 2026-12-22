// Markdown to terminal lines: just enough to read a README as plain text

const clean = (line) => line
    .replace(/\*\*|__|`/g, '')
    .replace(/(^|\s)\*(\S[^*]*?)\*(?=\s|[.,:;!?]|$)/g, '$1$2');

export function readmeLines(markdown, limit = 26) {
    const source = markdown
        .replace(/\r/g, '')
        .replace(/<!--[\s\S]*?-->/g, '')
        .replace(/!\[[^\]]*\]\([^)]*\)/g, '')         // images and badges
        .replace(/\[\s*\]\([^)]*\)/g, '')              // links left empty by removed badges
        .replace(/\[([^\]]+)\]\([^)]*\)/g, '$1')
        .replace(/<\/?[a-zA-Z][^>\n]*>/g, '');

    const lines = [];
    let code = false;
    for (const raw of source.split('\n')) {
        if (/^\s*(```|~~~)/.test(raw)) {
            code = !code;
            continue;
        }
        if (code) {
            lines.push({ text: `  ${raw}`, kind: 'code' });
            continue;
        }
        if (/^\s*\|?[\s|:-]*-{3,}[\s|:-]*$/.test(raw) || /^\s*[*_]{3,}\s*$/.test(raw)) continue; // rules
        const unquoted = raw.replace(/^\s*(>\s?)+/, '');
        const heading = unquoted.match(/^\s*#{1,6}\s+(.*?)\s*#*$/);
        const text = heading
            ? clean(heading[1])
            : clean(unquoted)
                .replace(/^(\s*)[-*+]\s+/, '$1• ')
                .replace(/^\s*\|\s*|\s*\|\s*$/g, '')
                .replace(/\s*\|\s*/g, '   ')
                .trimEnd();
        if (!text.trim() && !lines.at(-1)?.text.trim()) continue; // one blank line at most
        lines.push({ text, kind: heading ? 'head' : '' });
    }

    const shown = lines.slice(0, limit);
    while (shown.length && !shown.at(-1).text.trim()) shown.pop();
    return { lines: shown, more: lines.length > limit };
}

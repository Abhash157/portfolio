// A link ending in ?say=Acme greets Acme. Anyone can write such a link, so the
// words are always a "Hi", kept short, and stripped to what a name needs (no
// dots, so it can't advertise an address)
export function greetingFrom(search) {
    const name = (new URLSearchParams(search).get('say') ?? '')
        .replace(/[^\p{L}\p{M}\p{N} &'-]/gu, ' ')
        .replace(/\s+/g, ' ')
        .trim()
        .replace(/^hi\b\s*/i, '')
        .slice(0, 20)
        .trim();
    return name ? `Hi ${name}` : '';
}

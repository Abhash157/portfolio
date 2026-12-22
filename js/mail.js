// Ways to write to an address. A mailto: link does nothing on a computer with no
// email app set up, so webmail compose pages are offered beside it
export function composeUrls(to, subject, body) {
    const q = encodeURIComponent;
    return {
        gmail: `https://mail.google.com/mail/?view=cm&fs=1&to=${q(to)}&su=${q(subject)}&body=${q(body)}`,
        outlook: `https://outlook.live.com/mail/0/deeplink/compose?to=${q(to)}&subject=${q(subject)}&body=${q(body)}`,
        app: `mailto:${to}?subject=${q(subject)}&body=${q(body)}`,
    };
}

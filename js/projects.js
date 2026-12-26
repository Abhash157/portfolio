// What the site says about repositories, shared by the page, the terminal and the data scripts

// Not projects: experiments, profile files and empty repositories
export const HIDDEN = new Set(['test', 'abhash157', 'abhash157.github.io', 'school-app-releases']);

// Used when a repository has no description on GitHub
const DESCRIPTIONS = {
    bato: 'A bus tracker for Kathmandu: routes, stops and buses on a map, with a Node.js and PostgreSQL back end.',
    marketplace: 'A startup marketplace with mentors, wallets and analytics, built with React, NestJS and Prisma.',
    'expo-app': 'A daily mental workout app, built with Expo and React Native.',
    agent: 'A desktop agent that reads the screen with OCR and drives the mouse and keyboard to carry out tasks.',
};

export const describe = (repo) => repo.description || DESCRIPTIONS[repo.name.toLowerCase()] || '';

export const isShown = (repo) => !repo.fork && !HIDDEN.has(repo.name.toLowerCase());

/**
 * "Developed by" credits — the single source shown in the splash screen, main menu,
 * pause menu, About/Credits screen and docs. Edit here, then rebuild.
 */
export const credits = {
  developer: 'Parth Joshi',
  role: 'SAP MM enthusiast',
  institution: 'Independent Project',
  guide: '',
  year: 2026,
  github: 'https://github.com/Arjuna797/factory-tycoon-p2p',
  githubUser: 'Arjuna797',
  linkedin: '',
  builtWith: 'React, Three.js (React Three Fiber), TypeScript — built with AI assistance (Claude Code)',
} as const;

export const disclaimer =
  'Factory Tycoon: P2P Edition is an independent educational project. It is not affiliated with, endorsed by or sponsored by SAP SE. SAP, S/4HANA and other SAP product names are trademarks of SAP SE. All companies, people, prices and data in the game are fictional, and SAP processes and accounting entries are simplified for learning — real configurations vary by company.';

export const developedByLine = `Developed by ${credits.developer} · ${credits.institution}`;

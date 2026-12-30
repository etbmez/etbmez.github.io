const P = {
  home:'M3 11l9-8 9 8M5 10v10h14V10M10 20v-6h4v6',
  site:'M3 18h18M5 18v-3a7 7 0 0114 0v3M10 8V5h4v3',
  users:'M9 11a4 4 0 100-8 4 4 0 000 8zM2 21a7 7 0 0114 0M17 4a4 4 0 010 7M18 14a7 7 0 014 7',
  check:'M5 4h14v17H5zM9 4V2h6v2M8 13l3 3 5-6',
  money:'M4 6c0-4 16-4 16 0s-16 4-16 0v12c0 4 16 4 16 0V6M4 12c0 4 16 4 16 0',
  meal:'M7 3v18M4 3v5a3 3 0 006 0V3M17 21V3c-3 2-4 6-3 10h3',
  wallet:'M3 6h15v3M3 6v14h18V9H3M16 14h2',
  chart:'M4 21V11M10 21V4M16 21v-7M22 21H2',
  log:'M12 7v5l3 3M12 21a9 9 0 100-18 9 9 0 000 18z',
  gear:'M12 15a3 3 0 100-6 3 3 0 000 6zM12 2v3M12 19v3M2 12h3M19 12h3M5 5l2 2M17 17l2 2M19 5l-2 2M7 17l-2 2',
  safe:'M3 4h18v15H3zM12 15.5a4 4 0 100-8 4 4 0 000 8zM12 11.5h.01M6 19v2M18 19v2',
  menu:'M4 6h16M4 12h16M4 18h16',
  plus:'M12 5v14M5 12h14'
};
export const icon = n => `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${P[n]}"/></svg>`;

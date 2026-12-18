const paths = {
  grid:'M3 3h7v7H3zM14 3h7v7h-7zM3 14h7v7H3zM14 14h7v7h-7z',
  team:'M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2M9 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8M17 4a4 4 0 0 1 0 7.6M22 21v-2a4 4 0 0 0-3-3.87',
  cpu:'M5 5h14v14H5zM9 9h6v6H9zM9 2v3m6-3v3m-6 14v3m6-3v3M2 9h3m-3 6h3m14-6h3m-3 6h3',
  box:'m12 2 9 5v10l-9 5-9-5V7zM3 7l9 5 9-5M12 12v10M7.5 4.5l9 5',
  award:'M12 15a6.5 6.5 0 1 0 0-13 6.5 6.5 0 1 0 0 13M8 14 6 22l6-3 6 3-2-8',
  chart:'M3 3v18h18M8 16v-5m5 5V5m5 11V8',
  wallet:'M20 9V7H5a2 2 0 0 1 0-4h13v4M3 5v13a2 2 0 0 0 2 2h15v-5m1-4h-5a2 2 0 0 0 0 4h5z',
  trend:'M2 18l7-7 4 4 9-10m-7 0h7v7',
  pie:'M10 3a9 9 0 1 0 11 11H10zM14 2a9 9 0 0 1 8 8h-8z',
  calendar:'M5 5h14q2 0 2 2v12q0 2-2 2H5q-2 0-2-2V7q0-2 2-2M7 3v4m10-4v4M3 11h18',
  pause:'M8 5v14m8-14v14',play:'M7 5v14l11-7z',fast:'M3 6v12l9-6zM12 6v12l9-6z',
  bell:'M5 10a7 7 0 0 1 14 0q0 5 2 7H3q2-2 2-7m5 10q2 3 4 0',
  save:'M5 3h11l5 5v11q0 2-2 2H5q-2 0-2-2V5q0-2 2-2M7 3v6h9V3M7 21v-8h10v8',
  settings:'M10 2h4l.6 2.5 2 .9 2.4-1.2 2.3 3.6-2 1.9.2 2.3-.2 2.3 2 1.9-2.3 3.6-2.4-1.2-2 .9L14 22h-4l-.6-2.5-2-.9L5 19.8l-2.3-3.6 2-1.9-.2-2.3.2-2.3-2-1.9L5 4.2l2.4 1.2 2-.9zM15.4 12a3.4 3.4 0 1 0-6.8 0 3.4 3.4 0 1 0 6.8 0',
  arrow:'M4 12h16m-7-7 7 7-7 7',right:'m9 6 6 6-6 6',down:'m6 9 6 6 6-6',close:'M6 6l12 12M18 6 6 18',
  building:'M5 21V3h10v18M15 9h5v12M3 21h19M9 7h2M9 11h2M9 15h2',
  pen:'m4 15-1 6 6-1L21 8l-5-5zM13 6l5 5',
  check:'M4 12l5 5L20 6',menu:'M3 6h18M3 12h18M3 18h18',
  atom:'M14 10C4-1-3 6 8 16s17 3 6-6ZM10 10C20-1 27 6 16 16S-1 20 10 10ZM12 12h.1',
  code:'m7 7-5 5 5 5m10-10 5 5-5 5M14 4l-4 16',data:'M3 6c0-5 18-5 18 0S3 11 3 6v12c0 5 18 5 18 0V6M3 12c0 5 18 5 18 0',
  chat:'M21 11a9 9 0 0 1-12 8.5L3 21l1.4-5A9 9 0 1 1 21 11M8 11h8',
  help:'M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0M9 9a3 3 0 1 1 5 2l-2 2v1m0 3h.01',
  triangle:'M2 20 12 3l10 17H2Zm6 0 7-12',helix:'M3 5c10 0 8 14 18 14M3 19C13 19 11 5 21 5M3 12h18',prism:'m12 2 10 10-10 10L2 12zM7 7l10 10M7 17 17 7',orbit:'M20 12a8 8 0 1 1-16 0 8 8 0 1 1 16 0M2 17 22 7',player:'M2 21 12 3l10 18M8 21l4-7 4 7'
};
function icon(name, size=20) {
  return '<svg aria-hidden="true" class="icon '+name+'" width="'+size+'" height="'+size+'" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="'+paths[name]+'"/></svg>';
}

/**
 * Generic line icons (24x24, stroke) for skills that have no brand logo.
 * Hand-drawn simple shapes, no third-party code.
 */
export const SKILL_GLYPHS: Record<string, string> = {
  code: "M8 7l-5 5 5 5M16 7l5 5-5 5M14 4l-4 16",
  database: "M4 6c0-1.7 3.6-3 8-3s8 1.3 8 3-3.6 3-8 3-8-1.3-8-3zM4 6v12c0 1.7 3.6 3 8 3s8-1.3 8-3V6M4 12c0 1.7 3.6 3 8 3s8-1.3 8-3",
  algorithm: "M12 3v6M12 9l-6 6M12 9l6 6M4 15h4v5H4zM16 15h4v5h-4zM9.5 3h5v4h-5z",
  structure: "M12 3a2 2 0 100 4 2 2 0 000-4zM5 17a2 2 0 100 4 2 2 0 000-4zM19 17a2 2 0 100 4 2 2 0 000-4zM12 7v4M12 11H5v6M12 11h7v6",
  cube: "M12 3l8 4.5v9L12 21l-8-4.5v-9L12 3zM12 12l8-4.5M12 12v9M12 12L4 7.5",
  api: "M9 3v5M15 3v5M7 8h10v4a5 5 0 01-10 0V8zM12 17v4",
  bolt: "M13 2L4 14h7l-1 8 9-12h-7l1-8z",
  server: "M4 4h16v6H4zM4 14h16v6H4zM8 7h.01M8 17h.01",
  cloud: "M7 18a4 4 0 01-.5-8 6 6 0 0111.5 1.5A3.3 3.3 0 0117 18H7z",
  layers: "M12 3l9 5-9 5-9-5 9-5zM3 13l9 5 9-5M3 17.5l9 5 9-5",
  terminal: "M4 5h16v14H4zM7 10l3 2-3 2M12 15h5",
  shield: "M12 3l8 3v6c0 5-3.5 8-8 9-4.5-1-8-4-8-9V6l8-3zM9 12l2 2 4-4",
  web: "M12 3a9 9 0 100 18 9 9 0 000-18zM3 12h18M12 3c3 3 3 15 0 18M12 3c-3 3-3 15 0 18",
  test: "M9 3h6M10 3v6l-5 9a2 2 0 002 3h10a2 2 0 002-3l-5-9V3M8 15h8",
  gear: "M12 9a3 3 0 100 6 3 3 0 000-6zM12 2v3M12 19v3M2 12h3M19 12h3M5 5l2 2M17 17l2 2M5 19l2-2M17 7l2-2",
};

/** Skills whose name has no brand logo get a fitting glyph automatically. */
export const AUTO_GLYPH_BY_SLUG: Record<string, string> = {
  csharp: "code",
  sqlserver: "database",
  entityframework: "database",
  datastructures: "structure",
  algorithms: "algorithm",
  oop: "cube",
  apis: "api",
  api: "api",
  automation: "bolt",
  zohodevelopment: "cloud",
  azure: "cloud",
  openai: "bolt",
  visualstudiocode: "terminal",
  vscode: "terminal",
  matlab: "algorithm",
  testing: "test",
  security: "shield",
};

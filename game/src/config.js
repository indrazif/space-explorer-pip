// Tuning for Lanternfall: every number that shapes a run lives here.
export const VIEW = { width: 1280, height: 720 };

export const RULES = {
  maxDays: 60,
  secondsPerDay: 22,        // real seconds of in-system flight that make one day
  fuelMax: 100,
  hullMax: 100,
  warpFuelPerUnit: 0.15,    // fuel burned per map unit of warp
  warpUnitsPerDay: 95,      // map units covered per day of warp
  fuelPrice: 3,             // credits per unit of fuel at a station
  repairPrice: 2,           // credits per hull point
  dataPrice: 9,             // credits per data point sold
  fragmentsToPinpoint: 3,   // signal fragments that reveal the beacon system
};

export const SHIP = {
  thrust: 210,              // px/s² while burning
  turnRate: 3.4,            // rad/s
  maxSpeed: 520,
  burnPerSecond: 1.15,      // fuel per second of main engine
  dragPerSecond: 0.03,      // tiny drag so drift is visible but settles
  landSpeed: 120,           // must be slower than this to land
  landRange: 70,            // extra distance beyond the planet radius
};

export const SCAN = {
  speed: 900,               // pulse growth px/s
  range: 1400,
  cooldown: 2.2,
  fuelCost: 0.6,
};

export const GALAXY = {
  width: 2300,
  height: 1250,
  systems: 26,
  minGap: 190,
  relayCount: 4,
};

export const SYSTEM_SPACE = { radius: 2600 };

export const PALETTE = {
  hud: '#9fe8ff',
  hudDim: '#4f7d93',
  warn: '#ff6b5a',
  gold: '#ffc857',
  fuel: '#ffb347',
  hull: '#6dffb0',
  data: '#c59bff',
  panel: 'rgba(8, 16, 30, 0.78)',
  panelEdge: 'rgba(120, 220, 255, 0.45)',
};

export const FONT = "'Segoe UI', 'DejaVu Sans', 'Helvetica Neue', Arial, sans-serif";
export const MONO = "'DejaVu Sans Mono', 'Consolas', 'Menlo', monospace";

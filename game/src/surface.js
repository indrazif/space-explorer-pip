// Touchdown: what the crew can do on a world or at its station, and what each choice costs.
import { RULES } from './config.js';
import { addLogEntry } from './discovery-log.js';
import { MODE, currentSystem, decodeRelay, endGame, checkEnd } from './game-state.js';

export function landOn(game, index) {
  const sys = currentSystem(game);
  const world = sys.worlds[index];
  game.landed = { index };
  game.mode = MODE.SURFACE;
  game.ship.vx = 0;
  game.ship.vy = 0;
  if (!world.visited) {
    world.visited = true;
    addLogEntry(game.log, game.day, `Touched down on ${world.name}.`, 'world');
  }
}

export function takeOff(game) {
  game.landed = null;
  game.mode = MODE.SPACE;
  game.ship.vx = Math.cos(game.ship.angle) * 120;
  game.ship.vy = Math.sin(game.ship.angle) * 120;
  checkEnd(game);
}

export function landedWorld(game) {
  if (!game.landed) return null;
  return currentSystem(game).worlds[game.landed.index];
}

/** The menu shown on the surface: each entry has a key, a label, a cost line and whether it can be done. */
export function surfaceActions(game) {
  const w = landedWorld(game);
  const acts = [];
  if (!w) return acts;
  if (w.beacon) acts.push({ id: 'relight', label: 'Relight the Lantern', cost: 'Ends the voyage', ok: true });
  if (w.relay && !w.beacon) acts.push({ id: 'decode', label: 'Decode relay fragment', cost: '+1 day', ok: !w.decoded });
  if (w.kind === 'ice') acts.push({ id: 'mine', label: `Mine ice into fuel (${w.deposit}u left)`, cost: '+1 day', ok: w.deposit > 0 && game.fuel < RULES.fuelMax });
  if (w.kind === 'gas') acts.push({ id: 'skim', label: `Skim cloud tops (${w.deposit}u left)`, cost: '+1 day, -12 hull', ok: w.deposit > 0 });
  if (w.scrap > 0 || w.kind === 'rock' || w.kind === 'lava') {
    acts.push({ id: 'salvage', label: `Salvage crystals (${w.scrap} cr)`, cost: w.kind === 'lava' ? '+1 day, -15 hull' : '+1 day', ok: w.scrap > 0 });
  }
  if (w.kind === 'ocean' || w.kind === 'jungle') acts.push({ id: 'survey', label: 'Field survey of the biosphere', cost: '+1 day', ok: !w.surveyed });
  if (w.station) {
    const need = Math.ceil(RULES.fuelMax - game.fuel);
    acts.push({ id: 'sell', label: `Sell ${game.data} data`, cost: `+${game.data * RULES.dataPrice} cr`, ok: game.data > 0 });
    acts.push({ id: 'refuel', label: `Buy fuel (${RULES.fuelPrice} cr/u)`, cost: `fill ${need}u`, ok: need > 0 && game.credits >= RULES.fuelPrice });
    acts.push({ id: 'repair', label: `Repair hull (${RULES.repairPrice} cr/pt)`, cost: `${Math.ceil(RULES.hullMax - game.hull)} pts`, ok: game.hull < RULES.hullMax && game.credits >= RULES.repairPrice });
  }
  acts.push({ id: 'launch', label: 'Lift off', cost: 'back to orbit', ok: true });
  return acts;
}

export function performAction(game, id) {
  const w = landedWorld(game);
  const act = surfaceActions(game).find((a) => a.id === id);
  if (!w || !act || !act.ok) return false;
  const day = () => { game.day += 1; };
  switch (id) {
    case 'relight':
      addLogEntry(game.log, game.day, 'The Oru-Veil Lantern burns again.', 'beacon');
      endGame(game, true, 'The Oru-Veil Lantern burns again. Lost ships can find their way home.');
      return true;
    case 'decode':
      day();
      decodeRelay(game, currentSystem(game), w);
      break;
    case 'mine': {
      const got = Math.min(w.deposit, Math.ceil(RULES.fuelMax - game.fuel));
      w.deposit -= got; game.fuel += got; day();
      addLogEntry(game.log, game.day, `Mined ${got}u fuel on ${w.name}.`, 'fuel');
      break;
    }
    case 'skim': {
      const got = Math.min(w.deposit, Math.ceil(RULES.fuelMax - game.fuel));
      w.deposit -= got; game.fuel += got; game.hull -= 12; day();
      addLogEntry(game.log, game.day, `Skimmed ${got}u from ${w.name}; hull buffeted.`, 'fuel');
      break;
    }
    case 'salvage':
      game.credits += w.scrap; day();
      if (w.kind === 'lava') game.hull -= 15;
      addLogEntry(game.log, game.day, `Salvaged ${w.scrap} cr of crystal on ${w.name}.`, 'trade');
      w.scrap = 0;
      break;
    case 'survey':
      w.surveyed = true; game.data += w.data + 2; day();
      addLogEntry(game.log, game.day, `Field survey of ${w.name}: +${w.data + 2} data.`, 'world');
      break;
    case 'sell': {
      const pay = game.data * RULES.dataPrice;
      game.credits += pay; game.dataSold += game.data;
      addLogEntry(game.log, game.day, `Sold ${game.data} data for ${pay} cr.`, 'trade');
      game.data = 0;
      break;
    }
    case 'refuel': {
      const units = Math.min(Math.ceil(RULES.fuelMax - game.fuel), Math.floor(game.credits / RULES.fuelPrice));
      game.fuel = Math.min(RULES.fuelMax, game.fuel + units); game.credits -= units * RULES.fuelPrice;
      addLogEntry(game.log, game.day, `Bought ${units}u fuel.`, 'trade');
      break;
    }
    case 'repair': {
      const pts = Math.min(Math.ceil(RULES.hullMax - game.hull), Math.floor(game.credits / RULES.repairPrice));
      game.hull = Math.min(RULES.hullMax, game.hull + pts); game.credits -= pts * RULES.repairPrice;
      addLogEntry(game.log, game.day, `Hull patched +${pts}.`, 'trade');
      break;
    }
    case 'launch':
      takeOff(game);
      return true;
    default:
      return false;
  }
  game.fuel = Math.min(RULES.fuelMax, game.fuel);
  checkEnd(game);
  return true;
}

// Estimated temperatures between placed sensors, by inverse distance weighting.
// Method ported from techmore/house-twin (MIT).
import { itemLevel } from './levels.js';

const POWER = 2.6;
const SOFTENING = .18;            // metres; stops the weight running away at a sensor
export const FIELD_REACH = 8;     // metres; farther than this from every sensor stays unknown
export const FIELD_MIN_SENSORS = 2; // one sample cannot describe a gradient

// Fresh, placed readings grouped by level. Levels with too few sensors are left out.
export function fieldLevels(plan, sensors) {
  const levels = new Map();
  for (const sensor of sensors) {
    const room = plan.rooms.find(room => room.id === sensor.placement?.room_id);
    const value = sensor.metrics?.temperature_f;
    if (!room || sensor.stale || !Number.isFinite(value)) continue;
    const id = itemLevel(room, plan);
    if (!levels.has(id)) levels.set(id, []);
    levels.get(id).push({x: sensor.placement.position[0], z: sensor.placement.position[1], value});
  }
  for (const [id, points] of levels) if (points.length < FIELD_MIN_SENSORS) levels.delete(id);
  return levels;
}

export function fieldAt(points, x, z) {
  let sum = 0, weights = 0;
  for (const point of points) {
    const distance = Math.hypot(x - point.x, z - point.z);
    if (distance > FIELD_REACH) continue;
    const weight = 1 / (distance + SOFTENING) ** POWER;
    sum += weight * point.value;
    weights += weight;
  }
  return weights ? sum / weights : null;
}

// Each legend band's color sits at the middle of its range and blends into the next.
const STOPS = [[68, 'cold'], [72.5, 'comfortable'], [76.5, 'warm'], [79, 'hot']];
export function fieldColor(value, bands) {
  if (value <= STOPS[0][0]) return [...bands.cold];
  for (let i = 1; i < STOPS.length; i++) {
    const [high, name] = STOPS[i], [low, previous] = STOPS[i - 1];
    if (value > high) continue;
    const mix = (value - low) / (high - low);
    return bands[previous].map((channel, c) => Math.round(channel + (bands[name][c] - channel) * mix));
  }
  return [...bands.hot];
}

// RGBA pixels over a [x, z, width, depth] rectangle; unknown points are transparent.
export function paintField(points, rect, columns, rows, bands) {
  const pixels = new Uint8Array(columns * rows * 4);
  for (let row = 0; row < rows; row++) for (let column = 0; column < columns; column++) {
    const value = fieldAt(points, rect[0] + (column + .5) / columns * rect[2], rect[1] + (row + .5) / rows * rect[3]);
    if (value === null) continue;
    pixels.set([...fieldColor(value, bands), 255], (row * columns + column) * 4);
  }
  return pixels;
}

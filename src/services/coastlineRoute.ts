import type { MultiPolygon, Polygon, Position } from 'geojson';

type RoutePoint = [latitude: number, longitude: number];

function contains([x, y]: Position, ring: Position[]) {
  let inside = false;
  for (let i = 1; i < ring.length; i++) {
    const [ax, ay] = ring[i - 1];
    const [bx, by] = ring[i];
    if ((ay > y) !== (by > y) && x < ax + (bx - ax) * (y - ay) / (by - ay)) inside = !inside;
  }
  return inside;
}

function cross([ax, ay]: Position, [bx, by]: Position, [cx, cy]: Position) {
  return (bx - ax) * (cy - ay) - (by - ay) * (cx - ax);
}

function intersects(a: Position, b: Position, c: Position, d: Position) {
  for (const axis of [0, 1]) {
    if (Math.max(a[axis], b[axis]) < Math.min(c[axis], d[axis])
        || Math.max(c[axis], d[axis]) < Math.min(a[axis], b[axis])) return false;
  }
  return cross(a, b, c) * cross(a, b, d) <= 0 && cross(c, d, a) * cross(c, d, b) <= 0;
}

export function staysOffMappedLand(path: RoutePoint[], coast: MultiPolygon | Polygon) {
  const points = path.map(([lat, lon]) => [lon, lat]);
  const ends = points.slice(1);
  const polygons = coast.type === 'Polygon' ? [coast.coordinates] : coast.coordinates;
  return !polygons.some(([exterior, ...holes]) => {
    if (points.some((point) => contains(point, exterior) && !holes.some((hole) => contains(point, hole)))) return true;
    return [exterior, ...holes].some((ring) => {
      for (let i = 1; i < ring.length; i++) {
        if (ends.some((point, j) => intersects(points[j], point, ring[i - 1], ring[i]))) return true;
      }
      return false;
    });
  });
}

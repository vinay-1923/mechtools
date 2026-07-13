import { distanceMeters } from '../geo';

describe('distanceMeters', () => {
  it('returns zero for identical points', () => {
    const point = { lat: 18.5204, lng: 73.8567 };
    expect(distanceMeters(point, point)).toBeCloseTo(0, 6);
  });

  it('computes a plausible straight-line distance between Pune and Mumbai (~120km)', () => {
    const pune = { lat: 18.5204, lng: 73.8567 };
    const mumbai = { lat: 19.076, lng: 72.8777 };
    const distance = distanceMeters(pune, mumbai);
    expect(distance).toBeGreaterThan(100_000);
    expect(distance).toBeLessThan(140_000);
  });

  it('is symmetric regardless of point order', () => {
    const a = { lat: 18.5204, lng: 73.8567 };
    const b = { lat: 19.076, lng: 72.8777 };
    expect(distanceMeters(a, b)).toBeCloseTo(distanceMeters(b, a), 6);
  });

  it('scales roughly linearly for small displacements along a line of longitude', () => {
    const base = { lat: 18.5, lng: 73.8 };
    const near = { lat: 18.501, lng: 73.8 }; // ~111m north
    const far = { lat: 18.502, lng: 73.8 }; // ~222m north
    const dNear = distanceMeters(base, near);
    const dFar = distanceMeters(base, far);
    expect(dFar).toBeGreaterThan(dNear * 1.8);
    expect(dFar).toBeLessThan(dNear * 2.2);
  });
});

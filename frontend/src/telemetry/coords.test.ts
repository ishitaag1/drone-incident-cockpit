import { describe, expect, it } from 'vitest';
import { finiteOr, validLatLon } from './coords';

describe('validLatLon', () => {
  it('accepts a normal position', () => {
    expect(validLatLon({ latitude: 18.5613, longitude: 73.6944 })).toEqual({ latitude: 18.5613, longitude: 73.6944 });
  });

  it.each([
    ['missing latitude', { longitude: 73.69 }],
    ['missing longitude', { latitude: 18.56 }],
    ['string latitude', { latitude: '18.56', longitude: 73.69 }],
    ['NaN', { latitude: Number.NaN, longitude: 73.69 }],
    ['Infinity', { latitude: 18.56, longitude: Number.POSITIVE_INFINITY }],
    ['latitude out of range', { latitude: 91, longitude: 73.69 }],
    ['longitude out of range', { latitude: 18.56, longitude: -181 }],
    ['null', null],
    ['undefined', undefined],
  ])('rejects %s', (_name, p) => {
    expect(validLatLon(p as never)).toBeNull();
  });
});

describe('finiteOr', () => {
  it('keeps finite numbers and replaces everything else', () => {
    expect(finiteOr(30, 0)).toBe(30);
    expect(finiteOr(undefined, 0)).toBe(0);
    expect(finiteOr(Number.NaN, 5)).toBe(5);
    expect(finiteOr('12', 0)).toBe(0);
  });
});

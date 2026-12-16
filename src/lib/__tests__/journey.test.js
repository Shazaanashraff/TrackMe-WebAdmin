import { describe, it, expect } from 'vitest';
import { journeyLabel, JOURNEY_HINT } from '../journey';

describe('journeyLabel', () => {
  it('names a Drop route', () => {
    expect(journeyLabel({ direction: 'DROP', pairedRouteId: 'CUST-P' })).toBe('Drop');
    expect(journeyLabel({ direction: 'DROP' })).toBe('Drop');
  });

  it('names a Pickup route only once it has its Drop', () => {
    expect(journeyLabel({ direction: 'PICKUP', pairedRouteId: 'CUST-D' })).toBe('Pickup');
  });

  it('says nothing for a single-route vehicle, which the backend still tags PICKUP', () => {
    expect(journeyLabel({ direction: 'PICKUP', pairedRouteId: '' })).toBeNull();
    expect(journeyLabel({ direction: 'PICKUP' })).toBeNull();
  });

  it('says nothing for missing or unknown data', () => {
    expect(journeyLabel(null)).toBeNull();
    expect(journeyLabel(undefined)).toBeNull();
    expect(journeyLabel({})).toBeNull();
    expect(journeyLabel({ direction: 'SIDEWAYS', pairedRouteId: 'x' })).toBeNull();
  });

  it('explains each journey in plain words', () => {
    expect(JOURNEY_HINT).toEqual({ Pickup: 'Home to school', Drop: 'School to home' });
  });
});

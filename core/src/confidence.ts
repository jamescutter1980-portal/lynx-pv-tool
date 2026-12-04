export type ConfidenceRating = 'indicative' | 'good' | 'strong';

export interface ConfidenceResult {
  points: number;
  earned: Array<'drawn' | 'orientation' | 'shading' | 'capex'>;
  rating: ConfidenceRating | null;
}

export function rateConfidence(input: {
  drawnGeometry: boolean;
  pitchAndOrientationSet: boolean;
  shadingFactorApplied: boolean;
  userCapexEntered: boolean;
  goodAt: number | null;
  strongAt: number | null;
}): ConfidenceResult {
  const earned: ConfidenceResult['earned'] = [];
  if (input.drawnGeometry) {
    earned.push('drawn');
  }
  if (input.pitchAndOrientationSet) {
    earned.push('orientation');
  }
  if (input.shadingFactorApplied) {
    earned.push('shading');
  }
  if (input.userCapexEntered) {
    earned.push('capex');
  }
  if (input.goodAt === null || input.strongAt === null) {
    return { points: earned.length, earned, rating: null };
  }
  if (earned.length >= input.strongAt) {
    return { points: earned.length, earned, rating: 'strong' };
  }
  if (earned.length >= input.goodAt) {
    return { points: earned.length, earned, rating: 'good' };
  }
  return { points: earned.length, earned, rating: 'indicative' };
}

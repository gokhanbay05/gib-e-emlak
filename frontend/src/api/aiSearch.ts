import type { PropertyRecord } from '../types';
import { apiRequest } from './client';

export interface AiCriterionChip {
  key: string;
  label: string;
  value: string;
}

export interface AiRecommendationItem {
  property: PropertyRecord;
  score: number;
  explanation: string;
  highlights: string[];
}

export function fetchAiPropertyRecommendations(
  prompt: string,
  excludedKeys: string[] = [],
): Promise<{
  engine: string;
  extracted_criteria?: AiCriterionChip[];
  is_exact_match?: boolean;
  message?: string | null;
  recommendations: AiRecommendationItem[];
}> {
  return apiRequest<{
    engine: string;
    extracted_criteria?: AiCriterionChip[];
    is_exact_match?: boolean;
    message?: string | null;
    recommendations: AiRecommendationItem[];
  }>('/api/properties/ai-recommend', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ prompt, excluded_keys: excludedKeys }),
  });
}

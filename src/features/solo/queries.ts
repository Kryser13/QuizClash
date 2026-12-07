import { soloApi } from '../../lib/solo';

export const categoryQuery = {
  queryKey: ['solo', 'categories'],
  queryFn: soloApi.categories,
  staleTime: 60_000,
};

export const historyQuery = { queryKey: ['solo', 'history'], queryFn: soloApi.history };

export function runKey(id: string) {
  return ['solo', 'run', id] as const;
}

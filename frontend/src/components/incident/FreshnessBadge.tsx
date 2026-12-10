import { FRESHNESS_LABEL, type Freshness } from '../../telemetry/freshness';

export function FreshnessBadge({ state, testId }: { state: Freshness; testId?: string }) {
  return (
    <span className={`pill freshness freshness-${state}`} data-testid={testId} data-freshness={state}>
      {FRESHNESS_LABEL[state]}
    </span>
  );
}

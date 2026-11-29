import type { ReactNode } from 'react';
import { Badge } from '../Badge';
import { Icon } from '../Icon';
import { InteractiveListItem } from '../InteractiveListItem';
import { bdsClass, resolveRetiredValue } from '../../utils';
import { STATUS_MAP } from '../../status';
import './StatusList.css';

export type StatusListStatus = 'complete' | 'in-progress' | 'not-started' | 'blocked' | 'on-hold' | 'failed';

/**
 * snake_case spellings and the valence word `negative` (ADR-033:131, :145),
 * honoured for one minor. A status often arrives straight from a database
 * column, so the alias catches what the compiler cannot.
 */
const RETIRED_STATUS: Record<string, StatusListStatus> = {
  in_progress: 'in-progress',
  not_started: 'not-started',
  on_hold: 'on-hold',
  negative: 'failed',
};

export interface StatusListItem {
  /** Stable identity for the row. */
  id: string;
  /** Row title. */
  title: string;
  /**
   * Optional description under the title. `ReactNode` so it can hold inline
   * content such as a `TextLink size="sm"`.
   */
  description?: ReactNode;
  /** The row's state. Each state gets its own icon, badge tone and badge label. */
  status: StatusListStatus;
  /**
   * Failure reason, shown under the description. Rendered only when `status`
   * is `failed`, in a `role="alert"` region so assistive technology announces it.
   */
  message?: ReactNode;
}

export interface StatusListProps {
  /** Rows in render order. */
  items: StatusListItem[];
  /** Extra class on the wrapping `<ul>`. */
  className?: string;
}

const MODIFIER: Record<StatusListStatus, string> = {
  complete: 'status-complete',
  'in-progress': 'status-in-progress',
  'not-started': 'status-not-started',
  blocked: 'status-blocked',
  'on-hold': 'status-on-hold',
  failed: 'status-failed',
};

/**
 * StatusList — a read-only list of tracked outputs, each shown as complete, in
 * progress, not started, blocked or failed. Rows are display-only `InteractiveListItem`s
 * (no click target, no strikethrough) with a status icon and a `Badge`. A failed
 * row can carry an `message` that is announced to assistive technology.
 *
 * Use it to read progress. For toggling completion use `Checklist` /
 * `ChecklistGroup`; for position in a linear flow use `ProgressStepper`.
 *
 * @example
 * ```tsx
 * <StatusList
 *   items={[
 *     { id: 'sitemap', title: 'Site Structure', status: 'complete' },
 *     { id: 'seo', title: 'SEO Metadata', status: 'failed', message: 'Agent run failed' },
 *   ]}
 * />
 * ```
 *
 * @summary Read-only status rows with icon, badge and error message
 */
export function StatusList({ items, className }: StatusListProps) {
  return (
    <ul role="list" className={bdsClass('bds-status-list', className)}>
      {items.map((item) => {
        const status = resolveRetiredValue('StatusList', 'status', item.status, RETIRED_STATUS) ?? item.status;
        const { icon, tone, label } = STATUS_MAP[status];
        const modifier = MODIFIER[status];
        const message = status === 'failed' ? item.message : undefined;
        const hasMessage = message !== undefined && message !== null && message !== '';
        const hasDescription =
          item.description !== undefined && item.description !== null && item.description !== '';

        return (
          <li key={item.id} className="bds-status-list__item">
            <InteractiveListItem
              interactive={false}
              leading={
                <span
                  className={bdsClass('bds-status-list__icon', `bds-status-list__icon--${modifier}`)}
                  aria-hidden="true"
                >
                  <Icon icon={icon} />
                </span>
              }
              title={item.title}
              subtitle={
                hasDescription || hasMessage ? (
                  <>
                    {hasDescription && item.description}
                    {hasMessage && (
                      <span role="alert" className="bds-status-list__message">
                        {message}
                      </span>
                    )}
                  </>
                ) : undefined
              }
              trailing={
                <Badge tone={tone} size="sm">
                  {label}
                </Badge>
              }
            />
          </li>
        );
      })}
    </ul>
  );
}

export default StatusList;

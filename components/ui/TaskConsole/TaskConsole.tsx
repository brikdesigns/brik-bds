import { type ReactNode, type HTMLAttributes, useState, useEffect, useCallback } from 'react';
import { createPortal } from 'react-dom';
import { Icon } from '../Icon';
import { CaretDownBold, CaretUpBold, X } from '../../icons';
import { STATUS_MAP, type StatusName } from '../../status';
import { bdsClass, resolveRetiredValue } from '../../utils';
import { Button } from '../Button';
import { ButtonGroup } from '../ButtonGroup';
import { ProgressBar } from '../ProgressBar';
import { Spinner } from '../Spinner';
import './TaskConsole.css';

/* ─── Types ──────────────────────────────────────────────────── */

export type TaskItemStatus = 'pending' | 'in-progress' | 'completed' | 'failed';

/** `in_progress` is snake_case (ADR-033:145); honoured for one minor. */
const RETIRED_TASK_STATUS: Record<string, TaskItemStatus> = {
  in_progress: 'in-progress',
};

export type TaskConsolePosition = 'bottom-right' | 'bottom-left';

export interface TaskConsoleItem {
  /** Unique identifier for the task item */
  id: string;
  /** Display label */
  label: string;
  /** Current status */
  status: TaskItemStatus;
  /** Optional detail text (shown below label when in-progress) */
  detail?: string;
  /** Optional URL — shown as "View" link when completed */
  href?: string;
}

export interface TaskConsoleProps extends Omit<HTMLAttributes<HTMLDivElement>, 'title'> {
  /** Console header title (e.g., "Generating 14 pages") */
  title: ReactNode;
  /** List of task items to display */
  items: TaskConsoleItem[];
  /** Whether the console is visible */
  isOpen?: boolean;
  /** Screen position */
  position?: TaskConsolePosition;
  /** Called when the close button is clicked */
  onDismiss?: () => void;
  /** Whether to start collapsed */
  defaultCollapsed?: boolean;
  /** Auto-dismiss delay in ms after all items complete (0 = no auto-dismiss) */
  autoDismissDelay?: number;
  /** Optional subtitle (e.g., "Less than a minute left") */
  subtitle?: ReactNode;
}

/* ─── Status icon ────────────────────────────────────────────── */

const TASK_STATUS: Record<TaskItemStatus, StatusName> = {
  pending: 'not-started',
  'in-progress': 'in-progress',
  completed: 'complete',
  failed: 'failed',
};

function StatusIcon({ status }: { status: TaskItemStatus }) {
  const modifier = `bds-task-console__icon--status-${status}`;
  if (status === 'in-progress') {
    return <Spinner size="sm" className={`bds-task-console__icon ${modifier}`} />;
  }
  return <Icon icon={STATUS_MAP[TASK_STATUS[status]].icon} className={`bds-task-console__icon ${modifier}`} />;
}

/* ─── Component ──────────────────────────────────────────────── */

/**
 * TaskConsole — floating progress overlay for long-running operations
 *
 * Renders as a portal at document.body. Shows a collapsible checklist
 * of task items with real-time status updates. Inspired by Google Drive's
 * upload progress widget.
 *
 * Category: Feedback (alongside Toast)
 *
 * @summary Floating progress overlay for long-running operations
 */
export function TaskConsole({
  title,
  items: rawItems,
  isOpen = true,
  position = 'bottom-right',
  onDismiss,
  defaultCollapsed = false,
  autoDismissDelay = 0,
  subtitle,
  className,
  style,
  ...props
}: TaskConsoleProps) {
  const items = rawItems.map((item) => {
    const status = resolveRetiredValue('TaskConsole', 'status', item.status, RETIRED_TASK_STATUS) ?? item.status;
    return status === item.status ? item : { ...item, status };
  });
  const [collapsed, setCollapsed] = useState(defaultCollapsed);

  const completedCount = items.filter((i) => i.status === 'completed').length;
  const failedCount = items.filter((i) => i.status === 'failed').length;
  const allDone = items.length > 0 && completedCount + failedCount === items.length;
  const allSucceeded = allDone && failedCount === 0;
  const progressValue = items.length > 0
    ? ((completedCount + failedCount) / items.length) * 100
    : 0;

  // Auto-dismiss after all items complete
  useEffect(() => {
    if (!allDone || autoDismissDelay === 0 || !onDismiss) return;
    const timer = setTimeout(onDismiss, autoDismissDelay);
    return () => clearTimeout(timer);
  }, [allDone, autoDismissDelay, onDismiss]);

  const toggleCollapse = useCallback(() => setCollapsed((c) => !c), []);

  if (!isOpen) return null;

  const consoleEl = (
    <div
      className={bdsClass(
        'bds-task-console',
        `bds-task-console--corner-${position}`,
        allSucceeded && 'bds-task-console--tone-positive',
        allDone && failedCount > 0 && 'bds-task-console--has-errors',
        className,
      )}
      role="log"
      aria-live="polite"
      aria-label={typeof title === 'string' ? title : 'Task progress'}
      style={style}
      {...props}
    >
      {/* ── Header ─────────────────────────────────────────────── */}
      <div className="bds-task-console__header" onClick={toggleCollapse}>
        <div className="bds-task-console__header-text">
          <span className="bds-task-console__title">{title}</span>
          {subtitle && <span className="bds-task-console__subtitle">{subtitle}</span>}
        </div>
        <ButtonGroup
          className="bds-task-console__header-actions"
          onClick={(e) => e.stopPropagation()}
        >
          <Button
            variant="ghost"
            size="sm"
            icon={<Icon icon={collapsed ? CaretUpBold : CaretDownBold} />}
            label={collapsed ? 'Expand' : 'Collapse'}
            onClick={toggleCollapse}
          />
          {onDismiss && (
            <Button
              variant="ghost"
              size="sm"
              icon={<Icon icon={X} />}
              label="Dismiss"
              onClick={onDismiss}
            />
          )}
        </ButtonGroup>
      </div>

      {/* ── Progress bar ───────────────────────────────────────── */}
      {!collapsed && items.length > 0 && (
        <ProgressBar
          className={bdsClass(
            'bds-task-console__progress',
            failedCount > 0 && 'bds-task-console__progress--tone-negative',
          )}
          value={progressValue}
          label="Task progress"
        />
      )}

      {/* ── Item list ──────────────────────────────────────────── */}
      {!collapsed && (
        <ul className="bds-task-console__list">
          {items.map((item) => (
            <li
              key={item.id}
              className={bdsClass(
                'bds-task-console__item',
                `bds-task-console__item--status-${item.status}`,
              )}
            >
              <div className="bds-task-console__item-content">
                <span className="bds-task-console__item-label">{item.label}</span>
                {item.detail && item.status === 'in-progress' && (
                  <span className="bds-task-console__item-detail">{item.detail}</span>
                )}
                {item.href && item.status === 'completed' && (
                  <a
                    href={item.href}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="bds-task-console__item-link"
                    onClick={(e) => e.stopPropagation()}
                  >
                    View →
                  </a>
                )}
              </div>
              <StatusIcon status={item.status} />
            </li>
          ))}
        </ul>
      )}
    </div>
  );

  if (typeof document === 'undefined') return null;
  return createPortal(consoleEl, document.body);
}

export default TaskConsole;

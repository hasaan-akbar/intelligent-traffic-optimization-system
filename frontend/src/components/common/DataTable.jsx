import { EmptyState } from './EmptyState';
import { ErrorMessage } from './ErrorMessage';
import { LoadingState } from './Loader';
import { IllustrativeBadge } from './StatusBadge';

export function DataTable({
  title,
  subtitle,
  illustrative = false,
  columns = [],
  data = [],
  rowKey = (row, idx) => row.id ?? idx,
  sortBy,
  sortDirection = 'asc',
  onSort,
  loading = false,
  error = null,
  onRetry,
  emptyTitle = 'No data available',
  emptyDescription = 'There are no records to display yet.',
  emptyActionLabel,
  onEmptyAction,
  toolbar,
  footer,
  className = '',
}) {
  if (loading) {
    return <LoadingState label={`Loading ${title ? title.toLowerCase() : 'table data'}…`} rows={4} />;
  }

  if (error) {
    return (
      <ErrorMessage
        title="Unable to load table"
        message={typeof error === 'string' ? error : error.message}
        onRetry={onRetry}
      />
    );
  }

  return (
    <div
      className={`w-full bg-surface-container border border-outline-variant rounded-md overflow-hidden ${className}`}
    >
      {title || subtitle || toolbar || illustrative ? (
        <div className="p-4 border-b border-outline-variant flex flex-wrap items-center justify-between gap-3 bg-surface-container-low">
          <div className="flex flex-wrap items-center gap-2.5 min-w-0">
            {title ? (
              <h3 className="font-headline text-headline-sm text-on-surface">{title}</h3>
            ) : null}
            {illustrative ? <IllustrativeBadge /> : null}
            {subtitle ? (
              <span className="font-body text-body-sm text-on-surface-variant tabular-nums">
                {subtitle}
              </span>
            ) : null}
          </div>
          {toolbar ? <div className="flex flex-wrap items-center gap-2">{toolbar}</div> : null}
        </div>
      ) : null}

      {data.length === 0 ? (
        <div className="p-6">
          <EmptyState
            title={emptyTitle}
            description={emptyDescription}
            actionLabel={emptyActionLabel}
            onAction={onEmptyAction}
            className="border-0 bg-transparent p-2"
          />
        </div>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead className="bg-surface-container-low border-b border-outline-variant">
              <tr>
                {columns.map((col) => {
                  const isSorted = sortBy === col.key;
                  const alignClass =
                    col.align === 'right'
                      ? 'text-right'
                      : col.align === 'center'
                        ? 'text-center'
                        : 'text-left';

                  return (
                    <th
                      key={col.key}
                      scope="col"
                      className={`px-4 py-3 font-label text-label-md text-on-surface-variant whitespace-nowrap ${alignClass}`}
                    >
                      {col.sortable && onSort ? (
                        <button
                          type="button"
                          onClick={() => onSort(col.key)}
                          className="inline-flex items-center gap-1 hover:text-on-surface transition-colors duration-state-change"
                        >
                          <span>{col.label}</span>
                          <span
                            className="material-symbols-outlined text-[15px]"
                            aria-hidden="true"
                          >
                            {isSorted
                              ? sortDirection === 'asc'
                                ? 'arrow_upward'
                                : 'arrow_downward'
                              : 'unfold_more'}
                          </span>
                        </button>
                      ) : (
                        col.label
                      )}
                    </th>
                  );
                })}
              </tr>
            </thead>
            <tbody className="divide-y divide-outline-variant">
              {data.map((row, rowIndex) => (
                <tr
                  key={typeof rowKey === 'function' ? rowKey(row, rowIndex) : row[rowKey]}
                  className="hover:bg-surface-container-high transition-colors duration-state-change"
                >
                  {columns.map((col) => {
                    const alignClass =
                      col.align === 'right'
                        ? 'text-right'
                        : col.align === 'center'
                          ? 'text-center'
                          : 'text-left';
                    const fontClass = col.mono
                      ? 'font-mono text-mono-md tabular-nums'
                      : 'font-body text-body-md';

                    return (
                      <td
                        key={col.key}
                        className={`px-4 py-3.5 text-on-surface ${alignClass} ${fontClass} ${
                          col.cellClassName || ''
                        }`}
                      >
                        {col.render ? col.render(row, rowIndex) : row[col.key]}
                      </td>
                    );
                  })}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {footer ? (
        <div className="px-4 py-3 border-t border-outline-variant bg-surface-container-low flex items-center justify-between gap-4">
          {footer}
        </div>
      ) : null}
    </div>
  );
}

export default DataTable;

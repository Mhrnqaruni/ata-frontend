// One row of a Settings card (design §3.3): a label, a value with an optional line of help under it, and an action on the
// right. On a phone the label sits above the value and the action under it.
// Area: settings

import './settings.css';

/**
 * `help` is a muted line under the value; `error` replaces it in the error colour. `action` is a button or link. `part`: the row
 * belongs to the one above it and has no label.
 */
export default function SettingRow({ label, children, action, help, error, mst, part }) {
  return (
    <div className="mst-set-row" data-mst={mst} data-part={part}>
      <span className="mst-set-key">{label}</span>
      <span className="mst-set-val">
        {children}
        {error ? (
          <span className="mst-set-help" data-tone="error" role="alert">
            {error}
          </span>
        ) : help ? (
          <span className="mst-set-help">{help}</span>
        ) : null}
      </span>
      {action ? <span className="mst-set-act">{action}</span> : null}
    </div>
  );
}

// The owner area's one disclosure (design §2, new pattern 1; SOT-9): a native <details> with a quiet summary line, for
// controls kept for a rollback while they do nothing. Inside, the controls stay as they are and still editable.
// Area: owner

import './fold.css';

// Closed unless `defaultOpen` (Plan settings opens it while credits are off). The browser keeps it open or closed after.
export default function Fold({ title, children, defaultOpen = false }) {
  return (
    <details className="owner-fold" open={defaultOpen || undefined}>
      <summary className="owner-fold-summary">{title}</summary>
      <div className="owner-fold-body">{children}</div>
    </details>
  );
}

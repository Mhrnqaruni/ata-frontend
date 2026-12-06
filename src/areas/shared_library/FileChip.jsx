// The chosen file as a chip (design §3.3, §3.4): its type tile, its name and a small line, with the upload's progress
// under it, or the name as a link that opens the file when the import window shows it.
// Area: shared_library

import { LinearProgress } from '@mui/material';
import OpenInNewRounded from '@mui/icons-material/OpenInNewRounded';
import FileTile from './FileTile';
import './library.css';

// kind: the file's kind; name: what to call it; line: the small line (its size, or its page count); progress: 0 to 1
// while it uploads, else null; onOpen: when given, the name is a link that calls it, with an open icon after it.
export default function FileChip({ kind, name, line, progress = null, onOpen }) {
  return (
    <div className="mst-lib-chip">
      <div className="mst-lib-chip-main">
        <FileTile kind={kind} />
        <div className="mst-lib-chip-text">
          {onOpen ? (
            <button
              type="button"
              className="mst-lib-name"
              data-link="true"
              data-mst="library-chip-open"
              onClick={onOpen}
            >
              <span className="mst-lib-name-text">{name}</span>
              <OpenInNewRounded aria-hidden="true" className="mst-lib-open-icon" />
            </button>
          ) : (
            <span className="mst-lib-name" title={name}>
              {name}
            </span>
          )}
          {line ? <span className="mst-lib-line">{line}</span> : null}
        </div>
      </div>
      {progress === null ? null : (
        <LinearProgress
          variant="determinate"
          value={Math.round(progress * 100)}
          aria-label={`${Math.round(progress * 100)}%`}
        />
      )}
    </div>
  );
}

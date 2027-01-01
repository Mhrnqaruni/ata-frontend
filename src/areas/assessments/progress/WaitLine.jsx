// The one line for every wait (Phase 1.73, design part 2): what is happening, about how long it still takes, a bar, and
// a small note. When it's ready a green tick takes the bar's place, and when it stopped a yellow sign with one button.
// Area: assessments

import CheckCircleOutlineOutlined from '@mui/icons-material/CheckCircleOutlineOutlined';
import WarningAmberRounded from '@mui/icons-material/WarningAmberRounded';
import useWait from './useWait';
import './waitLine.css';

const beside = { mr: 1, fontSize: 18, verticalAlign: '-4px' };
const SIGNS = {
  done: <CheckCircleOutlineOutlined aria-hidden="true" color="success" sx={beside} />,
  stopped: <WarningAmberRounded aria-hidden="true" color="warning" sx={beside} />,
};

/**
 * @param {object} props
 * @param {object} props.wait - the server's values for what runs: `{ state, step, since, expected, late, seen }`
 *   (waitRules.js); or `{ state: 'done' }` or `{ state: 'stopped' }`, set by the page
 * @param {string} props.what - what is happening, in words; when it's ready or stopped, all its words
 * @param {number} [props.at] - when that answer came (ms), such as a query's `dataUpdatedAt`
 * @param {React.ReactNode|React.ReactNode[]} [props.note] - the small line under it, or several
 * @param {React.ReactNode} [props.action] - one button, for something that stopped
 * @param {boolean} [props.box] - in a box of its own, as on a page
 * @param {boolean} [props.narrow] - on a card: the time under the words
 * @param {boolean} [props.lost] - this page can't reach the server just now
 */
export default function WaitLine({ wait, what, at, note, action, box, narrow, lost }) {
  const { runs, part, left } = useWait(wait, at, lost);
  return (
    <div className="mst-wait" data-box={box || undefined} data-narrow={narrow || undefined}>
      <div className="mst-wait-head">
        {/* Read out when it changes: a new step, ready or stopped. The time isn't in it, or every minute would be. */}
        <span className="mst-wait-what" role="status">
          {SIGNS[wait.state]}
          {what}
        </span>
        {left && <span className="mst-wait-left">{left}</span>}
        {action}
      </div>
      {runs && (
        <div
          aria-label="Progress"
          aria-valuemax={100}
          aria-valuemin={0}
          aria-valuenow={part === null ? undefined : Math.round(part * 100)}
          aria-valuetext={[what, left].filter(Boolean).join('. ')}
          className="mst-ai-bar"
          data-part={part === null ? undefined : ''}
          role="progressbar"
          style={part === null ? undefined : { '--part': part }}
        />
      )}
      {[note]
        .flat()
        .filter(Boolean)
        .map((line, place) => (
          <p className="mst-wait-note" key={place}>
            {line}
          </p>
        ))}
    </div>
  );
}

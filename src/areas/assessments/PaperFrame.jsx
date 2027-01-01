// A marked paper's page while the paper is on its way (Phase 1.73, design part 8): what stands in its real head until
// then, and below it the map with its squares and two question cards, with thin grey lines where the words come.
// Area: assessments

import { Skeleton, TextField } from '@mui/material';
import { GreyLine, TextLine } from '../../components/common/frame/Frame';
import { REVIEW } from '../../components/review/words';

const SQUARES = 25; // five rows of the map; nobody knows yet how many questions the paper has

/** The line under the student's name: the assessment, when a page before knew it, and the number of questions. */
export function PaperLine({ assessmentName }) {
  if (!assessmentName) return <TextLine width={220} />;
  return (
    <>
      {assessmentName} · <GreyLine style={{ display: 'inline-block', verticalAlign: 'middle' }} width={100} />
    </>
  );
}

/** The student's total, as long as nobody knows it. */
export function TotalLine() {
  return (
    <p className="mst-rv-total">
      <span className="mst-rv-total-value">
        <TextLine width={108} />
      </span>
      <span className="mst-rv-total-unit">{REVIEW.points}</span>
    </p>
  );
}

function CardFrame() {
  return (
    <div className="mst-rv-card">
      <div className="mst-rv-card-top" style={{ minHeight: 24 }}>
        <GreyLine width={80} />
      </div>
      <div className="mst-rv-card-question">
        <TextLine width="94%" />
        <TextLine width="58%" />
      </div>
      <div className="mst-review-answer">
        <span className="mst-review-answer-label" style={{ display: 'flex', alignItems: 'center', minHeight: 44 }}>
          AI reading of the answer
        </span>
        <p className="mst-hint">
          <TextLine width="72%" />
        </p>
        <span className="mst-review-answer-text">
          <TextLine width="46%" />
        </span>
      </div>
      <div className="mst-rv-card-marking">
        <TextField
          InputProps={{ startAdornment: <GreyLine width={28} /> }}
          className="mst-rv-mark"
          disabled
          label={REVIEW.mark}
        />
        <TextField
          InputProps={{ startAdornment: <GreyLine width="70%" /> }}
          disabled
          fullWidth
          label="Feedback for the student"
          minRows={2}
          multiline
        />
      </div>
      <div className="mst-rv-card-foot" />
    </div>
  );
}

/** The map and two cards. A screen reader hears one sentence instead of the empty places. */
export default function PaperFrame() {
  return (
    <>
      <span className="mst-visually-hidden" role="status">
        Loading the paper
      </span>
      <div aria-hidden="true" className="mst-rv">
        <div className="mst-rv-map">
          <div className="mst-rv-filter">
            <button aria-pressed="true" disabled type="button">
              {REVIEW.all}
            </button>
            <button disabled type="button">
              {REVIEW.needsLook}
            </button>
          </div>
          <ol className="mst-rv-grid">
            {Array.from({ length: SQUARES }, (_, place) => (
              <li key={place}>
                <Skeleton height={36} sx={{ borderRadius: '10px' }} variant="rounded" />
              </li>
            ))}
          </ol>
          <div className="mst-rv-legend">
            <TextLine width={150} />
          </div>
        </div>
        <div className="mst-rv-cards">
          <CardFrame />
          <CardFrame />
        </div>
      </div>
    </>
  );
}

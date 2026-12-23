// The dialog's table of models (Phase 1.70, design.md §3.4): one radio group, a row each for the newest models with what the
// try-out showed, then "Another model" with a list of the others, or why the job offers no others. Under it, the fallback.
// Area: owner

import { MenuItem, Radio, RadioGroup, Select, Tooltip } from '@mui/material';
import ExpandMoreRounded from '@mui/icons-material/ExpandMoreRounded';
import WarningAmberRounded from '@mui/icons-material/WarningAmberRounded';
import { Tag } from '../components/Chips';
import { columnsOf, noteOf, OTHER, radioName } from './modelRules';
import { NOT_TRIED, resultOf } from './modelWords';

// The list opens under its own left edge, as the panel's menus do.
const UNDER = {
  anchorOrigin: { vertical: 'bottom', horizontal: 'left' },
  transformOrigin: { vertical: 'top', horizontal: 'left' },
};

// A short list inside the dialog: each model with its one line of what to know about it.
function ModelList({ models, value, empty, label, labelId, onPick }) {
  return (
    <Select
      className="owner-pick-list"
      data-empty={value ? undefined : 'true'}
      displayEmpty
      IconComponent={ExpandMoreRounded}
      inputProps={{ 'aria-label': label }}
      labelId={labelId}
      MenuProps={UNDER}
      onChange={(event) => onPick(event.target.value)}
      renderValue={(id) => models.find((model) => model.id === id)?.label || empty}
      value={value}
    >
      {models.map((model) => (
        <MenuItem className="owner-pick-option" key={model.id} value={model.id}>
          <span>{model.label}</span>
          {noteOf(model) ? <span className="owner-pick-small">{noteOf(model)}</span> : null}
        </MenuItem>
      ))}
    </Select>
  );
}

function Head({ columns }) {
  return (
    <thead>
      <tr>
        <td />
        <th scope="col">Main model</th>
        {columns.map(({ key, head, hint, numeric }) => (
          <th className={numeric ? 'owner-pick-number' : undefined} key={key} scope="col">
            {hint ? (
              <Tooltip describeChild title={hint}>
                <span>{head}</span>
              </Tooltip>
            ) : (
              head
            )}
          </th>
        ))}
      </tr>
    </thead>
  );
}

// A row's cells after its name: the try-out's numbers, or "Not tried yet" across them all.
function Results({ columns, result }) {
  if (!result) {
    return (
      <td className="owner-pick-none" colSpan={Math.max(columns.length, 1)}>
        {NOT_TRIED}
      </td>
    );
  }
  return columns.map(({ key, value, numeric, weak }) => (
    <td className={numeric ? 'owner-pick-number' : 'owner-pick-count'} key={key}>
      {weak?.(result) ? (
        <span className="owner-pick-weak">
          <WarningAmberRounded aria-hidden="true" />
          {value(result)}
        </span>
      ) : (
        value(result)
      )}
    </td>
  ));
}

export function MainPick({ job, own, others, main, onPick }) {
  const columns = columnsOf(job);
  const other = others.find((model) => model.id === main);
  const picked = other ? OTHER : main;
  const tagsOf = (id) => (
    <>
      {id === job.main.id ? <Tag>In use</Tag> : null}
      {id === job.recommended?.id ? <Tag tone="accent">Recommended</Tag> : null}
    </>
  );
  return (
    <RadioGroup aria-label="Main model" onChange={(event) => onPick(event.target.value)} value={picked}>
      <table className="owner-pick">
        {columns.length ? <Head columns={columns} /> : null}
        <tbody>
          {own.map((model) => {
            const result = resultOf(job, model.id);
            const because = model.id === job.recommended?.id ? job.recommended.because : '';
            return (
              <tr
                className="owner-pick-row"
                data-picked={picked === model.id}
                key={model.id}
                onClick={() => onPick(model.id)}
              >
                <td>
                  <Radio disableRipple inputProps={{ 'aria-label': radioName(job, model, columns) }} value={model.id} />
                </td>
                <td>
                  <span className="owner-pick-name">
                    {model.label}
                    {tagsOf(model.id)}
                  </span>
                  {because ? <span className="owner-pick-small">{because}</span> : null}
                  {result && noteOf(model) ? <span className="owner-pick-small">{noteOf(model)}</span> : null}
                </td>
                <Results columns={columns} result={result} />
              </tr>
            );
          })}
          {others.length ? (
            <tr data-picked={picked === OTHER}>
              <td>
                <Radio
                  disableRipple
                  inputProps={{ 'aria-label': other ? radioName(job, other, columns) : 'Another model' }}
                  value={OTHER}
                />
              </td>
              <td>
                <span className="owner-pick-name">
                  <ModelList
                    empty="Another model"
                    label="Another model"
                    models={others}
                    onPick={onPick}
                    value={other?.id || ''}
                  />
                  {other ? tagsOf(other.id) : null}
                </span>
              </td>
              {other ? (
                <Results columns={columns} result={resultOf(job, other.id)} />
              ) : (
                <td colSpan={Math.max(columns.length, 1)} />
              )}
            </tr>
          ) : null}
          {job.choices_note ? (
            <tr>
              <td />
              <td className="owner-pick-note" colSpan={columns.length + 1}>
                {job.choices_note}
              </td>
            </tr>
          ) : null}
        </tbody>
      </table>
    </RadioGroup>
  );
}

// With one model to choose from there's nothing to choose, so it's plain text.
export function FallbackPick({ models, value, onPick }) {
  return (
    <div className="owner-pick-fallback">
      <span id="owner-pick-fallback-label">Fallback, if it can&apos;t answer:</span>
      {models.length === 1 ? (
        <strong>{models[0].label}</strong>
      ) : (
        <ModelList labelId="owner-pick-fallback-label" models={models} onPick={onPick} value={value} />
      )}
    </div>
  );
}

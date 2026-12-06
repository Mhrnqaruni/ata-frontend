// The Share dialog's three choices (Phase 1.52 design §3.1): radio rows of 48 px, and under Specific teachers a checklist of
// 44 px rows with a search over 6 teachers, scrolling on its own, with the chosen ones first. Each row is one big target.
// Area: organizations

import { Alert, Button, Checkbox, FormControlLabel, InputBase, Radio, RadioGroup, Skeleton } from '@mui/material';
import SearchRounded from '@mui/icons-material/SearchRounded';
import { CHOICES, MAX_PEOPLE, SEARCH_OVER, filterTeachers } from './shareRules';
import { SHARE } from './shareWords';
import './share.css';

// One radio row. `extra` is what sits at its right edge, such as "2 selected" (only while its row is the chosen one).
function ChoiceRow({ value, on, label, extra, disabled }) {
  return (
    <FormControlLabel
      className="mst-share-row"
      control={<Radio />}
      data-on={on ? 'true' : undefined}
      data-mst={`share-${value}`}
      disabled={disabled}
      label={
        <>
          <span className="mst-share-row-text">{label}</span>
          {extra}
        </>
      }
      value={value}
    />
  );
}

// The checklist: loading, failed, or the teachers (as many as match the search), each with a checkbox.
function Checklist({ teachers, picked, onToggle, loading, failed, onRetry, search, onSearch, organization, disabled }) {
  const shown = filterTeachers(teachers, search);
  const full = picked.length >= MAX_PEOPLE;
  let body;
  if (loading) {
    body = [0, 1, 2].map((index) => <Skeleton key={index} height={44} sx={{ transform: 'none', mx: 1.5 }} />);
  } else if (failed) {
    body = (
      <Alert
        action={
          <Button color="inherit" onClick={onRetry} size="small">
            {SHARE.tryAgain}
          </Button>
        }
        severity="error"
        sx={{ m: 1 }}
      >
        {SHARE.loadFailed}
      </Alert>
    );
  } else if (!shown.length) {
    body = <p className="mst-share-none">{SHARE.noMatch(search.trim())}</p>;
  } else {
    body = shown.map((teacher) => {
      const ticked = picked.includes(teacher.id);
      return (
        <FormControlLabel
          className="mst-share-teacher"
          control={<Checkbox checked={ticked} onChange={() => onToggle(teacher.id)} />}
          data-mst="share-teacher"
          disabled={disabled || (full && !ticked)}
          key={teacher.id}
          label={teacher.name}
        />
      );
    });
  }
  return (
    <div className="mst-share-checklist" data-mst="share-checklist">
      {!loading && !failed && teachers.length > SEARCH_OVER ? (
        <label className="mst-share-search">
          <SearchRounded aria-hidden="true" />
          <InputBase
            inputProps={{ 'aria-label': SHARE.search }}
            onChange={(event) => onSearch(event.target.value)}
            placeholder={SHARE.search}
            value={search}
          />
        </label>
      ) : null}
      <div className="mst-share-list">{body}</div>
      {full ? <p className="mst-share-help">{SHARE.upTo(organization.name)}</p> : null}
      {picked.length === 0 && !loading && !failed ? <p className="mst-share-help">{SHARE.tickOne}</p> : null}
    </div>
  );
}

/**
 * `choice` is 'none', 'people' or 'everyone'; `picked` the ticked ids; `teachers` listTeachers' list; `people` the read
 * that gives it ({ isPending, isError, refetch }); `owner` is { name } when an admin opens a colleague's item.
 */
export default function ShareChoices(props) {
  const { choice, onChoice, picked, onToggle, teachers, people, owner, organization } = props;
  const { search, onSearch, disabled } = props;
  const loading = people.isPending;
  const nobody = !loading && !people.isError && teachers.length === 0;
  return (
    <RadioGroup
      aria-label={SHARE.who}
      className="mst-share-choices"
      onChange={(event) => onChoice(event.target.value)}
      value={choice}
    >
      <ChoiceRow
        disabled={disabled}
        label={owner ? SHARE.onlyOwner(owner.name) : SHARE.onlyYou}
        on={choice === CHOICES.none}
        value={CHOICES.none}
      />
      <ChoiceRow
        disabled={disabled || nobody}
        extra={
          nobody ? (
            <span className="mst-share-count mst-share-count-muted">{SHARE.noOthers}</span>
          ) : choice === CHOICES.people && picked.length ? (
            <span className="mst-share-count">{SHARE.selected(picked.length)}</span>
          ) : null
        }
        label={SHARE.specific}
        on={choice === CHOICES.people}
        value={CHOICES.people}
      />
      {choice === CHOICES.people ? (
        <Checklist
          disabled={disabled}
          failed={people.isError}
          loading={loading}
          onRetry={() => people.refetch()}
          onSearch={onSearch}
          onToggle={onToggle}
          organization={organization}
          picked={picked}
          search={search}
          teachers={teachers}
        />
      ) : null}
      <ChoiceRow
        disabled={disabled}
        label={SHARE.everyone(organization.name)}
        on={choice === CHOICES.everyone}
        value={CHOICES.everyone}
      />
    </RadioGroup>
  );
}

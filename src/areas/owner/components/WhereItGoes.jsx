// AI use's "Where it goes": a ranked table by job, by model or by user, highest first, with a total row (Phase 1.70,
// design.md §3.7). A row filters the page to its work; a user's name opens their page.
// Area: owner

import { Link, useNavigate } from 'react-router-dom';
import { ToggleButton, ToggleButtonGroup } from '@mui/material';
import { billed, cost, count, percent, tokens } from '../format';
import { OlderTag } from './Chips';

const VIEWS = { job: 'Job', model: 'Model', user: 'User' };
// A call that reached no AI has no model, no tokens and no cost. With nothing else in it, its row would say nothing; the page's
// number of AI calls still counts it. A cost that isn't known (null) is something to say, so that row stays.
const isEmpty = ({ key, tasks, tokens: used, cost_usd: paid }) =>
  !key && !tasks && !used && paid !== null && !Number(paid);
// MST's own tiny questions to each AI: they cost money, but they aren't tasks, so nothing opens a list of them.
export const CHECKS = 'checks';

function Bar({ share }) {
  return (
    <span aria-hidden="true" className="owner-rank-track">
      <span className="owner-rank-bar" style={{ width: `${Math.min(100, Math.max(0, (share || 0) * 100))}%` }} />
    </span>
  );
}

function Numbers({ group, note }) {
  return (
    <>
      <td>{group.key === CHECKS ? '—' : count(group.tasks)}</td>
      <td>{tokens(group.tokens)}</td>
      <td>
        {cost(group.cost_usd)}
        {note ? <span className="owner-sub">{note}</span> : null}
      </td>
      <td>{percent(group.share)}</td>
    </>
  );
}

// `to`: this page with only the row's work. `nameTo`: what the name itself opens, when that's another page.
function Row({ group, to, nameTo, nested, children }) {
  const navigate = useNavigate();
  return (
    <tr
      className={to ? 'owner-where-link' : undefined}
      data-muted={group.key ? undefined : 'true'}
      data-nested={nested ? 'true' : undefined}
      onClick={to ? () => navigate(to) : undefined}
    >
      <td>
        {to ? (
          <Link
            className={nameTo ? 'owner-link' : 'owner-where-name'}
            onClick={(event) => event.stopPropagation()}
            to={nameTo || to}
          >
            {group.label}
          </Link>
        ) : (
          group.label
        )}
        {group.older ? <OlderTag /> : null}
        {children}
      </td>
      <td>
        <Bar share={group.share} />
      </td>
      <Numbers group={group} />
    </tr>
  );
}

// One company in bold, and its models under it. `note`: whether somebody paid for its work, on the test set-up.
function Company({ group, note, linkTo }) {
  return (
    <>
      <tr className="owner-where-company">
        <th scope="row">{group.label}</th>
        <td />
        <Numbers group={group} note={note} />
      </tr>
      {group.models.map((each) => (
        <Row group={each} key={each.key} nested to={linkTo({ model: each.key })}>
          {Number(each.fallback_usd) ? (
            <Link
              className="owner-link owner-sub"
              onClick={(event) => event.stopPropagation()}
              to={linkTo({ model: each.key, fallback: 1 })}
            >
              {cost(each.fallback_usd)} of it as the fallback
            </Link>
          ) : null}
        </Row>
      ))}
    </>
  );
}

// `by`: the view that was chosen. `summary`: the answer it shows, which is still the former view's while the next one loads.
// `linkTo(filter)`: this page with one more filter. `userLink(id)`: that user's page.
export default function WhereItGoes({ by, onBy, summary, linkTo, userLink, empty }) {
  const { group_by: shown, total } = summary;
  const groups = summary.groups.filter((group) => !isEmpty(group));
  const unpaid = billed(total); // empty when all of it was paid for: then no row says anything about it
  const rowOf = (group) => {
    if (shown === 'model' && group.key) {
      return <Company group={group} key={group.key} linkTo={linkTo} note={unpaid ? billed(group) || 'billed' : ''} />;
    }
    const listed = group.key && group.key !== CHECKS;
    const to = listed ? linkTo(shown === 'job' ? { job: group.key } : { user_id: group.key }) : null;
    return (
      <Row group={group} key={group.key || 'none'} nameTo={shown === 'user' ? userLink(group.key) : null} to={to} />
    );
  };
  return (
    <section className="owner-card owner-where">
      <header className="mst-card-head owner-card-head">
        <h2>Where it goes</h2>
        <ToggleButtonGroup exclusive onChange={(_, next) => next && onBy(next)} size="small" value={by}>
          {Object.entries(VIEWS).map(([key, name]) => (
            <ToggleButton key={key} value={key}>
              By {name.toLowerCase()}
            </ToggleButton>
          ))}
        </ToggleButtonGroup>
      </header>
      {groups.length ? (
        <div className="owner-where-scroll">
          <table className="owner-where-table">
            <thead>
              <tr>
                <th scope="col">{VIEWS[shown]}</th>
                <th aria-label="Share" scope="col" />
                <th scope="col">AI tasks</th>
                <th scope="col">Tokens</th>
                <th scope="col">Estimated cost</th>
                <th scope="col">Share</th>
              </tr>
            </thead>
            <tbody>{groups.map(rowOf)}</tbody>
            <tfoot>
              <tr>
                <th scope="row">Total</th>
                <td />
                <Numbers group={{ ...total, share: 1 }} note={unpaid} />
              </tr>
            </tfoot>
          </table>
        </div>
      ) : (
        <p className="mst-panel-empty">{empty}</p>
      )}
    </section>
  );
}

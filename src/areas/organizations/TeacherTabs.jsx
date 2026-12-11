// The four tabs of the teacher pop-up (Phase 1.52 S4.3; design §3.7), each one read when it opens: Overview (four flat stats
// and the classes), Pupils (searchable, with the overall grade), Quizzes and Assessments. Read-only, with a dash for no grade.
// Area: organizations

import { useMemo, useState } from 'react';
import { Alert, Button, InputBase, Skeleton } from '@mui/material';
import SearchRounded from '@mui/icons-material/SearchRounded';
import { CREDITS } from '../settings/creditWords';
import { usePlanMe } from '../settings/queries';
import { POPUP } from './orgWords';
import { MEMBER_USAGE } from './planWords';
import { useOrgUsage, useTeacherTab } from './queries';
import {
  SEARCH_OVER,
  dayText,
  figure,
  filterPupils,
  firstName,
  newestFirst,
  percentText,
  pupilLine,
} from './teacherRules';
import './organization.css';

// The tab's states: skeleton rows while it loads, "Couldn't load ⟨name⟩'s details. Try again." with Try again, an empty
// word, and otherwise `children(data)`. `empty(data)` says whether there is nothing to show.
function TabBody({ query, name, empty, none, children }) {
  if (query.isPending)
    return (
      <div aria-busy="true" className="mst-org-loading">
        <Skeleton height={44} variant="rounded" />
        <Skeleton height={44} variant="rounded" />
        <Skeleton height={44} variant="rounded" />
      </div>
    );
  if (query.isError)
    return (
      <Alert
        action={
          <Button color="inherit" onClick={() => query.refetch()} size="small">
            {POPUP.tryAgain}
          </Button>
        }
        severity="error"
      >
        {POPUP.failed(name)}
      </Alert>
    );
  if (empty(query.data)) return <p className="mst-org-popup-none">{none}</p>;
  return children(query.data);
}

// A list as a table: columns [{ key, label, numeric }] and rows [{ key, cells, line }]. On a phone each row is two lines:
// the first cell, then `line`, and the other cells go.
function MiniTable({ label, columns, rows }) {
  return (
    <div className="mst-org-listbox">
      <table aria-label={label} className="mst-org-mini">
        <thead>
          <tr>
            {columns.map((column) => (
              <th className={column.numeric ? 'mst-org-num' : undefined} key={column.key} scope="col">
                {column.label}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((row) => (
            <tr key={row.key}>
              {columns.map((column, index) => (
                <td className={column.numeric ? 'mst-org-num' : undefined} key={column.key}>
                  {row.cells[column.key]}
                  {index === 0 ? <span className="mst-org-mini-line">{row.line}</span> : null}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

const Note = ({ data, what }) =>
  data.truncated ? <p className="mst-org-popup-note">{POPUP.truncated(data.rows?.length ?? 500, what)}</p> : null;

function Stat({ value, label, note }) {
  return (
    <div className="mst-org-stat">
      <strong className="mst-stat-value">{figure(value)}</strong>
      <span>
        {label}
        {note ? <small>{note}</small> : null}
      </span>
    </div>
  );
}

export function TeacherOverview({ organization, teacher }) {
  const query = useTeacherTab(organization.id, teacher.id, 'overview');
  const { launched } = usePlanMe({ spaceId: organization.id }); // usage is read once plans have launched
  const used = useOrgUsage(organization.id, launched).data?.members.find((member) => member.id === teacher.id);
  return (
    <TabBody empty={() => false} name={teacher.name} query={query}>
      {({ teacher: counts, classes }) => {
        const shown = counts ?? teacher;
        return (
          <>
            <div className="mst-org-stats">
              <Stat label={POPUP.pupils} value={shown.pupils} />
              <Stat label={POPUP.quizzes} value={shown.quizzes} />
              <Stat label={POPUP.assessments} value={shown.assessments} />
              <Stat label={POPUP.ai} note={POPUP.last30} value={shown.aiCalls} />
              {used?.credits ? (
                <Stat
                  label={used.credits.period === 'total' ? CREDITS.memberTrial : CREDITS.memberMonth}
                  note={used.credits.limit == null ? undefined : CREDITS.memberOf(used.credits.limit)}
                  value={used.credits.used}
                />
              ) : used ? (
                <Stat
                  label={MEMBER_USAGE.label}
                  note={used.limits.script == null ? undefined : MEMBER_USAGE.of(figure(used.limits.script))}
                  value={used.units.script ?? 0}
                />
              ) : null}
            </div>
            {classes.length ? (
              <section className="mst-org-popup-classes">
                <h3>{POPUP.classes}</h3>
                <ul className="mst-org-listbox mst-org-classes">
                  {classes.map((each) => (
                    <li key={each.id}>
                      <span>{each.name}</span>
                      <span className="mst-org-num">{POPUP.pupilsIn(each.pupils)}</span>
                    </li>
                  ))}
                </ul>
              </section>
            ) : null}
          </>
        );
      }}
    </TabBody>
  );
}

export function TeacherPupils({ organization, teacher }) {
  const query = useTeacherTab(organization.id, teacher.id, 'pupils');
  const [text, setText] = useState('');
  const shown = useMemo(() => filterPupils(query.data?.rows ?? [], text), [query.data, text]);
  return (
    <TabBody empty={(data) => !data.rows.length} name={teacher.name} none={POPUP.none.pupils} query={query}>
      {(data) => (
        <>
          {data.rows.length > SEARCH_OVER ? (
            <label className="mst-org-search">
              <SearchRounded aria-hidden="true" />
              <InputBase
                inputProps={{ 'aria-label': POPUP.searchPupils }}
                onChange={(event) => setText(event.target.value)}
                placeholder={POPUP.searchPupils}
                value={text}
              />
            </label>
          ) : null}
          <p className="mst-org-popup-caption">{POPUP.caption}</p>
          {shown.length ? (
            <MiniTable
              columns={[
                { key: 'name', label: POPUP.pupil },
                { key: 'classes', label: POPUP.classes },
                { key: 'grade', label: POPUP.overall, numeric: true },
                { key: 'results', label: POPUP.resultsFrom(firstName(teacher.name)), numeric: true },
              ]}
              label={POPUP.pupils}
              rows={shown.map((pupil) => ({
                key: pupil.id,
                line: pupilLine(pupil),
                cells: {
                  name: pupil.name,
                  classes: pupil.classes.join(', '),
                  grade: percentText(pupil.grade),
                  results: figure(pupil.results),
                },
              }))}
            />
          ) : (
            <p className="mst-org-popup-none">{POPUP.noMatch(text.trim())}</p>
          )}
          <Note data={data} what={POPUP.pupils.toLowerCase()} />
        </>
      )}
    </TabBody>
  );
}

export function TeacherQuizzes({ organization, teacher }) {
  const query = useTeacherTab(organization.id, teacher.id, 'quizzes');
  return (
    <TabBody empty={(data) => !data.rows.length} name={teacher.name} none={POPUP.none.quizzes} query={query}>
      {(data) => (
        <>
          <MiniTable
            columns={[
              { key: 'title', label: POPUP.quiz },
              { key: 'runs', label: POPUP.runs, numeric: true },
              { key: 'average', label: POPUP.average, numeric: true },
              { key: 'last', label: POPUP.lastRun, numeric: true },
            ]}
            label={POPUP.quizzes}
            rows={newestFirst(data.rows, 'lastRun').map((quiz) => ({
              key: quiz.id,
              line: [
                `${POPUP.runs} ${figure(quiz.runs)}`,
                `${POPUP.average} ${percentText(quiz.average)}`,
                dayText(quiz.lastRun),
              ].join(' · '),
              cells: {
                title: quiz.title,
                runs: figure(quiz.runs),
                average: percentText(quiz.average),
                last: dayText(quiz.lastRun),
              },
            }))}
          />
          <Note data={data} what={POPUP.quizzes.toLowerCase()} />
        </>
      )}
    </TabBody>
  );
}

export function TeacherAssessments({ organization, teacher }) {
  const query = useTeacherTab(organization.id, teacher.id, 'assessments');
  return (
    <TabBody empty={(data) => !data.rows.length} name={teacher.name} none={POPUP.none.assessments} query={query}>
      {(data) => (
        <>
          <MiniTable
            columns={[
              { key: 'title', label: POPUP.assessment },
              { key: 'class', label: POPUP.class },
              { key: 'marked', label: POPUP.marked, numeric: true },
              { key: 'average', label: POPUP.average, numeric: true },
              { key: 'date', label: POPUP.created, numeric: true },
            ]}
            label={POPUP.assessments}
            rows={newestFirst(data.rows, 'date').map((each) => ({
              key: each.id,
              line: [
                each.className,
                `${POPUP.marked} ${figure(each.marked)}`,
                `${POPUP.average} ${percentText(each.average)}`,
                dayText(each.date),
              ]
                .filter(Boolean)
                .join(' · '),
              cells: {
                title: each.title || '—',
                class: each.className || '—',
                marked: figure(each.marked),
                average: percentText(each.average),
                date: dayText(each.date),
              },
            }))}
          />
          <Note data={data} what={POPUP.assessments.toLowerCase()} />
        </>
      )}
    </TabBody>
  );
}

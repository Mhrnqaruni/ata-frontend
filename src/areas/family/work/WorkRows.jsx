// Rows of what was made or asked for a child (Phase 1.71, design B9, K17): on Home as "Last time", and in the child's work.
// Each says at one look whether it's finished: by its sign, the line under its title, and a button where it waits.
// Area: family

import ChatBubbleRounded from '@mui/icons-material/ChatBubbleRounded';
import PhotoCameraRounded from '@mui/icons-material/PhotoCameraRounded';
import { itemPath } from '../familyPaths';
import { Parts, Row, Rows } from '../ui/parts';
import Sign from '../ui/Sign';
import Labels from './Labels';
import { percentOf, rowOf, rowTitle, shortDate } from './workWords';
import './rows.css';

/** The line under a title, as rowOf() says it, how many of her questions about it have an `answer`, and the `day`. */
export const Facts = ({ news, words, tone, answered, day }) => (
  <span className="pa-facts">
    {news ? <span data-new="">{news}</span> : null}
    {words ? (
      <span data-tone={tone}>
        <Parts words={words} />
      </span>
    ) : null}
    {answered ? (
      <span className="pa-talked">
        <ChatBubbleRounded aria-hidden />
        {answered}
        <span className="pa-sr"> {answered === 1 ? 'answer' : 'answers'} in the chat</span>
      </span>
    ) : null}
    {day ? <span>{day}</span> : null}
  </span>
);

/** Where something waits, a small button at the right end. It's only drawn: the whole row is the link. */
const Do = ({ words }) => (
  <span className="pa-link pa-do">
    {words === 'Add' ? <PhotoCameraRounded aria-hidden /> : null}
    {words}
  </span>
);

/** `rest`: the row's address, and what it's called for us. */
function WorkRow({ item, isNew, day, ...rest }) {
  const { answered, labels } = item;
  const { look, press, ...facts } = rowOf(item, { isNew });
  const kind = item.serious && !['question', 'test'].includes(item.kind) ? 'homework' : item.kind; // as its title says
  const end = press ? <Do words={press} /> : look === 'turns' ? null : undefined;
  return (
    <Row
      lead={<Sign look={look} percent={percentOf(item)} kind={kind} />}
      title={rowTitle(item)}
      small={
        <>
          {facts.news || facts.words || answered || day ? <Facts {...facts} answered={answered} day={day} /> : null}
          {labels?.length ? <Labels labels={labels} /> : null}
        </>
      }
      end={end}
      {...rest}
    />
  );
}

/**
 * `opened`: the ids opened on this device; `withDay` ends each small line with its day; `from` = 'work' makes the page that
 * opens lead back to the child's work, to the very place where the parent was.
 */
export default function WorkRows({ childId, items, opened, withDay = false, from = '' }) {
  return (
    <Rows>
      {items.map((item) => (
        <WorkRow
          key={item.id}
          item={item}
          isNew={item.new === true && !opened.has(item.id)}
          day={withDay ? shortDate(item.at) : ''}
          to={itemPath(childId, item.kind, item.id)}
          state={from ? { from, listBelow: true } : undefined}
          data-mst="work-row"
        />
      ))}
    </Rows>
  );
}

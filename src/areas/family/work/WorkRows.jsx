// Rows of what was made or asked for a child (Phase 1.71, design B9): on Home as "Last time", and in the child's work.
// Area: family

import { itemPath } from '../familyPaths';
import { KIND_ICONS } from '../ui/kindIcons';
import { Row, Rows } from '../ui/parts';
import { Kind, Score } from '../ui/Score';
import { percentOf, rowSmall, rowTitle, whenWords } from './workWords';

/** What a row begins with: the score where there's one, else the picture of its kind. */
function Lead({ item }) {
  const percent = percentOf(item);
  if (percent !== null) return <Score percent={percent} />;
  const kind = item.serious && !['question', 'test'].includes(item.kind) ? 'homework' : item.kind; // as its title says
  return <Kind icon={KIND_ICONS[kind] ?? KIND_ICONS.quiz} />;
}

/**
 * `opened`: the ids opened on this device; `withDay` ends each small line with "yesterday" or the date; `from` = 'work'
 * makes the page that opens lead back to the child's work, to the very place where the parent was.
 */
export default function WorkRows({ childId, items, opened, withDay = false, from = '' }) {
  return (
    <Rows>
      {items.map((item) => (
        <Row
          key={item.id}
          lead={<Lead item={item} />}
          title={rowTitle(item)}
          small={[rowSmall(item, { isNew: item.new === true && !opened.has(item.id) }), withDay && whenWords(item.at)]
            .filter(Boolean)
            .join(' · ')}
          to={itemPath(childId, item.kind, item.id)}
          state={from ? { from, listBelow: true } : undefined}
          data-mst="work-row"
        />
      ))}
    </Rows>
  );
}

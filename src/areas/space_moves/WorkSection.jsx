// Settings → My work (Phase 1.58; design.md section 3.3): where the teacher's work is, the place that has it first, and
// beside it the way there or back. The rows are the answer, so nothing stands under the title.
// Area: space_moves

import { LoadError, SectionLoading } from '../settings/SectionLoading';
import SettingRow from '../settings/SettingRow';
import BringButton, { TakeBackButton } from './BringButton';
import { WORK } from './offerWords';
import { rowsOf } from './places';
import { useMoves } from './queries';

// The button of a row, if it has one.
function rowButton({ bring, back }) {
  if (bring) return <BringButton size="small" variant="outlined" />;
  return back ? <TakeBackButton size="small" variant="outlined" {...back} /> : null;
}

export default function WorkSection() {
  const moves = useMoves({ refetchOnMount: 'always' }); // the numbers of now, also right after a change
  if (!moves.data) return moves.error ? <LoadError query={moves} words={WORK.failed} /> : <SectionLoading />;
  return (
    <section className="mst-g1 mst-rim mst-set-card mst-work" data-mst="settings-work-card">
      {rowsOf(moves.data).map((row) => (
        <SettingRow action={rowButton(row)} help={row.help} key={row.key} label={row.label} part={row.part}>
          {row.value}
        </SettingRow>
      ))}
    </section>
  );
}

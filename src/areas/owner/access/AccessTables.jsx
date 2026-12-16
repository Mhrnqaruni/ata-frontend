// The End access dialog's tables (design §3.10): the check's, a row per address with the teacher, their plan now and
// what happens; then the end's, with what happened to each. Both scroll inside the dialog after about 8 rows.
// Area: owner

import { Table, TableBody, TableCell, TableContainer, TableHead, TableRow } from '@mui/material';
import { flaggedWords, outcomeWords, planNow, resultWords } from './accessRules';

// A cell's lines: the first, then a quieter one under it when there is one. `tone="warn"` marks a row to follow up.
function Lines({ first, second, strong = false, tone }) {
  return (
    <>
      <span className="owner-access-first" data-strong={strong ? 'true' : undefined} data-tone={tone}>
        {first}
      </span>
      {second ? <span className="owner-access-second">{second}</span> : null}
    </>
  );
}

// The teacher: their name with the address under it, or the address alone when no account has it.
const Teacher = ({ row }) =>
  row.name ? <Lines first={row.name} second={row.email} strong /> : <Lines first={row.email} />;

function Frame({ label, heads, children }) {
  return (
    <TableContainer className="owner-access-scroll">
      <Table
        aria-label={label}
        className="mst-table owner-table owner-access-table"
        data-cols={heads.length}
        size="small"
        stickyHeader
      >
        <TableHead>
          <TableRow>
            {heads.map((head) => (
              <TableCell key={head}>{head}</TableCell>
            ))}
          </TableRow>
        </TableHead>
        <TableBody>{children}</TableBody>
      </Table>
    </TableContainer>
  );
}

// The check: the addresses with no account come first (the server's order), and "Ends now" stands out.
export function CheckTable({ rows }) {
  return (
    <Frame heads={['Teacher', 'Now', 'What happens']} label="What End access would do">
      {rows.map((row) => (
        <TableRow key={row.email}>
          <TableCell>
            <Teacher row={row} />
          </TableCell>
          <TableCell>
            <Lines first={planNow(row)} second={row.organisations.join(', ')} />
          </TableCell>
          <TableCell>
            <Lines first={outcomeWords(row)} second={flaggedWords(row)} strong={row.outcome === 'will_end'} />
          </TableCell>
        </TableRow>
      ))}
    </Frame>
  );
}

// The end's results: the teachers who weren't ended first, in warn ink, then the rest in their order (F9 G9). `checked`
// is the check's rows, which word the addresses left as they were and keep a flagged teacher's "No voucher" line.
const order = (row) => (row.result.startsWith('not_ended') ? 0 : 1);
export function ResultTable({ rows, checked, voucher }) {
  const before = new Map(checked.map((row) => [row.email, row]));
  return (
    <Frame heads={['Teacher', 'What happened']} label="What End access did">
      {[...rows]
        .sort((a, b) => order(a) - order(b))
        .map((row) => (
          <TableRow key={row.email}>
            <TableCell>
              <Teacher row={row} />
            </TableCell>
            <TableCell>
              <Lines
                first={resultWords(row, before.get(row.email))}
                second={voucher && row.result === 'ended' ? flaggedWords(before.get(row.email) || {}) : ''}
                strong={row.result.startsWith('ended')}
                tone={row.result.startsWith('not_ended') ? 'warn' : undefined}
              />
            </TableCell>
          </TableRow>
        ))}
    </Frame>
  );
}

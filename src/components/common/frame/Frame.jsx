// A page's real frame while its own data is on the way (Phase 1.73, design part 8): the page as it will be, with one thin
// grey line where a word comes. No grey blocks, and nothing jumps when the data is there.
// Area: platform

import { Box, Card, Skeleton, Table, TableBody, TableCell, TableContainer, TableHead, TableRow } from '@mui/material';

/** One grey line in place of a word. */
export function GreyLine({ width = '60%', height = 12, ...props }) {
  return (
    <Skeleton
      aria-hidden="true"
      component="span"
      height={height}
      sx={{ borderRadius: `${height / 2}px`, display: 'block', maxWidth: '100%' }}
      variant="rounded"
      width={width}
      {...props}
    />
  );
}

/** A grey line in the room of a line of text: the blank in it makes it as high as the words will be, in any style. */
export function TextLine({ height = 12, width }) {
  return (
    <Box component="span" sx={{ display: 'block', maxWidth: '100%', position: 'relative', width }}>
      {'\u00a0'}
      <GreyLine
        height={height}
        style={{ left: 0, marginTop: -height / 2, position: 'absolute', top: '50%' }}
        width="100%"
      />
    </Box>
  );
}

/** The title that nobody knows yet: a line in the title's size, and words for ears. */
export function TitleLine({ words }) {
  return (
    <>
      <span className="mst-visually-hidden">{words}</span>
      <TextLine height={22} width={220} />
    </>
  );
}

/**
 * A table that waits: its real head, and rows of thin lines in their real height.
 * @param {{ label: string, columns: { words?: string, width?: number|string, line?: string, align?: string,
 *   className?: string }[] }} props
 *   words: the head's; line: how long its grey line is (none = an empty cell, such as a tick box or the buttons)
 */
export function FrameTable({ label, columns, rows = 6, className = '', card = true }) {
  const table = (
    <TableContainer>
      <Table aria-busy="true" aria-label={label} className={`mst-responsive-table mst-table ${className}`}>
        <TableHead>
          <TableRow>
            {columns.map((column, index) => (
              <TableCell
                align={column.align}
                className={column.className}
                key={column.words || index}
                sx={{ width: column.width }}
              >
                {column.words}
              </TableCell>
            ))}
          </TableRow>
        </TableHead>
        <TableBody>
          {Array.from({ length: rows }, (_, row) => (
            // On a phone a row is a card, as high as its lines.
            <TableRow hover={false} key={row} sx={{ '@media (min-width: 641px)': { height: 61 } }}>
              {columns.map((column, index) => (
                <TableCell className={column.className} data-label={column.words} key={column.words || index}>
                  {column.line ? <GreyLine width={column.line} /> : null}
                </TableCell>
              ))}
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </TableContainer>
  );
  return card ? <Card className="mst-rim">{table}</Card> : table;
}

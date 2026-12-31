// The window that brings a teacher's work into their organisation, or takes it back (Phase 1.58; design.md section 3.2): what
// moves, the questions if there are any, done. Here are its frame, each page's title and buttons, and the ways out of it.
// Area: space_moves

import { useEffect, useId, useMemo, useRef } from 'react';
import {
  Button,
  CircularProgress,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  useMediaQuery,
} from '@mui/material';
import CheckCircleOutline from '@mui/icons-material/CheckCircleOutline';
import Undo from '@mui/icons-material/Undo';
import { useLocation, useNavigate, useNavigationType } from 'react-router-dom';
import { useSpace } from '../organizations/SpaceProvider';
import AlreadyThere from './AlreadyThere';
import ChooseClasses from './ChooseClasses';
import { chosenOf, openOnes } from './moveRules';
import { Counts } from './parts';
import SameStudent from './SameStudent';
import useMove from './useMove';
import WhatComes from './WhatComes';
import { CHOOSE, MOVE, PART, QUESTIONS, THERE, WINDOW, troubleWords } from './words';
import '../organizations/organization.css';
import './move.css';

const focus = (title) => title?.focus({ preventScroll: true }); // each new page begins at its title

const Wait = ({ children }) => (
  <div className="mst-move-wait" role="status">
    <CircularProgress aria-hidden="true" disableShrink size={24} />
    {children}
  </div>
);

// The button that moves the work: both its labels lie in one place, so it keeps its width while it says "Bringing…".
function MoveButton({ busy, busyLabel, label, onClick }) {
  return (
    <Button aria-busy={busy} data-mst="move-main" onClick={busy ? undefined : onClick} variant="contained">
      <span className="mst-move-label">
        <span data-off={busy}>{label}</span>
        <span data-off={!busy}>
          <i>{busy ? <CircularProgress aria-hidden="true" color="inherit" disableShrink size={16} /> : null}</i>
          {busyLabel}
        </span>
      </span>
    </Button>
  );
}

// A phone's Back changes the page behind the window: that calls `onBack`, once.
function usePhoneBack(onBack) {
  const { key } = useLocation();
  const popped = useNavigationType() === 'POP';
  const behind = useRef(key);
  useEffect(() => {
    if (behind.current === key) return;
    behind.current = key;
    if (popped) onBack?.();
  });
}

/**
 * `direction` is 'bring' (Personal to the organisation) or 'take_back'. `organization` is { id, name, membership }: its membership
 * only for the way back, where `bringingId` may name one bringing.
 */
export default function MoveDialog({ direction, organization, bringingId = null, onClose }) {
  const id = useId();
  const phone = useMediaQuery('(max-width:599px)');
  const navigate = useNavigate();
  const { space, organization: mine, switchSpace } = useSpace();
  const move = useMove(
    useMemo(
      () => ({ direction, organization_id: organization.id, bringing_id: bringingId }),
      [direction, organization.id, bringingId]
    )
  );
  const { page, check, trouble, receipt, busy } = move;
  const say = MOVE[direction];
  const org = organization.name;

  // Esc, a press beside the window and a phone's Back go one page back, every tick and answer kept; from page 1 they close it.
  const toComes = () => move.show('comes');
  const back = { choose: move.chosen, there: toComes, questions: toComes }[page] ?? onClose;
  usePhoneBack(busy ? null : back);

  // Leaves the window for a page of Personal (null) or of the organisation; the tab changes its space if it has to.
  const go = (spaceId) => (to) => {
    if (busy) return;
    onClose();
    if (spaceId === space.id) navigate(to);
    else void switchSpace(spaceId, { to, name: spaceId ? org : '' });
  };
  const bring = direction === 'bring';
  const goThere = go(bring ? organization.id : null);
  const inIt = bring || mine?.id === organization.id;
  const goHere = inIt ? go(bring ? null : organization.id) : null;

  let title = say.title(org);
  if (page === 'choose') title = CHOOSE.title;
  if (page === 'there') title = THERE.title(check.already_there.length);
  if (page === 'questions') title = QUESTIONS.title;
  if (page === 'done') title = receipt.everything ? say.done(org) : say.partDone(org, receipt.counts.classes);

  // The foot: [the quiet button, the main one]. `moves`: a press on it moves the work. `off`: it can't be pressed yet.
  const cancel = { label: WINDOW.cancel, press: onClose };
  const start = () => {
    const part = chosenOf(check);
    return { label: part.everything ? say.button : PART.button(part), press: move.move, moves: true };
  };
  const wrong = trouble && troubleWords(trouble, org, say);
  const feet = {
    looking: () => [cancel],
    comes: () => {
      if (wrong?.press === 'close') return [null, { label: wrong.button, press: onClose }];
      if (wrong) return [cancel, { label: wrong.button, press: move[wrong.press], moves: wrong.press === 'move' }];
      return [cancel, check.questions.length ? { label: WINDOW.next, press: () => move.show('questions') } : start()];
    },
    choose: () => [null, { label: WINDOW.done, press: move.chosen, off: chosenOf(move.ticks).nothing }],
    there: () => [null, { label: WINDOW.done, press: toComes }],
    questions: () => [
      { label: WINDOW.back, press: toComes },
      openOnes(check, move.answers).length ? { label: QUESTIONS.showNext, press: move.showNext } : start(),
    ],
    checking: () => [],
    done: () => [null, { label: WINDOW.toClasses, press: () => goThere('/classes') }],
  };
  const [quiet, main] = feet[page]();

  return (
    <Dialog
      aria-labelledby={`${id}-title`}
      className="mst-org-sheet mst-move"
      fullScreen={phone}
      fullWidth
      maxWidth="sm"
      onClose={busy ? undefined : back}
      open
      PaperProps={{ 'data-mst': 'move-dialog' }}
    >
      <DialogTitle
        data-done={page === 'done' || undefined}
        id={`${id}-title`}
        key={`title ${page}`}
        ref={focus}
        tabIndex={-1}
      >
        {page === 'done' ? <CheckCircleOutline aria-hidden="true" /> : null}
        {title}
      </DialogTitle>
      <DialogContent key={page}>
        <fieldset className="mst-move-page" disabled={busy}>
          {page === 'looking' ? <Wait>{WINDOW.looking}</Wait> : null}
          {page === 'checking' ? <Wait>{WINDOW.checking}</Wait> : null}
          {page === 'comes' ? (
            <WhatComes
              goHere={goHere}
              goThere={goThere}
              move={move}
              onePart={Boolean(bringingId)}
              organization={organization}
              say={say}
            />
          ) : null}
          {page === 'choose' ? <ChooseClasses move={move} /> : null}
          {page === 'there' ? <AlreadyThere move={move} /> : null}
          {page === 'questions' ? <SameStudent move={move} to={say.to(org)} /> : null}
          {page === 'done' ? (
            <>
              <Counts counts={receipt.counts} />
              {bring ? (
                <ul className="mst-org-delete-lines mst-move-lines">
                  <li>
                    <Undo aria-hidden="true" />
                    <div>{say.back(receipt.take_back_until)}</div>
                  </li>
                </ul>
              ) : null}
            </>
          ) : null}
        </fieldset>
      </DialogContent>
      {quiet || main ? (
        <DialogActions>
          {quiet ? (
            <Button data-mst="move-quiet" disabled={busy} onClick={quiet.press} variant="outlined">
              {quiet.label}
            </Button>
          ) : null}
          {main?.moves ? <MoveButton busy={busy} busyLabel={say.busy} label={main.label} onClick={main.press} /> : null}
          {main && !main.moves ? (
            <Button data-mst="move-main" disabled={main.off} onClick={main.press} variant="contained">
              {main.label}
            </Button>
          ) : null}
        </DialogActions>
      ) : null}
    </Dialog>
  );
}

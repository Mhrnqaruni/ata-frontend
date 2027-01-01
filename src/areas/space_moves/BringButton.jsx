// "Bring my work" and "Take it back", wherever a page offers one of them: they open the window, and load its code ahead as soon
// as the page stands, so the press doesn't wait for it (Phase 1.58).
// Area: space_moves

import { useEffect } from 'react';
import { Button } from '@mui/material';
import { preloadNext } from '../../services/preloadPages';
import { MoveDialog, openMove, openTakeBack } from './MoveHost';
import { OFFER, WORK } from './offerWords';

function WindowButton(props) {
  useEffect(() => {
    return preloadNext([MoveDialog]);
  }, []);
  return <Button {...props} />;
}

/** `props` are the button's own; its words can be others, too. */
export default function BringButton({ children = OFFER.bring, ...props }) {
  return (
    <WindowButton data-mst="bring-my-work" onClick={openMove} {...props}>
      {children}
    </WindowButton>
  );
}

/** `place` has the work ({ id, name, membership }), and `bringingId` names one of several bringings. */
export function TakeBackButton({ place, bringingId, label = WORK.takeBack('it'), ...props }) {
  return (
    <WindowButton data-mst="take-back" onClick={() => openTakeBack(place, bringingId)} {...props}>
      {label}
    </WindowButton>
  );
}

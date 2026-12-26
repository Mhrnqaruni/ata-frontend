// What a page of the way in puts into the frame's glass card (AuthFrame.jsx): its title, a line under it, and its fields.
// Area: identity

import { createContext, useContext, useLayoutEffect } from 'react';
import { Title } from '../../areas/family/ui/parts';

/** Tells the frame which page stands in it, and with null that this page goes. */
export const InFrame = createContext(() => {});

function useInFrame(beside, shared) {
  const say = useContext(InFrame);
  useLayoutEffect(() => {
    say({ beside, shared });
    return () => say(null);
  }, [say, beside, shared]);
}

/** While the code of the next page comes. The question's comes with the first download, so its picture isn't meant here. */
export function Coming() {
  useInFrame('marking', false);
  return (
    <p className="mst-auth-coming" role="status">
      Loading…
    </p>
  );
}

/**
 * `beside`: the picture in the left half (AuthStory.jsx): 'marking', or 'cards' for At home and At school.
 * `shared`: a page that parents and teachers share, with bigger letters and buttons (signIn.css).
 * `tab`: the browser tab's name, where it isn't the title.
 */
export default function AuthCard({ beside = 'marking', shared = false, title, tab, description, children }) {
  useInFrame(beside, shared);
  return (
    <>
      <header className="mst-auth-head">
        <Title tab={tab}>{title}</Title>
        {description ? <p>{description}</p> : null}
      </header>
      {children}
    </>
  );
}

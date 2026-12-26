// In place of anything made for a child whose own words ask for help (Phase 1.71, design B6, D18): the server's words and
// numbers to ring, drawn as Ask draws them, with only a title and the way home added.
// Area: family

import FamilyMarkdown from '../FamilyMarkdown';
import { familyPath } from '../familyPaths';
import { useFamily } from '../useFamily';
import { seriousTitle } from './seriousWords';
import { Button, QuietLinks, Title } from './parts';
import './serious.css';

/** `kind` is the activity's; `text` is `result.explanation`: Markdown, the numbers as tel: links. Links stand last. */
export default function SeriousAnswer({ kind, text = '', children }) {
  const { child } = useFamily();
  return (
    <>
      <Title>{seriousTitle(kind)}</Title>
      <div className="pa-answer" data-serious="">
        <FamilyMarkdown text={text} />
      </div>
      <Button second to={familyPath(child.id)} data-mst="back-home">
        Back to Home
      </Button>
      {children ? <QuietLinks>{children}</QuietLinks> : null}
    </>
  );
}

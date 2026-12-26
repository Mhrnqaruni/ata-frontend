// "Who can help" (follow-up, design C11): the small page behind "Worried about Kai?". The numbers are the server's, the
// same as under something serious; until they're there, and when they don't come, 999 stands on its own.
// Area: family

import { useQuery } from '@tanstack/react-query';
import FamilyMarkdown from '../FamilyMarkdown';
import { familyApi, familyKeys } from '../familyApi';
import { childSettingsPath } from '../familyPaths';
import { problemWords } from '../problemWords';
import { InnerPage } from '../ui/Frame';
import { isolated } from '../ui/inSentence';
import { Button, Message, Shape, Title } from '../ui/parts';
import '../ui/serious.css';

/** The numbers, fetched with the page "What's hard", so that they're there when she presses the link. */
export const useHelpNumbers = () =>
  useQuery({
    queryKey: familyKeys.help(),
    queryFn: ({ signal }) => familyApi.help({ signal }),
    staleTime: Infinity,
    gcTime: Infinity,
  });

export default function WhoCanHelp({ child, numbers }) {
  return (
    <InnerPage from="settings" backTo={childSettingsPath(child.id, 'hard')}>
      <Title>Who can help</Title>
      <div className="pa-answer" data-serious="">
        <p>
          When you’re worried about {isolated(child.displayName)}, that’s enough to call. You don’t need to be sure.
        </p>
        {numbers.data ? <FamilyMarkdown text={numbers.data.text} /> : <Danger />}
      </div>
      {numbers.data ? null : <Waiting numbers={numbers} />}
    </InnerPage>
  );
}

const Danger = () => (
  <ul>
    <li>
      <strong>Somebody is in danger, badly hurt, or has taken tablets.</strong> <a href="tel:999">Call 999</a>
    </li>
  </ul>
);

/** The rest of the numbers is on its way, or didn't come. */
function Waiting({ numbers }) {
  if (!numbers.isError) return <Shape parts={2} />;
  return (
    <>
      <Message>{problemWords(numbers.error)}</Message>
      <Button second busy={numbers.isFetching} onClick={() => numbers.refetch()} data-mst="help-again">
        Try again
      </Button>
    </>
  );
}

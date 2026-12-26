// "What do you want to do?" (Phase 1.71, design B3): the whole photo in sight, "Take it again", "Add a page" and three
// orders. The photo is sent once, by whichever order comes first, and is then checked, talked about or made a quiz of.
// Area: family

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useLocation, useNavigate, useParams } from 'react-router-dom';
import useMediaQuery from '@mui/material/useMediaQuery';
import AddRounded from '@mui/icons-material/AddRounded';
import ChatBubbleRounded from '@mui/icons-material/ChatBubbleRounded';
import CheckCircleRounded from '@mui/icons-material/CheckCircleRounded';
import EditRounded from '@mui/icons-material/EditRounded';
import PhotoCameraRounded from '@mui/icons-material/PhotoCameraRounded';
import { useAuth } from '../../../hooks/useAuth';
import { queryClient } from '../../../services/queryCache';
import { familyApi } from '../familyApi';
import { familyPath } from '../familyPaths';
import { withCount } from '../helps';
import { useMaking, wish } from '../making';
import { parentKeys } from '../parentApi';
import { TEST_KEY } from '../practise/practiseKinds';
import useSupportContact from '../settings/useSupportContact';
import { useFamily } from '../useFamily';
import { InnerPage } from '../ui/Frame';
import { Button, Choice, Message, Quiet, QuietLinks, Shape, Title } from '../ui/parts';
import BigView from './BigView';
import Pages from './Pages';
import { useChooser } from './PhotoInput';
import { GONE, NONE, useSavedPages, useUrls } from './files';
import { fileWord, takeAgain } from './fileWords';
import { held, hold, isHeld, uploadOf } from './inHand';
import { sameSheet, sendProblem, tooBig, withPages, withRetaken } from './photoRules';
import { smaller } from './smaller';
import './photo.css';

const HELP = 'We need help with this.'; // what "Show me how" says for the parent
const ORDERS = [
  ['check', CheckCircleRounded, 'Check it', () => 'See what’s right'],
  ['help', ChatBubbleRounded, 'Show me how', (name) => `What to say to ${name}`],
  ['quiz', EditRounded, 'Make a quiz from it', () => 'Questions to practise it'],
];

export default function PhotoPage() {
  const { material_id: saved } = useParams();
  return <Photo key={saved ?? 'new'} saved={saved} />;
}

/** A choice's title and line, which turn into "Sending your photo…" without moving anything. */
const Words = ({ title, hint, busy }) => (
  <span className="ph-swap" data-busy={busy ? '' : undefined}>
    <span>
      <span className="pa-choice-title">{title}</span>
      <span className="pa-choice-hint">{hint}</span>
    </span>
    {busy ? <span role="status">{busy}</span> : null}
  </span>
);

/**
 * The pages in hand: those another page handed over (state.photos, see inHand.js), or those of the saved photo in the
 * address. With state.add the handed ones are put after the saved ones. `keep(next)` changes them; a change made in the
 * big view waits until it's closed. `sameAs` is the homework that they're one more photo of (state.sheet), or ''.
 */
function usePagesInHand(saved) {
  const { child } = useFamily();
  const location = useLocation();
  const navigate = useNavigate();
  const state = location.state ?? {};
  const stored = useSavedPages(child.id, saved);
  const list = held(state.photos);
  const handedOver = useMemo(() => withPages(NONE, list), [list]);
  const handed = !state.add && handedOver.files.length > 0; // pages of this device's own, not yet sent
  const files = handed ? handedOver.files : (stored.data ?? NONE);
  const after = useRef(null); // a change from the big view, for when it has closed
  const open = Number.isInteger(state.big) && files[state.big] ? state.big : null;

  const { sheet } = state;
  const keep = useCallback(
    (next) =>
      navigate(location.pathname, { replace: true, state: { photos: hold(next.files), problem: next.problem, sheet } }),
    [navigate, location.pathname, sheet]
  );
  useEffect(() => {
    // the big view has closed: its change applies now. With "Add a photo" the saved pages have arrived.
    let next = null;
    if (state.big === undefined && after.current) next = after.current;
    else if (state.add && stored.data) next = withPages(stored.data, list);
    if (!next) return;
    after.current = null;
    keep(next);
  }, [state.big, state.add, stored.data, list, keep]);

  return {
    files,
    sameAs: sameSheet(sheet, files, stored.data),
    source: handed ? list : files,
    stored,
    handed,
    // a sentence about some pages stays only as long as they're in hand: after a reload both are gone
    problem: (isHeld(state.photos) && state.problem) || (state.add ? '' : handedOver.problem),
    keep,
    open,
    show: (n) => navigate(location.pathname, { state: { ...state, big: n } }),
    close: () => navigate(-1),
    closeThen: (next) => {
      after.current = next;
      navigate(-1);
    },
  };
}

/** Sends the pages once, then does what was asked. `failed` says why it didn't work: { words, fix, kind }. */
function useOrders({ files, sameAs, source, handed, saved }) {
  const { child } = useFamily();
  const userId = useAuth().user?.id;
  const navigate = useNavigate();
  const making = useMaking();
  const [sending, setSending] = useState('');
  const [failed, setFailed] = useState(null);
  const [asked, setAsked] = useState(null); // the pages of the last order: its trouble goes when they change
  const here = useRef(true);
  useEffect(() => {
    here.current = true;
    return () => {
      here.current = false;
    };
  }, []);

  /** The id of these pages when they've been sent before, else ''. */
  const sent = () => (saved && !handed ? saved : uploadOf(source).materialId);

  async function send() {
    if (sent()) return sent();
    const upload = uploadOf(source); // the same pages: the same upload, whatever is pressed and however often
    const ready = await Promise.all(files.map((file) => smaller(file)));
    if (tooBig(ready)) throw Object.assign(new Error('too big'), { response: { status: 413 } });
    const form = new FormData();
    form.append('title', '');
    form.append('purpose', 'work');
    ready.forEach((file) => form.append('files', file));
    const material = await familyApi.uploadMaterial(child.id, upload.uploadId, form);
    upload.materialId = material.id;
    void queryClient.invalidateQueries({ queryKey: parentKeys.child(userId, child.id) });
    return material.id;
  }

  async function order(kind) {
    if (sending) return;
    setSending(kind);
    setFailed(null);
    setAsked(files);
    let materialId;
    try {
      materialId = await send();
    } catch (error) {
      setFailed({ ...sendProblem(error, files), kind });
      setSending('');
      return;
    }
    const from = kind === 'check' ? sameAs : '';
    const what = kind === 'help' ? null : withCount(child, wish({ kind, materialIds: [materialId], from }));
    if (!here.current) {
      // The parent has gone on to another page: what was asked for still gets made, and Home shows it.
      if (what) void familyApi.startActivity(child.id, crypto.randomUUID(), what).catch(() => {});
      return;
    }
    const replace = handed; // a photo from "All photos" stays in the history; a fresh one has been sent
    if (!what) {
      navigate(familyPath(child.id, 'ask'), { replace, state: { ask: HELP, materialIds: [materialId] } });
      return;
    }
    await making.make(what, { replace });
    setSending('');
  }

  /** On to "Practise" with the same pages in its card (follow-up, D63). */
  function practise() {
    const state = sent() ? { materialIds: [sent()] } : { photos: hold(files) };
    navigate(familyPath(child.id, 'practise', TEST_KEY), { state });
  }

  return { order, practise, sending, failed, setFailed, problem: asked === files ? making.problem : '' };
}

function Photo({ saved }) {
  const { child } = useFamily();
  const pages = usePagesInHand(saved);
  const { files, open, problem, stored } = pages;
  const urls = useUrls(files);
  const orders = useOrders({ files, sameAs: pages.sameAs, source: pages.source, handed: pages.handed, saved });
  const { sending, failed } = orders;
  const touch = useMediaQuery('(pointer: coarse)', { noSsr: true }); // so the words don't change under her eyes
  const help = useRef(null);
  const again = useChooser((picked) => change(withRetaken(files, picked)));
  const more = useChooser((picked) => change(withPages(files, picked)));
  const onePage = useChooser((picked) => pages.closeThen(withRetaken(files, picked, open)));
  const change = (next) => {
    orders.setFailed(null);
    pages.keep(next);
  };
  // What went wrong comes into sight, and its button takes the focus.
  useEffect(() => {
    help.current?.querySelector('button, a')?.focus();
  }, [failed]);
  useEffect(() => {
    if (problem || orders.problem) help.current?.scrollIntoView({ block: 'nearest' });
  }, [problem, orders.problem]);

  if (saved && !pages.handed && !stored.data)
    return (
      <InnerPage>
        {stored.isError ? (
          <Missing gone={GONE.includes(stored.error?.response?.status)} onAgain={() => stored.refetch()} />
        ) : (
          <Shape />
        )}
      </InnerPage>
    );

  const inputs = (
    <>
      {again.input}
      {more.input}
      {onePage.input}
    </>
  );
  if (!files.length)
    return (
      <InnerPage>
        <Title>{touch ? 'Take a photo of the homework' : 'Add a photo of the homework'}</Title>
        <p className="pa-lead">The whole page should be in the picture.</p>
        <Button icon={PhotoCameraRounded} onClick={again.open} data-mst="photo-take">
          {touch ? 'Take a photo' : 'Add a photo'}
        </Button>
        {problem ? <Message>{problem}</Message> : null}
        {inputs}
      </InnerPage>
    );

  const busy = Boolean(sending);
  const busyWords = pages.handed ? `Sending your ${fileWord(files)}…` : 'One moment…';
  return (
    <InnerPage>
      <Title>What do you want to do?</Title>
      <Pages files={files} urls={urls} onOpen={pages.show} />
      <div className="ph-links">
        {files.length === 1 ? (
          <Quiet icon={PhotoCameraRounded} onClick={again.open} busy={busy} data-mst="photo-again">
            {takeAgain(files[0])}
          </Quiet>
        ) : null}
        <Quiet icon={AddRounded} onClick={more.open} busy={busy} data-mst="photo-add">
          Add a page
        </Quiet>
      </div>
      {ORDERS.map(([kind, icon, title, hint]) => (
        <Choice
          key={kind}
          icon={icon}
          title={<Words title={title} hint={hint(child.displayName)} busy={sending === kind ? busyWords : ''} />}
          busy={busy}
          onClick={() => orders.order(kind)}
          data-mst={`photo-${kind}`}
        />
      ))}
      <QuietLinks>
        <Quiet onClick={orders.practise} busy={busy} data-mst="photo-practise">
          Make a test, or more questions
        </Quiet>
      </QuietLinks>
      {/* what went wrong stands below all of them, so that none moves */}
      <div className="ph-help" ref={help}>
        {problem ? <Message>{problem}</Message> : null}
        {failed ? (
          <>
            <Message>{failed.words}</Message>
            {failed.fix === 'write' ? (
              <OurAddress />
            ) : (
              <Button
                onClick={failed.fix === 'again' ? () => orders.order(failed.kind) : again.open}
                data-mst="photo-retry"
              >
                {failed.fix === 'again' ? 'Send again' : 'Take another one'}
              </Button>
            )}
          </>
        ) : null}
        {orders.problem && !failed ? (
          <>
            <Message>{orders.problem}</Message>
            <Button second to={familyPath(child.id)}>
              Back to Home
            </Button>
          </>
        ) : null}
      </div>
      {open !== null ? (
        <BigView
          file={files[open]}
          url={urls[open]}
          number={open + 1}
          total={files.length}
          onBack={pages.close}
          onAgain={onePage.open}
          onRemove={() =>
            pages.closeThen(
              withPages(
                NONE,
                files.filter((_, n) => n !== open)
              )
            )
          }
        />
      ) : null}
      {inputs}
    </InnerPage>
  );
}

/** Where to write, beside "There's no room for more photos". */
function OurAddress() {
  const { href, words } = useSupportContact();
  return (
    <p>
      <a className="pa-link" href={href}>
        {words}
      </a>
    </p>
  );
}

/** A saved photo that can't be shown: gone, or the line was bad. */
const Missing = ({ gone, onAgain }) =>
  gone ? (
    <>
      <Title>We can’t find this page.</Title>
      <Button to="/family">Home</Button>
    </>
  ) : (
    <>
      <Title>We can’t show this just now.</Title>
      <p className="pa-lead">Everything is safe.</p>
      <Button onClick={onAgain}>Try again</Button>
    </>
  );

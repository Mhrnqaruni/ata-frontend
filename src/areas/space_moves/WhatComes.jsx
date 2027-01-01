// Page 1 of the window: what it costs them, only if it does; what moves, in Home's four numbers, and the way to choose; and what
// happens to it (Phase 1.58; design.md 3.2). When it didn't work or something still runs, the box says so instead (section 4).
// Area: space_moves

import { Fragment } from 'react';
import { Link } from '@mui/material';
import ApartmentOutlined from '@mui/icons-material/ApartmentOutlined';
import CheckCircleOutline from '@mui/icons-material/CheckCircleOutline';
import ErrorOutline from '@mui/icons-material/ErrorOutline';
import HelpOutline from '@mui/icons-material/HelpOutline';
import HourglassEmpty from '@mui/icons-material/HourglassEmpty';
import LockOutlined from '@mui/icons-material/LockOutlined';
import PauseCircleOutline from '@mui/icons-material/PauseCircleOutline';
import PeopleAltOutlined from '@mui/icons-material/PeopleAltOutlined';
import PersonOutlined from '@mui/icons-material/PersonOutlined';
import SchoolOutlined from '@mui/icons-material/SchoolOutlined';
import ShareOutlined from '@mui/icons-material/ShareOutlined';
import Undo from '@mui/icons-material/Undo';
import VisibilityOutlined from '@mui/icons-material/VisibilityOutlined';
import { contactHref } from '../settings/contact';
import { LINKS } from '../settings/plans/plansWords';
import { usePlanMe } from '../settings/queries';
import { addressOf, broughtOn, canChoose, chosenOf, linesOf } from './moveRules';
import { OFFER, askAdmin } from './offerWords';
import { Counts, Point, TextButton, To, WarmBox } from './parts';
import { partOf } from './places';
import { CHOOSE, COSTS, LINES, PART, RUNNING, isOver, troubleWords } from './words';

const ICONS = {
  check: CheckCircleOutline,
  people: PeopleAltOutlined,
  ask: HelpOutline,
  class: SchoolOutlined,
  person: PersonOutlined,
  eye: VisibilityOutlined,
  lock: LockOutlined,
  undo: Undo,
  along: SchoolOutlined,
  stays: ApartmentOutlined,
  share: ShareOutlined,
  both: PeopleAltOutlined,
};

// No plan where the work goes, and a Quick that still holds credits where it is now. Who isn't there any more can't finish it.
function Costs({ check, say, goHere, goThere }) {
  const org = check.organization.name;
  const to = say.to(org);
  const { plan } = check;
  const quicks = goHere ? check.waiting_quicks : [];
  const one = quicks.length === 1;
  if (plan.active && !quicks.length) return null;
  return (
    <WarmBox>
      {plan.active ? null : (
        <Point Icon={PauseCircleOutline} strong={COSTS.noPlan}>
          {COSTS.noPlanWhy(to, plan.left_behind && say.otherPlan(org))}{' '}
          {plan.you_can_add ? (
            <TextButton data-mst="move-voucher" onClick={() => goThere('/plans#voucher')}>
              {OFFER.voucher}
            </TextButton>
          ) : (
            askAdmin(plan.admins)
          )}
        </Point>
      )}
      {one ? (
        <Point Icon={HourglassEmpty} strong={COSTS.oneQuick}>
          {COSTS.oneQuickWhy(to)}{' '}
          <TextButton data-mst="move-open-quick" onClick={() => goHere(addressOf({ kind: 'quick', id: quicks[0].id }))}>
            {COSTS.openQuick}
          </TextButton>
        </Point>
      ) : null}
      {quicks.length > 1 ? (
        <Point Icon={HourglassEmpty} strong={COSTS.quicks(quicks.length)}>
          {COSTS.quicksWhy(to)}{' '}
          {quicks.map((quick, i) => (
            <Fragment key={quick.id}>
              <To go={goHere} to={addressOf({ kind: 'quick', id: quick.id })}>
                {quick.title}
              </To>
              {i < quicks.length - 1 ? ', ' : '.'}
            </Fragment>
          ))}
        </Point>
      ) : null}
    </WarmBox>
  );
}

function StillRuns({ running, goHere }) {
  return (
    <WarmBox alert>
      <Point Icon={ErrorOutline} strong={RUNNING.title(running.length)}>
        {running.map((item) => {
          const [before, after] = RUNNING[item.kind];
          const how = RUNNING.how(item);
          return (
            <p key={`${item.kind} ${item.id}`}>
              {before}
              <To go={goHere} to={addressOf(item)}>
                {[item.title, item.class_name].filter(Boolean).join(', ')}
              </To>
              {after}{' '}
              {how ? (
                // it changes while the window is open, and a screen reader needn't say every minute
                <span aria-live="off" className="mst-move-fact">
                  {how}
                </span>
              ) : null}
            </p>
          );
        })}
        <p>{RUNNING.comeBack}</p>
      </Point>
    </WarmBox>
  );
}

function DidntWork({ words }) {
  const { contact } = usePlanMe();
  const href = contactHref(contact) || LINKS.contact;
  return (
    <WarmBox alert>
      <Point Icon={ErrorOutline} strong={words.strong}>
        <p>
          {words.text}{' '}
          {words.next ? (
            <span className="mst-move-fact">
              {words.next}{' '}
              {words.contact ? (
                <Link href={href} rel="noopener noreferrer" target={href.startsWith('https:') ? '_blank' : undefined}>
                  {words.contact}
                </Link>
              ) : null}
            </span>
          ) : null}
        </p>
      </Point>
    </WarmBox>
  );
}

// What moves, and the way to choose some of it, where there's something to choose from.
function What({ check, all, onChoose }) {
  const part = chosenOf(check);
  return (
    <div>
      <div className="mst-move-what">
        <p>{part.everything ? all : PART.what(part)}</p>
        {canChoose(check) ? (
          <TextButton data-mst="move-choose" onClick={onChoose}>
            {part.everything ? CHOOSE.title : CHOOSE.change}
          </TextButton>
        ) : null}
      </div>
      <Counts counts={check.counts} />
    </div>
  );
}

/**
 * `say`: the direction's words. `goHere` and `goThere` leave the window for a page of the space the work is in, or of the one it
 * goes to; `goHere` is null for somebody who isn't in the organisation any more, so its pages have no links then. `onePart`: only
 * one of several bringings goes back.
 */
export default function WhatComes({ move, say, organization, onePart, goHere, goThere }) {
  const { check, answers, trouble } = move;
  const words = trouble && troubleWords(trouble, organization.name, say);
  const deleted = organization.membership === 'deleted';
  let box = check && <Costs check={check} goHere={goHere} goThere={goThere} say={say} />;
  if (trouble) box = words.strong ? <DidntWork words={words} /> : <StillRuns goHere={goHere} running={check.running} />;
  const all = () => {
    const [one] = check.bringings;
    return onePart ? say.part(partOf(one), one.brought_on) : say.what(organization.name, broughtOn(check, deleted));
  };
  return (
    <>
      {box}
      {check && !isOver(words) ? <What all={all()} check={check} onChoose={move.choose} /> : null}
      {check && !trouble ? (
        <ul className="mst-org-delete-lines mst-move-lines">
          {linesOf(check, answers, deleted).map(({ icon, strong, text, show }) => {
            const Icon = ICONS[icon];
            return (
              <li key={icon}>
                <Icon aria-hidden="true" />
                <div>
                  {strong ? <strong>{strong}</strong> : null} {text}{' '}
                  {show ? (
                    <TextButton data-mst="move-show-them" onClick={() => move.show('there')}>
                      {LINES.showThem}
                    </TextButton>
                  ) : null}
                </div>
              </li>
            );
          })}
        </ul>
      ) : null}
    </>
  );
}

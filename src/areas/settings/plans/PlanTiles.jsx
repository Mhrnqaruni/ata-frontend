// The plans page's three cards (Phase 1.67, design §3.1 and §6): the title in the human's words with its chip, who it's
// for, the allowance as a big number, what it gets you, one action and a note. plans.css lines their rows up.
// Area: settings

import { Button, Link, Skeleton } from '@mui/material';
import MailOutlineRounded from '@mui/icons-material/MailOutlineRounded';
import OpenInNewRounded from '@mui/icons-material/OpenInNewRounded';
import { PlanChip } from '../PlanCard';
import { CARDS, LINKS } from './plansWords';

const NEW_TAB = { target: '_blank', rel: 'noopener noreferrer' };

// The card's one action, or the words that stand in its place ("Free for good", "Your admins look after this plan").
function Action({ tile, contact }) {
  if (tile.action === 'freeForGood' || tile.action === 'admins') {
    return <span className="mst-plans-instead">{tile.action === 'admins' ? CARDS.admins : CARDS.freeForGood}</span>;
  }
  if (tile.action === 'quote') {
    return (
      <Button
        component="a"
        data-mst="plans-quote"
        endIcon={<OpenInNewRounded />}
        href={LINKS.quote}
        variant="outlined"
        {...NEW_TAB}
      >
        {CARDS.quote}
        <span className="mst-visually-hidden"> {CARDS.opensNewTab}</span>
      </Button>
    );
  }
  // The support contact, as contact.js reads it, or the website's contact page when there's none (SOT-7.2).
  const href = contact || LINKS.contact;
  return (
    <Button
      component="a"
      data-mst="plans-contact"
      href={href}
      startIcon={<MailOutlineRounded />}
      variant="outlined"
      {...(href.startsWith('https:') ? NEW_TAB : {})}
    >
      {CARDS.contact}
    </Button>
  );
}

// A note: plain words, or words around one link, the free pilot (another page) or the voucher box (this page).
function Note({ note, onVoucher }) {
  if (!note) return null;
  if (note.text) return <p className="mst-plans-note">{note.text}</p>;
  // The last word keeps its icon (the words before it are joined by no-break spaces), so the icon never starts a line.
  const cut = note.link.lastIndexOf(' ') + 1;
  const link =
    note.to === 'pilot' ? (
      <Link data-mst="plans-pilot" href={LINKS.pilot} {...NEW_TAB}>
        {note.link.slice(0, cut)}
        <span className="mst-plans-nowrap">
          {note.link.slice(cut)}
          <OpenInNewRounded aria-hidden="true" className="mst-plans-link-icon" />
        </span>
        <span className="mst-visually-hidden"> {CARDS.opensNewTab}</span>
      </Link>
    ) : (
      <Link
        className="mst-plans-inline"
        component="button"
        data-mst="plans-voucher-link"
        onClick={onVoucher}
        type="button"
      >
        {note.link}
      </Link>
    );
  return (
    <p className="mst-plans-note">
      {note.before}
      {link}
      {note.after}
    </p>
  );
}

function Tile({ tile, contact, onVoucher }) {
  const titleId = `plans-${tile.id}`;
  return (
    <section
      aria-labelledby={titleId}
      className="mst-g1 mst-rim mst-plans-card"
      data-current={tile.current ? 'true' : 'false'}
      data-mst={`plans-card-${tile.id}`}
    >
      <div className="mst-plans-head">
        <h2 className="mst-plans-title" id={titleId}>
          {tile.title}
        </h2>
        {tile.chip ? <PlanChip chip={tile.chip} /> : null}
      </div>
      <p className="mst-plans-who">
        <span className="mst-plans-name">{tile.name}</span>
        {tile.who}
      </p>
      <p className="mst-plans-number">
        {tile.number ? (
          <>
            <span className="mst-plans-figure">{tile.number.value}</span>
            <span className="mst-plans-unit">{tile.number.unit}</span>
          </>
        ) : null}
      </p>
      <p className="mst-plans-gets">{tile.gets}</p>
      <div className="mst-plans-action">
        <Action contact={contact} tile={tile} />
      </div>
      <div className="mst-plans-foot" data-empty={tile.note || tile.off ? 'false' : 'true'}>
        <Note note={tile.note} onVoucher={onVoucher} />
        {tile.off ? <p className="mst-plans-note">{tile.off}</p> : null}
      </div>
    </section>
  );
}

/** `cards` is plansView's; `contact` the support link (or ''); `onVoucher` scrolls to the voucher box. */
export default function PlanTiles({ cards, contact, onVoucher }) {
  return (
    <div className="mst-plans-cards" data-mst="plans-cards">
      {cards.map((tile) => (
        <Tile contact={contact} key={tile.id} onVoucher={onVoucher} tile={tile} />
      ))}
    </div>
  );
}

/** Three card skeletons while the plan and the catalogue load (design §4). */
export function TilesLoading() {
  return (
    <div aria-busy="true" className="mst-plans-cards" data-mst="plans-loading">
      {[0, 1, 2].map((index) => (
        <Skeleton className="mst-plans-skeleton" key={index} variant="rounded" />
      ))}
    </div>
  );
}

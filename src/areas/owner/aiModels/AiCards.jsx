// The two AIs, side by side on AI models (Phase 1.70, design.md §3.2): each one's name, state and one short note. Claude's
// has the switch, which is filled until an owner has pressed it for the first time, and the way to connect it when it needs one.
// Area: owner

import { Button } from '@mui/material';
import OpenInNewRounded from '@mui/icons-material/OpenInNewRounded';
import { PartChip } from '../components/Chips';
import { claudeNote, geminiNote, neverOn } from './modelWords';

function AiCard({ name, state, note, onSignIn, children }) {
  return (
    <section className="owner-card" data-mst={`ai-${name.toLowerCase()}`}>
      <header className="owner-ai-head">
        <h2 className="owner-card-title">{name}</h2>
        <PartChip state={state === 'working' ? 'ok' : state} />
        {children}
      </header>
      <p className="owner-ai-note">
        {note.text}
        {note.link ? (
          <>
            {' '}
            <a className="owner-link" href={note.link.href} rel="noopener noreferrer" target="_blank">
              {note.link.label} <OpenInNewRounded aria-hidden="true" fontSize="inherit" />
            </a>
          </>
        ) : null}
      </p>
      {note.opens ? (
        <div className="owner-ai-do">
          <Button onClick={onSignIn} size="small" variant="contained">
            {note.opens}
          </Button>
        </div>
      ) : null}
    </section>
  );
}

export default function AiCards({ data, me, onSignIn, onSwitch }) {
  const { claude, gemini } = data;
  const verb = claude.state === 'off' ? 'Switch on' : 'Switch off';
  return (
    <div className="owner-ais">
      <AiCard name="Claude" note={claudeNote(data, me)} onSignIn={onSignIn} state={claude.state}>
        {claude.set_up ? (
          <Button
            aria-label={`${verb} Claude`}
            className="owner-ai-switch"
            onClick={() => onSwitch(claude.state === 'off')}
            size="small"
            variant={neverOn(claude) ? 'contained' : 'text'}
          >
            {verb}
          </Button>
        ) : null}
      </AiCard>
      <AiCard name="Gemini" note={geminiNote(data)} state={gemini.state} />
    </div>
  );
}

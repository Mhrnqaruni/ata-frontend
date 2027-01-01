// The Download marked papers dialog (Phase 1.63; design §3.2, §4): who is ready, the choices, the students (folded), the file
// and preparing the rest: it says how far that is, and reads the list again when someone's is ready (Phase 1.73).
// Area: assessments

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Button,
  Checkbox,
  CircularProgress,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  FormControlLabel,
  Typography,
  useMediaQuery,
} from '@mui/material';
import ChoiceCards from '../../components/common/ChoiceCards';
import { feedbackCost } from '../../components/assessments/costLine';
import { useSnackbar } from '../../hooks/useSnackbar';
import { isPlanLimit } from '../settings/planLimit';
import { usePlanMe } from '../settings/queries';
import * as mp from './markedPapers';
import { ClassFeedbackLine } from './progress/FeedbackLines';
import { useFeedback } from './progress/useFeedback';
import { isRunning } from './progress/waitRules';
import { preparedWords } from './realisticRules';
import realisticService from './realisticService';
import './markedPapers.css';

const { WORDS } = mp;

// The well at the top (design §3.2, item 1): who is ready, who isn't and why, and Prepare feedback with its cost. `view` is
// the list's read ('loading', 'error' or 'ready'); `line`: why Prepare had nothing to do; `progress`: the bar while feedback
// is written, which reads out its own steps. Check again is only for an older server, which can't say how far it is.
function Well({ view, list, sum, line, reading, onRead, prepare, progress }) {
  if (view === 'loading') {
    return (
      <div className="mst-mp-well" role="status">
        <div className="mst-mp-title">
          <CircularProgress aria-hidden="true" size={16} />
          {WORDS.checkingAll}
        </div>
      </div>
    );
  }
  if (view === 'error') {
    return (
      <div className="mst-mp-well" role="alert">
        <div className="mst-mp-title">{WORDS.cantCheck}</div>
        <div>
          <Button disabled={reading} onClick={onRead} size="small" variant="outlined">
            {reading ? WORDS.checking : WORDS.tryAgain}
          </Button>
        </div>
      </div>
    );
  }
  const shown = line ?? mp.notReadyLine(list);
  const preparingAny = !progress && list.some((paper) => paper.state === 'preparing');
  return (
    <div aria-live="polite" className="mst-mp-well">
      <div className="mst-mp-title">{mp.readyLine(sum.ready, sum.total)}</div>
      {progress ? <div aria-live="off">{progress}</div> : null}
      {shown || preparingAny ? (
        <div className="mst-mp-line">
          {shown ? <span>{shown}</span> : null}
          {preparingAny ? (
            <Button
              className="mst-mp-inline"
              data-mst="marked-papers-check"
              disabled={reading}
              onClick={onRead}
              size="small"
            >
              {reading ? WORDS.checking : WORDS.checkAgain}
            </Button>
          ) : null}
        </div>
      ) : null}
      {prepare.count > 0 ? (
        <div className="mst-mp-prepare">
          <Button
            data-mst="marked-papers-prepare"
            disabled={prepare.busy}
            onClick={prepare.run}
            size="small"
            startIcon={prepare.busy ? <CircularProgress aria-hidden="true" size={14} /> : null}
            variant="outlined"
          >
            {mp.prepareLabel(prepare.count)}
          </Button>
          {prepare.uses ? <span>{prepare.uses}</span> : null}
        </div>
      ) : null}
    </div>
  );
}

// The open list (design §3.2, item 5): All ready students, then one row per student in the results table's order, with the
// outsiders under the table's own group label. A student who isn't ready can't be ticked, and says why.
function StudentList({ list, ids, version, groupLabel, onTick, onTickAll }) {
  const ticked = new Set(ids);
  const ready = list.filter((paper) => !paper.state).length;
  const row = (paper) => {
    const words = mp.rowWords(paper, version);
    return (
      <label className="mst-mp-row" key={paper.entityId}>
        <Checkbox
          checked={ticked.has(paper.entityId)}
          disabled={Boolean(paper.state)}
          onChange={() => onTick(paper.entityId)}
        />
        <span className="mst-mp-name">{paper.name}</span>
        {words ? <span className={paper.state ? 'mst-mp-state' : 'mst-mp-note'}>{words}</span> : null}
      </label>
    );
  };
  const outsiders = list.filter((paper) => paper.outsider);
  return (
    <div className="mst-mp-list">
      <label className="mst-mp-row mst-mp-all">
        <Checkbox
          checked={ready > 0 && ids.length === ready}
          indeterminate={ids.length > 0 && ids.length < ready}
          onChange={onTickAll}
        />
        <span className="mst-mp-name">{WORDS.allReady}</span>
      </label>
      {list.filter((paper) => !paper.outsider).map(row)}
      {outsiders.length ? (
        <div className="mst-mp-group">
          <Typography component="span" variant="overline">
            {groupLabel}
          </Typography>
        </div>
      ) : null}
      {outsiders.map(row)}
    </div>
  );
}

// jobId: the assessment; rows: the results page's own rows (who isn't on the class's list, and the names the table shows);
// assessmentOnly: the assessment has no class list, so the table names its group differently; onClose(): closes it.
export default function MarkedPapersDialog({ jobId, rows, assessmentOnly = false, onClose }) {
  const { showSnackbar } = useSnackbar();
  const { me } = usePlanMe();
  const phone = useMediaQuery('(max-width:599px)'); // full screen on a phone (QD-B1-2, as ShareDialog)
  const [read, setRead] = useState({ view: 'loading', papers: [] });
  const [reading, setReading] = useState(false);
  const [version, setVersion] = useState('comments');
  const [format, setFormat] = useState('pdf');
  const [doubleSided, setDoubleSided] = useState(true);
  const [open, setOpen] = useState(false); // the Students list, folded by default
  const [picked, setPicked] = useState(null); // null: every ready student (mp.tickedIds)
  const [refused, setRefused] = useState(null); // the server's limit refusal ('pages' or 'bytes') until the ticks change
  const [making, setMaking] = useState(false);
  const [error, setError] = useState(null); // the line above the buttons
  const [queued, setQueued] = useState(null); // why Prepare had nothing to do, until the next read
  const [preparing, setPreparing] = useState(false);
  const [dropped, setDropped] = useState(null); // after a file: who may not be in it
  const stop = useRef(null); // the file's AbortController while it's being made
  const studentsRef = useRef(null); // the Students block, brought into view when its list opens (FD-2)

  useEffect(() => {
    if (open) studentsRef.current?.scrollIntoView({ block: 'nearest' });
  }, [open]);

  const list = useMemo(() => mp.classList(read.papers, rows), [read.papers, rows]);
  const sum = mp.summary(list, picked);
  const over = sum.over ?? refused;
  const waiting = mp.toPrepare(list);

  // Reads the list: when the dialog opens, on Check again or Try again, after a file, and each time someone's feedback
  // changes, then quietly: when it can't, the list stays as it is. Returns the papers, or null.
  const load = useCallback(
    async ({ quiet = false } = {}) => {
      setReading(true);
      try {
        const { students } = await realisticService.paperStates(jobId);
        setRead({ view: 'ready', papers: students });
        setQueued(null);
        return students;
      } catch {
        if (!quiet) setRead((last) => ({ ...last, view: 'error' }));
        return null;
      } finally {
        setReading(false);
      }
    },
    [jobId]
  );

  // How everyone's feedback stands, from the one call the page asks every 5 s while something is written.
  const { data: progress } = useFeedback(jobId, (all) => ({
    runs: Boolean(all.wait),
    states: Object.entries(all.students)
      .map(([id, now]) => `${id} ${isRunning(now) ? 'is written' : now.state}`)
      .sort(),
  }));
  const states = progress?.states.join() ?? '';
  const opened = useRef(false);
  useEffect(() => {
    load({ quiet: opened.current });
    opened.current = true;
  }, [load, states]);
  useEffect(() => () => stop.current?.abort(), []); // closing the dialog stops a file being made

  const tick = (next) => {
    setPicked(next);
    setRefused(null);
    setError(null);
  };

  // Prepare feedback for the students not prepared or couldn't be (D7), through today's prepare-all. Its 402 opens the
  // credits dialog itself. The rows then read "Preparing…" until the next read, which costs nothing new.
  const prepare = async () => {
    const ids = waiting.map((paper) => paper.entityId);
    setPreparing(true);
    setError(null);
    try {
      const counts = await realisticService.prepareAll(jobId, ids);
      const coming = counts.queued + counts.preparing;
      setQueued(coming ? null : preparedWords(counts));
      if (coming) {
        const sent = new Set(ids);
        const started = (paper) => (sent.has(paper.entityId) ? { ...paper, status: 'preparing', reason: '' } : paper);
        setRead((last) => ({ ...last, papers: last.papers.map(started) }));
      }
    } catch (failure) {
      if (!isPlanLimit(failure)) setError(failure.message);
    } finally {
      setPreparing(false);
    }
  };

  // A refused file keeps the ticks: a limit opens the list with its line, and a stale list is read again (SOT-7's codes).
  const refusedFile = async (failure) => {
    const { action, over: limit, line } = mp.refusal(failure.code, failure.said);
    setError(line);
    if (limit) {
      setRefused(limit);
      setOpen(true);
    }
    if (action) await load();
  };

  // Makes and saves the file, then reads the list again: everyone asked for still ready closes the dialog; otherwise it
  // stays and names who may not be in the file (SOT-2 Q1-10, Q2-20).
  const download = async () => {
    const { ids } = sum;
    const controller = new AbortController();
    stop.current = controller;
    setMaking(true);
    setError(null);
    try {
      const body = mp.requestBody({ ids, version, format, doubleSided });
      await realisticService.downloadPapers(jobId, body, { signal: controller.signal });
    } catch (failure) {
      if (!controller.signal.aborted) await refusedFile(failure);
      setMaking(false);
      return;
    }
    const fresh = await load();
    setMaking(false);
    const words = fresh ? mp.droppedWords(ids, mp.classList(fresh, rows), format) : null;
    if (words) {
      setDropped(words);
      return;
    }
    showSnackbar(mp.doneWords(ids.length), 'success');
    onClose();
  };

  const cancel = () => {
    stop.current?.abort();
    onClose();
  };

  const listShown = open || Boolean(over); // over a limit, the list opens on its own
  const disabled = read.view !== 'ready' || !sum.ids.length || Boolean(over) || making;
  // Over a limit, the reason for the greyed-out Download sits above the buttons, always in view (FD-1).
  const limit = !dropped && read.view === 'ready' && sum.ready > 0 ? mp.limitLine(sum, over) : null;
  const prepareView = {
    count: waiting.length,
    uses: mp.usesLine(feedbackCost(me, waiting.length)),
    busy: preparing,
    run: prepare,
  };

  return (
    <Dialog fullScreen={phone} fullWidth maxWidth="sm" onClose={cancel} open scroll="paper">
      <DialogTitle>{WORDS.title}</DialogTitle>
      <DialogContent dividers>
        {dropped ? (
          <div className="mst-mp-well" role="status">
            <div className="mst-mp-line">{dropped}</div>
          </div>
        ) : (
          <div className="mst-mp-body">
            <Well
              line={queued}
              list={list}
              onRead={() => load()}
              prepare={prepareView}
              progress={progress?.runs ? <ClassFeedbackLine inWindow jobId={jobId} rows={rows} /> : null}
              reading={reading}
              sum={sum}
              view={read.view}
            />
            <ChoiceCards
              legend={WORDS.paperLegend}
              name="mst-mp-version"
              onChange={setVersion}
              options={mp.VERSIONS}
              value={version}
            />
            <div className="mst-mp-file">
              <ChoiceCards
                legend={WORDS.fileLegend}
                name="mst-mp-format"
                onChange={setFormat}
                options={mp.FORMATS}
                value={format}
              />
              {format === 'pdf' ? (
                <FormControlLabel
                  control={
                    <Checkbox checked={doubleSided} onChange={(event) => setDoubleSided(event.target.checked)} />
                  }
                  label={
                    <span>
                      <span className="mst-mp-check-title">{WORDS.doubleSided}</span>
                      <span className="mst-mp-check-help">{WORDS.doubleSidedHelp}</span>
                    </span>
                  }
                  sx={{ alignItems: 'flex-start', m: 0, '& .MuiCheckbox-root': { mt: '-9px' } }}
                />
              ) : null}
            </div>
            {read.view === 'ready' && sum.ready > 0 ? (
              <div className="mst-mp-students" ref={studentsRef}>
                <div className="mst-mp-students-head">
                  <span>
                    <span className="mst-mp-students-label">{WORDS.students}</span> · {mp.studentsLine(sum, listShown)}
                  </span>
                  {over ? null : (
                    <Button data-mst="marked-papers-choose" onClick={() => setOpen(!open)} size="small">
                      {open ? WORDS.hide : WORDS.choose}
                    </Button>
                  )}
                </div>
                {listShown ? (
                  <StudentList
                    groupLabel={assessmentOnly ? WORDS.inAssessment : WORDS.notMatched}
                    ids={sum.ids}
                    list={list}
                    onTick={(id) => tick(mp.toggled(list, picked, id))}
                    onTickAll={() => tick(mp.toggledAll(list, picked))}
                    version={version}
                  />
                ) : null}
              </div>
            ) : null}
          </div>
        )}
      </DialogContent>
      <DialogActions>
        {limit ? (
          <div className="mst-mp-limit" role="status">
            {limit}
          </div>
        ) : null}
        {error ? (
          <div className="mst-mp-error" role="alert">
            {error}
          </div>
        ) : null}
        {dropped ? (
          <Button onClick={onClose} variant="contained">
            {WORDS.close}
          </Button>
        ) : (
          <>
            <Button onClick={cancel}>{WORDS.cancel}</Button>
            <Button
              data-mst="marked-papers-download"
              disabled={disabled}
              onClick={download}
              startIcon={making ? <CircularProgress aria-hidden="true" size={16} /> : null}
              variant="contained"
            >
              {making ? WORDS.making : mp.downloadLabel(sum, disabled)}
            </Button>
          </>
        )}
      </DialogActions>
    </Dialog>
  );
}

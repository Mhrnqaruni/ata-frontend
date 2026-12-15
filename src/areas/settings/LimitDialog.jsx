// The limit dialog (Phase 1.53, design §3.8): the one place a plan refusal shows. A title, one main line, the choices that
// apply as action rows, who can help in an organisation, and one footer button. It stays a centred dialog on phones.
// Area: settings

import { Button, ButtonBase, Dialog, DialogActions, DialogContent, DialogTitle, Link } from '@mui/material';
import ChevronRightRounded from '@mui/icons-material/ChevronRightRounded';
import MailOutlineRounded from '@mui/icons-material/MailOutlineRounded';
import RemoveCircleOutlineRounded from '@mui/icons-material/RemoveCircleOutlineRounded';
import TrendingUpRounded from '@mui/icons-material/TrendingUpRounded';
import WorkspacePremiumOutlined from '@mui/icons-material/WorkspacePremiumOutlined';
import './limit.css';

const ICONS = {
  fewer: RemoveCircleOutlineRounded,
  contact: MailOutlineRounded,
  upgrade: TrendingUpRounded,
  plans: WorkspacePremiumOutlined,
};

function ActionRow({ row, onClick, href }) {
  const Icon = ICONS[row.id];
  return (
    <ButtonBase
      className="mst-limit-row"
      component={href ? 'a' : 'button'}
      data-mst={`limit-${row.id}`}
      href={href}
      onClick={onClick}
      rel={href ? 'noopener noreferrer' : undefined}
      target={href?.startsWith('https:') ? '_blank' : undefined}
    >
      <span aria-hidden="true" className="mst-limit-tile">
        <Icon />
      </span>
      <span className="mst-limit-text">
        <span className="mst-limit-title">{row.title}</span>
        <span className="mst-limit-line">{row.line}</span>
      </span>
      <ChevronRightRounded aria-hidden="true" className="mst-limit-chevron" />
    </ButtonBase>
  );
}

/**
 * `view` is limitCopy's; `contact` the support link; `onFewer` takes the teacher back to remove papers (or prepares fewer
 * students); `onUpgrade` opens the plan page; `onPlans` the plans page (Phase 1.67); `onClose` closes.
 */
export default function LimitDialog({ view, contact, onFewer, onUpgrade = () => {}, onPlans = () => {}, onClose }) {
  const press = { fewer: onFewer, upgrade: onUpgrade, plans: onPlans };
  return (
    <Dialog
      aria-labelledby="limit-title"
      onClose={onClose}
      open
      PaperProps={{ className: 'mst-limit', 'data-mst': 'limit-dialog' }}
    >
      <DialogTitle id="limit-title">{view.title}</DialogTitle>
      <DialogContent>
        <p className="mst-limit-main">{view.main}</p>
        {view.back ? (
          <p className="mst-limit-sub" data-mst="limit-back">
            {view.back.text}
            {view.back.link ? contact ? <Link href={contact}>{view.back.link}</Link> : view.back.link : null}
            {view.back.link ? '.' : null}
          </p>
        ) : null}
        {view.sub ? <p className="mst-limit-sub">{view.sub}</p> : null}
        {view.rows.length ? (
          <div className="mst-limit-rows">
            {view.rows.map((row) => (
              <ActionRow
                href={row.id === 'contact' ? contact : undefined}
                key={row.id}
                onClick={press[row.id] ?? onClose}
                row={row}
              />
            ))}
          </div>
        ) : null}
        {view.adminLine ? <p className="mst-limit-admins">{view.adminLine}</p> : null}
      </DialogContent>
      <DialogActions>
        <Button data-mst={`limit-${view.footer.id}`} onClick={onClose}>
          {view.footer.label}
        </Button>
      </DialogActions>
    </Dialog>
  );
}

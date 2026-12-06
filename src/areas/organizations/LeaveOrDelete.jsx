// The admin's last card, "Leave or delete" (Phase 1.52 S4.4; design §3.8): Leave as 1.51 has it, then Delete ⟨Org⟩ with what
// it ends, and a red outlined Delete organisation that asks for the name first.
// Area: organizations

import { useState } from 'react';
import { Button } from '@mui/material';
import DeleteOrganizationDialog from './DeleteOrganizationDialog';
import LeaveSection from './LeaveSection';
import { DELETE } from './orgWords';
import './organization.css';

/** `organization` is { id, name }; `block` is leaveBlock's; `teachers` is how many teachers the organisation has. */
export default function LeaveOrDelete({ organization, block, teachers, paidPlan = false }) {
  const [deleting, setDeleting] = useState(false);
  return (
    <section className="mst-g1 mst-rim mst-org-danger" data-mst="leave-or-delete">
      <h2 className="mst-card-title">{DELETE.cardTitle}</h2>
      <LeaveSection block={block} organization={organization} />
      <div className="mst-org-delete">
        <div>
          <h3>{DELETE.rowTitle(organization.name)}</h3>
          <p>{DELETE.rowLine}</p>
        </div>
        <Button
          className="mst-org-delete-button"
          color="error"
          data-mst="delete-organisation"
          onClick={() => setDeleting(true)}
          variant="outlined"
        >
          {DELETE.button}
        </Button>
      </div>
      {deleting ? (
        <DeleteOrganizationDialog
          onClose={() => setDeleting(false)}
          organization={organization}
          paidPlan={paidPlan}
          teachers={teachers}
        />
      ) : null}
    </section>
  );
}

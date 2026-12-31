// "What’s new" on the organisation's page, for 30 days (Phase 1.58; design.md 3.6; SOT-10): what colleagues brought or took back,
// who teaches the same students, and whose quizzes aren't shared any more. The server picks what concerns this teacher.
// Area: space_moves

import { NEWS } from './offerWords';
import { useMoves } from './queries';

/** The card, or nothing without news. */
export default function WhatsNew() {
  const news = (useMoves().data?.news ?? []).filter(({ count }) => count); // work with no class isn't counted
  if (!news.length) return null;
  return (
    <section className="mst-org-section" data-mst="whats-new">
      <h2 className="mst-card-title">{NEWS.title}</h2>
      <ul className="mst-g1 mst-rim mst-org-lines">
        {news.map((each, index) => (
          <li key={index}>
            <span>
              <strong>{each.teacher}</strong>
              {NEWS[each.kind](each)}
            </span>
          </li>
        ))}
      </ul>
    </section>
  );
}

// A card of a billing form: a heading (with a quiet note), then its fields in a grid. Plan, plan settings and the
// action dialogs all lay out their fields the same way.
// Area: owner

export default function FormSection({ id, title, note, children }) {
  return (
    <section className="owner-card owner-section" id={id}>
      <header className="mst-card-head owner-card-head">
        <h2>
          {title} {note ? <span className="owner-head-note">{note}</span> : null}
        </h2>
      </header>
      <div className="owner-form">{children}</div>
    </section>
  );
}

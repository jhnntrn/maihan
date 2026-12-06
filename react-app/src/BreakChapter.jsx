import { formatPeriodLength, periodDays, periodRange } from "./eventModel";

const DAY_FORMAT = { year: "numeric", month: "long", day: "numeric" };

// A break sits outside the month groups: the timeline line breaks into a gap
// sized to how long it lasted, with a diary page pinned in the middle.
export default function BreakChapter({ event, locale = "en-US", onOpenPhoto }) {
  const { start, end } = periodRange(event);
  const lastDay = new Date(start);
  lastDay.setDate(lastDay.getDate() - 1);
  const format = (date) => date.toLocaleDateString(locale, DAY_FORMAT);
  const lastInclusive = new Date(end);
  lastInclusive.setDate(lastInclusive.getDate() - 1);
  const days = periodDays(event);
  const gap = Math.min(220, Math.max(48, Math.round(days * 1.4)));
  const pictures = (event.pictures || []).slice(0, 3);

  return (
    <section
      className="break-chapter"
      data-event-id={event.time}
      data-progress-key={event.progressKey}
      aria-label={`A break: ${format(start)} to ${format(lastInclusive)}`}
      style={{ "--break-gap": `${gap}px` }}
    >
      <span className="break-marker">
        {format(lastDay)}
      </span>
      <div className="break-gap" aria-hidden="true" />
      <article className="break-page">
        <span className="break-tape break-tape-left" aria-hidden="true" />
        <span className="break-tape break-tape-right" aria-hidden="true" />
        <p className="break-page-date">
          {format(start)} – {format(lastInclusive)} ·{" "}
          {formatPeriodLength(event)} apart
        </p>
        <h3 className="break-page-title">{event.name}</h3>
        {event.description ? (
          <p className="break-page-text">{event.description}</p>
        ) : null}
        {pictures.length ? (
          <div className="break-page-photos">
            {pictures.map((src, index) => (
              <button
                key={`${index}-${src.slice(-24)}`}
                type="button"
                onClick={() => onOpenPhoto?.(src)}
                aria-label={`${event.name} photo ${index + 1}`}
              >
                <img src={src} alt="" loading="lazy" />
              </button>
            ))}
          </div>
        ) : null}
      </article>
      <div className="break-gap" aria-hidden="true" />
      <span className="break-dot" aria-hidden="true" />
      <span className="break-marker break-marker-end">
        <strong>Together again</strong>
        <span>{format(end)}</span>
      </span>
    </section>
  );
}

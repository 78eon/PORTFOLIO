export default function PublishReview({
  published,
  reviewed,
  onReviewed,
  sensitiveReviewed,
  onSensitiveReviewed,
}) {
  if (!published)
    return (
      <p className="evidence-help">
        This report will be saved as an unpublished draft. Private evidence
        stays in the admin library.
      </p>
    )
  return (
    <fieldset className="evidence-publish-review">
      <legend>Publication review</legend>
      <p>
        Publication makes report text and selected public screenshots visible to
        everyone. Imported originals remain private.
      </p>
      <label>
        <input
          type="checkbox"
          checked={reviewed}
          onChange={(e) => onReviewed(e.target.checked)}
        />
        I reviewed the report, links and screenshots for sensitive information
        and resolved private or broken evidence references.
      </label>
      <label>
        <input
          type="checkbox"
          checked={sensitiveReviewed}
          onChange={(e) => onSensitiveReviewed(e.target.checked)}
        />
        Any personal information or private network examples are sanitised or
        authorised for public disclosure.
      </label>
    </fieldset>
  )
}

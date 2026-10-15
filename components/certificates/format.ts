/** "2 October 2026": the issue date as printed on certificates (UTC, so it never shifts). */
export function formatIssueDate(issuedAt: number): string {
  return new Intl.DateTimeFormat("en-GB", {
    day: "numeric",
    month: "long",
    year: "numeric",
    timeZone: "UTC",
  }).format(new Date(issuedAt));
}

/** Grey stand-in for a block that is not there yet (SPEC 8 "Loading states"). */
const SHAPE = "animate-pulse rounded-control bg-border";

/**
 * The practice workbench's shape while a variant renders (follow-up pass: a one-line "Loading…"
 * here measured a 0.17 layout shift at 360 px when the workbench replaced it, the footer jumping
 * from mid-screen to below the fold). The blocks take the loaded page's sizes at 360 and 1280
 * px (measured on two families): the variant bar, the breadcrumb, the title and its meta line,
 * the statement column, the code column (its header, the 18rem editor with its note line and the
 * Run/Submit bar) and the study card, so the footer starts where it will stay.
 */
export default function LoadingPractice() {
  return (
    <div role="status" aria-busy="true" data-testid="practice-loading">
      <span className="sr-only">Loading your practice variant…</span>
      <div aria-hidden>
        <div className="mx-auto max-w-7xl px-4 pt-6">
          <div className="flex min-h-[9rem] flex-wrap items-center justify-between gap-3 rounded-card border border-border bg-surface p-4 lg:min-h-[5.0625rem]">
            <div className="w-full max-w-md space-y-2">
              <div className={`h-5 w-64 max-w-full ${SHAPE}`} />
              <div className={`h-3 w-full ${SHAPE}`} />
            </div>
            <div className="flex gap-2">
              <div className={`h-9 w-32 ${SHAPE}`} />
              <div className={`h-9 w-32 ${SHAPE}`} />
            </div>
          </div>
        </div>
        <div className="mx-auto max-w-7xl px-4 py-6">
          <div className={`h-5 w-24 ${SHAPE}`} />
          <div className="mt-2 space-y-2">
            <div className={`h-[4.5rem] w-full max-w-xl sm:h-10 ${SHAPE}`} />
            <div className={`h-[1.375rem] w-56 max-w-full ${SHAPE}`} />
          </div>
          <div className="mt-6 grid grid-cols-1 gap-8 lg:grid-cols-2">
            <div className="min-h-[35rem] space-y-4 lg:min-h-[27.75rem]">
              <div className="max-w-prose space-y-2">
                <div className={`h-4 w-full ${SHAPE}`} />
                <div className={`h-4 w-11/12 ${SHAPE}`} />
                <div className={`h-4 w-2/3 ${SHAPE}`} />
              </div>
              <div className="h-32 rounded-card border border-border bg-surface" />
              <div className={`h-6 w-28 ${SHAPE}`} />
              <div className="h-11 rounded-card border border-border bg-surface" />
              <div className="h-11 rounded-card border border-border bg-surface" />
            </div>
            <div className="min-h-[32rem] space-y-3 lg:min-h-0">
              <div className="flex min-h-20 items-start justify-between gap-2 sm:min-h-9">
                <div className={`h-7 w-28 ${SHAPE}`} />
                <div className={`h-8 w-48 ${SHAPE}`} />
              </div>
              <div>
                <div className="h-[18rem] rounded-control border border-border bg-surface" />
                <div className="mt-1 h-4" />
              </div>
              <div className="flex gap-2">
                <div className={`h-11 w-28 ${SHAPE}`} />
                <div className={`h-11 w-24 ${SHAPE}`} />
              </div>
            </div>
          </div>
        </div>
        <div className="mx-auto max-w-7xl px-4 pb-10">
          <div className="min-h-[16.75rem] space-y-4 rounded-card border border-border bg-surface p-5 lg:min-h-[14.25rem]">
            <div className={`h-7 w-56 max-w-full ${SHAPE}`} />
            <div className={`h-4 w-full max-w-prose ${SHAPE}`} />
            <div className={`h-9 w-48 ${SHAPE}`} />
          </div>
        </div>
      </div>
    </div>
  );
}

import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

/**
 * Masthead for inner pages: one large title, then the introduction with an
 * optional action at the far edge. On phones the action follows the text.
 */
export function PageHeader({
  title,
  deck,
  meta,
  action,
  className,
}: {
  title: ReactNode;
  deck?: ReactNode;
  /** Short facts shown under the deck: counts, cadence, sources. */
  meta?: string[];
  /** Optional call to action beside the deck. */
  action?: ReactNode;
  className?: string;
}) {
  return (
    <header
      className={cn(
        "editorial-heading",
        className,
      )}
    >
      <h1>{title}</h1>
      {(deck || meta || action) && (
        <div className="heading-body">
          <div>
            {deck && <div className="heading-deck">{deck}</div>}
            {meta && meta.length > 0 && <p className="heading-note">{meta.join(", ")}</p>}
          </div>
          {action}
        </div>
      )}
    </header>
  );
}

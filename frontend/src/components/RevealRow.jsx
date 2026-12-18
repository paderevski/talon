import { useEffect, useRef, useState } from "react";

// Must match the row-conceal animation in styles.css.
const CLOSE_MS = 180;

function prefersReducedMotion() {
  return typeof window !== "undefined" && window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
}

// A table row that opens under another row (edit form, budget panel, class
// members, job detail). Opening, its content grows from zero height and fades
// in, so the rows below slide down instead of jumping; closing plays the same
// in reverse, then the row goes. While it closes it keeps showing the content
// it had when open (the caller has usually dropped it by then) and ignores
// clicks. A timer, not animationend, removes it, so it cannot get stuck.
// The clip hides overflow only while it moves, so focus rings and wide
// content are not cut off. bodyClassName carries the cell's padding: padding
// on the growing box itself would show before the content does.
export default function RevealRow({ open, colSpan, className, bodyClassName, id, children }) {
  const [wasOpen, setWasOpen] = useState(open);
  const [isClosing, setIsClosing] = useState(false);
  const [isSettled, setIsSettled] = useState(false);
  const lastChildren = useRef(children);
  if (open) lastChildren.current = children;

  // Adjust state while rendering when open flips (React's documented pattern),
  // so the first closed render already shows the closing state.
  if (open !== wasOpen) {
    setWasOpen(open);
    setIsSettled(false);
    setIsClosing(!open && !prefersReducedMotion());
  }

  useEffect(() => {
    if (!isClosing) return undefined;
    const timer = setTimeout(() => setIsClosing(false), CLOSE_MS);
    return () => clearTimeout(timer);
  }, [isClosing]);

  if (!open && !isClosing) return null;

  const revealClass = ["row-reveal", open ? (isSettled ? "row-reveal-done" : "") : "row-reveal-closing"]
    .filter(Boolean)
    .join(" ");
  return (
    <tr className={className} id={id}>
      <td colSpan={colSpan}>
        <div
          className={revealClass}
          onAnimationEnd={(event) => {
            // Only its own opening animation, not one bubbling up from inside.
            if (open && event.target === event.currentTarget) setIsSettled(true);
          }}
        >
          <div className="row-reveal-clip">
            <div className={bodyClassName}>{open ? children : lastChildren.current}</div>
          </div>
        </div>
      </td>
    </tr>
  );
}

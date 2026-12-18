import { useState } from "react";

// Content of a table row that opens under another row (edit form, budget
// panel, class members, job detail). It grows from zero height and fades in,
// so the rows below slide down instead of jumping. The clip only hides
// overflow while it grows, so focus rings and wide content are not cut off
// afterwards. className carries the cell's padding: padding on the growing
// box itself would show before the content does.
export default function RowReveal({ className, children }) {
  const [isDone, setIsDone] = useState(false);
  return (
    <div className={`row-reveal${isDone ? " row-reveal-done" : ""}`} onAnimationEnd={(event) => {
        // Only its own animation, not one bubbling up from inside the panel.
        if (event.target === event.currentTarget) setIsDone(true);
      }}>
      <div className="row-reveal-clip">
        <div className={className}>{children}</div>
      </div>
    </div>
  );
}

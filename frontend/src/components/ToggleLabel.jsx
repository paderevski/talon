// Label for a button that opens a panel and reads Close while it is open.
// Both labels share one grid cell and only one is visible, so the button
// keeps the width of the longer one and its table column never shifts.
export default function ToggleLabel({ open, label, openLabel = "Close" }) {
  return (
    <span className="toggle-label">
      <span aria-hidden={open || undefined} className={open ? "toggle-label-off" : undefined}>{label}</span>
      <span aria-hidden={!open || undefined} className={open ? undefined : "toggle-label-off"}>{openLabel}</span>
    </span>
  );
}

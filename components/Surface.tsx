import { Button, Glass, SegmentedControl } from "glisse";
import type { ButtonHTMLAttributes, HTMLAttributes, ReactNode } from "react";

/** A panel that is real Liquid Glass (Glisse) in the glass themes, and a normal card otherwise. */
export function Surface({ glass, className = "", children, ...rest }: HTMLAttributes<HTMLElement> & { glass: boolean; children: ReactNode }) {
  return glass
    ? <Glass variant="regular" className={`pane ${className}`} {...rest}>{children}</Glass>
    : <section className={`card ${className}`} {...rest}>{children}</section>;
}

export function Choice({ glass, label, value, items, onPick }: {
  glass: boolean; label: string; value: string; items: [string, string][]; onPick: (value: string) => void;
}) {
  if (glass) {
    return <SegmentedControl size="lg" aria-label={label} value={value} onValueChange={onPick} items={items.map(([v, l]) => ({ value: v, label: l }))} />;
  }
  return (
    <div className="segmented" role="group" aria-label={label}>
      {items.map(([v, l]) => <button key={v} aria-pressed={value === v} onClick={() => onPick(v)}>{l}</button>)}
    </div>
  );
}

export function Act({ glass, primary, children, ...rest }: ButtonHTMLAttributes<HTMLButtonElement> & { glass: boolean; primary?: boolean }) {
  return glass
    ? <Button variant={primary ? "filled" : "glass"} size="lg" {...rest}>{children}</Button>
    : <button className={primary ? "primary big" : ""} {...rest}>{children}</button>;
}

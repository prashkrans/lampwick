import { Button } from "glisse";
import { createContext, forwardRef, useContext, type ButtonHTMLAttributes } from "react";

/** True when the app's buttons should be Glisse's Liquid Glass ones. */
export const GlassButtons = createContext(false);

/** An ordinary action button: Glisse glass when that style is on, a plain button for the CSS styles. */
const Btn = forwardRef<HTMLButtonElement, ButtonHTMLAttributes<HTMLButtonElement>>(function Btn({ className = "", ...rest }, ref) {
  const glass = useContext(GlassButtons);
  if (!glass) return <button ref={ref} className={className || undefined} {...rest} />;
  const words = className.split(" ").filter(Boolean);
  const on = words.includes("primary") || rest["aria-pressed"] === true;
  const others = words.filter((w) => w !== "primary" && w !== "big").join(" ");
  return <Button ref={ref} {...rest} className={others || undefined} size={words.includes("big") ? "lg" : "md"} variant={on ? "filled" : "glass"} />;
});
export default Btn;

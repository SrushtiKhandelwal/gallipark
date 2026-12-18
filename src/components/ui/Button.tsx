import Link from "next/link";
import type { ComponentProps } from "react";

type Variant = "primary" | "secondary" | "ghost" | "danger" | "inverse";
type Size = "sm" | "md" | "lg" | "xl";

const VARIANTS: Record<Variant, string> = {
  /** Solid parking-sign blue. One per screen, for the main action. */
  primary: "bg-accent text-white hover:bg-accent-hover active:bg-accent-deep disabled:bg-line-strong disabled:text-white",
  /** White with a hairline: everything else. */
  secondary: "bg-surface text-ink border border-line-strong hover:bg-wash hover:border-faint/40 disabled:text-faint disabled:hover:bg-surface",
  ghost: "text-ink hover:bg-wash disabled:text-faint",
  danger: "bg-surface text-full border border-line-strong hover:bg-full-soft",
  /** White on the solid blue brand band. */
  inverse: "bg-white text-accent-deep hover:bg-accent-soft disabled:opacity-70",
};
const SIZES: Record<Size, string> = {
  sm: "h-9 px-3 text-sm rounded-lg",
  md: "h-11 px-4 text-[15px] rounded-xl",
  lg: "h-14 px-5 text-[17px] rounded-xl",
  xl: "h-16 px-6 text-lg rounded-2xl",
};

export function buttonClass(variant: Variant = "primary", size: Size = "md", extra = "") {
  return `gp-press inline-flex items-center justify-center gap-2 font-semibold tracking-[-0.005em] disabled:cursor-not-allowed select-none ${VARIANTS[variant]} ${SIZES[size]} ${extra}`;
}

export function Button({ variant = "primary", size = "md", className = "", ...props }: ComponentProps<"button"> & { variant?: Variant; size?: Size }) {
  return <button type="button" className={buttonClass(variant, size, className)} {...props} />;
}

export function ButtonLink({ variant = "primary", size = "md", className = "", ...props }: ComponentProps<typeof Link> & { variant?: Variant; size?: Size }) {
  return <Link className={buttonClass(variant, size, className)} {...props} />;
}

import type { ReactNode, SVGProps } from "react";

/**
 * Jarvis line-icon base.
 *
 * Every product icon is a thin wrapper over this: a 24×24 viewBox, 1.6px stroke,
 * `currentColor`, round joins, no fill. Callers control color via CSS `color`
 * and size via the `size` prop, so an icon inherits foreground color from its
 * context (nav item, button, status row) exactly like text does.
 *
 * These are Jarvis-owned assets. They are NOT Astryx primitives and do not pass
 * through the Astryx wrapper — Astryx has no product icon set, and navigation
 * must not fall back to emoji glyphs (uncontrollable weight/color/focus).
 */
export interface IconProps extends Omit<SVGProps<SVGSVGElement>, "children"> {
  /** Pixel size for both width and height. Default 16 (nav/inline). */
  size?: number;
  /** Accessible label. When omitted the icon is `aria-hidden` (decorative). */
  title?: string;
}

interface BaseIconProps extends IconProps {
  children: ReactNode;
}

export function JarvisIcon({ size = 16, title, children, ...rest }: BaseIconProps) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.6}
      strokeLinecap="round"
      strokeLinejoin="round"
      role={title ? "img" : undefined}
      aria-hidden={title ? undefined : true}
      aria-label={title}
      focusable={false}
      {...rest}
    >
      {title ? <title>{title}</title> : null}
      {children}
    </svg>
  );
}

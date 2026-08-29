import { JarvisIcon, type IconProps } from "./icon-base";

/**
 * Jarvis Code icon set — line icons on a 24×24 grid, 1.6px stroke, currentColor.
 * Paths match the approved `jarvis-code-icons` design reference.
 *
 * Naming maps to product concepts, not glyph shapes, so a concept can be
 * re-drawn without renaming its usages.
 */

export function TasksIcon(props: IconProps) {
  return (
    <JarvisIcon {...props}>
      <path d="M4 6h10M4 12h10M4 18h10" />
      <path d="M18 5l2 2 3-4" />
      <circle cx="19" cy="12" r="1.3" />
      <circle cx="19" cy="18" r="1.3" />
    </JarvisIcon>
  );
}

export function AutomationsIcon(props: IconProps) {
  return (
    <JarvisIcon {...props}>
      <path d="M13 3L5 13h5l-1 8 8-10h-5l1-8z" />
    </JarvisIcon>
  );
}

export function ProjectIcon(props: IconProps) {
  return (
    <JarvisIcon {...props}>
      <path d="M3 7a2 2 0 0 1 2-2h4l2 2h6a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V7z" />
    </JarvisIcon>
  );
}

export function ConversationIcon(props: IconProps) {
  return (
    <JarvisIcon {...props}>
      <path d="M4 5h16v10H9l-4 4V5z" />
    </JarvisIcon>
  );
}

export function RuntimeIcon(props: IconProps) {
  return (
    <JarvisIcon {...props}>
      <rect x="7" y="7" width="10" height="10" rx="2" />
      <path d="M10 2v3M14 2v3M10 19v3M14 19v3M2 10h3M2 14h3M19 10h3M19 14h3" />
    </JarvisIcon>
  );
}

export function SaveIcon(props: IconProps) {
  return (
    <JarvisIcon {...props}>
      <path d="M5 3h11l3 3v13a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V4a1 1 0 0 1 1-1Z" />
      <path d="M8 3v5h7V3" />
      <rect x="8" y="13" width="8" height="6" rx="1" />
    </JarvisIcon>
  );
}

export function RunIcon(props: IconProps) {
  return (
    <JarvisIcon {...props}>
      <path d="M8 5.5v13a1 1 0 0 0 1.5.87l11-6.5a1 1 0 0 0 0-1.74l-11-6.5A1 1 0 0 0 8 5.5Z" />
    </JarvisIcon>
  );
}

export function HarnessIcon(props: IconProps) {  return (
    <JarvisIcon {...props}>
      <path d="M12 3 3 7.5 12 12l9-4.5L12 3Z" />
      <path d="M3 12l9 4.5L21 12" />
      <path d="M3 16.5 12 21l9-4.5" />
    </JarvisIcon>
  );
}

export function MemoryIcon(props: IconProps) {  return (
    <JarvisIcon {...props}>
      <path d="M6 3h11a1 1 0 0 1 1 1v16a1 1 0 0 1-1 1H6a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2Z" />
      <path d="M4 17h14" />
      <path d="M8 7h6M8 11h6" />
    </JarvisIcon>
  );
}

export function WorktreeIcon(props: IconProps) {
  return (    <JarvisIcon {...props}>
      <circle cx="6" cy="5" r="2.2" />
      <circle cx="6" cy="19" r="2.2" />
      <circle cx="18" cy="9" r="2.2" />
      <path d="M6 7v10M6 12h6a6 6 0 0 0 6-3" />
    </JarvisIcon>
  );
}

export function ReviewIcon(props: IconProps) {
  return (
    <JarvisIcon {...props}>
      <path d="M5 4v16M5 8h6M8 5v6" />
      <path d="M13 16h6" />
      <path d="M19 13v6" />
    </JarvisIcon>
  );
}

export function SourceControlIcon(props: IconProps) {
  return (
    <JarvisIcon {...props}>
      <circle cx="6" cy="6" r="2.2" />
      <circle cx="6" cy="18" r="2.2" />
      <circle cx="17" cy="12" r="2.2" />
      <path d="M6 8v8M8 6h5a2 2 0 0 1 2 2v2" />
    </JarvisIcon>
  );
}

export function SettingsIcon(props: IconProps) {
  return (
    <JarvisIcon {...props}>
      <circle cx="12" cy="12" r="3.2" />
      <path d="M12 2.5v3M12 18.5v3M2.5 12h3M18.5 12h3M5.2 5.2l2.1 2.1M16.7 16.7l2.1 2.1M18.8 5.2l-2.1 2.1M7.3 16.7l-2.1 2.1" />
    </JarvisIcon>
  );
}

export function SidebarLeftIcon(props: IconProps) {
  return (
    <JarvisIcon {...props}>
      <rect x="3" y="4" width="18" height="16" rx="2" />
      <path d="M9 4v16" />
    </JarvisIcon>
  );
}

export function SidebarRightIcon(props: IconProps) {
  return (
    <JarvisIcon {...props}>
      <rect x="3" y="4" width="18" height="16" rx="2" />
      <path d="M15 4v16" />
    </JarvisIcon>
  );
}

export function CommandIcon(props: IconProps) {
  return (
    <JarvisIcon {...props}>      <rect x="3" y="4" width="18" height="16" rx="2" />
      <path d="M8 10l2 2-2 2M13 14h3" />
    </JarvisIcon>
  );
}

export function ApprovalIcon(props: IconProps) {
  return (
    <JarvisIcon {...props}>
      <path d="M12 3l7 3v5c0 5-3 8-7 10-4-2-7-5-7-10V6l7-3z" />
      <path d="M9 12l2 2 4-4" />
    </JarvisIcon>
  );
}

/** The ◯~◯ Jarvis mark — you on the left, the agent on the right, the signal between. */
export function JarvisMarkIcon(props: IconProps) {
  return (
    <JarvisIcon {...props}>
      <circle cx="6" cy="12" r="3" />
      <circle cx="18" cy="12" r="3" />
      <path d="M10 12q2-2.5 4 0" />
    </JarvisIcon>
  );
}

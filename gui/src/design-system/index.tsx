import type { ComponentProps, ReactNode } from "react";
import { AppShell } from "@astryxdesign/core/AppShell";
import { Badge } from "@astryxdesign/core/Badge";
import { Button } from "@astryxdesign/core/Button";
import {
  ChatComposer,
  ChatMessage,
  ChatMessageBubble,
  ChatMessageList,
  ChatSystemMessage,
} from "@astryxdesign/core/Chat";
import { Card, Layout, LayoutContent, LayoutPanel, Section } from "@astryxdesign/core/Layout";
import { EmptyState } from "@astryxdesign/core/EmptyState";
import { SideNav, SideNavHeading, SideNavItem, SideNavSection } from "@astryxdesign/core/SideNav";
import { StatusDot } from "@astryxdesign/core/StatusDot";
import { Tab, TabList } from "@astryxdesign/core/TabList";
import { Text } from "@astryxdesign/core/Text";
import { Theme } from "@astryxdesign/core/theme";
import { neutralTheme } from "@astryxdesign/theme-neutral/built";

export type JarvisThemeMode = "product";

interface JarvisThemeProps {
  children: ReactNode;
  mode?: JarvisThemeMode;
}

export function JarvisTheme({ children, mode = "product" }: JarvisThemeProps) {
  return (
    <Theme theme={neutralTheme} mode="dark">
      <div className="jarvis-theme-root" data-jarvis-theme={mode}>
        {children}
      </div>
    </Theme>
  );
}

export type ActionButtonProps = ComponentProps<typeof Button>;

export function ActionButton(props: ActionButtonProps) {
  return <Button {...props} />;
}

export {
  AppShell,
  Badge,
  Button,
  Card,
  ChatComposer,
  ChatMessage,
  ChatMessageBubble,
  ChatMessageList,
  ChatSystemMessage,
  EmptyState,
  Layout,
  LayoutContent,
  LayoutPanel,
  Section,
  SideNav,
  SideNavHeading,
  SideNavItem,
  SideNavSection,
  StatusDot,
  Tab,
  TabList,
  Text,
};

export type { ChatComposerProps, ChatMessageSender } from "@astryxdesign/core/Chat";

// Jarvis-owned line-icon set (not an Astryx primitive; navigation must not use emoji).
export {
  JarvisIcon,
  type IconProps,
  TasksIcon,
  AutomationsIcon,
  ProjectIcon,
  ConversationIcon,
  RuntimeIcon,
  HarnessIcon,
  RunIcon,
  SaveIcon,
  MemoryIcon,
  WorktreeIcon,
  ReviewIcon,
  SourceControlIcon,
  SettingsIcon,
  CommandIcon,
  ApprovalIcon,
  JarvisMarkIcon,
  SidebarLeftIcon,
  SidebarRightIcon,
} from "./icons";

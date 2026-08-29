import { describe, expect, it } from "vitest";
import { render } from "@testing-library/react";
import {
  RuntimeIcon,
  WorktreeIcon,
  JarvisMarkIcon,
  ConversationIcon,
} from "./index";

describe("Jarvis icon set", () => {
  it("renders an inline SVG on the 24×24 grid with currentColor stroke", () => {
    const { container } = render(<RuntimeIcon />);
    const svg = container.querySelector("svg");
    expect(svg).not.toBeNull();
    expect(svg?.getAttribute("viewBox")).toBe("0 0 24 24");
    expect(svg?.getAttribute("stroke")).toBe("currentColor");
    expect(svg?.getAttribute("fill")).toBe("none");
  });

  it("is decorative (aria-hidden, no role) when no title is given", () => {
    const { container } = render(<ConversationIcon />);
    const svg = container.querySelector("svg");
    expect(svg?.getAttribute("aria-hidden")).toBe("true");
    expect(svg?.getAttribute("role")).toBeNull();
  });

  it("becomes a labeled image with a <title> when a title is given", () => {
    const { container, getByTitle } = render(<WorktreeIcon title="Worktree" />);
    const svg = container.querySelector("svg");
    expect(svg?.getAttribute("role")).toBe("img");
    expect(svg?.getAttribute("aria-label")).toBe("Worktree");
    expect(getByTitle("Worktree")).toBeTruthy();
  });

  it("applies the size prop to width and height", () => {
    const { container } = render(<JarvisMarkIcon size={22} />);
    const svg = container.querySelector("svg");
    expect(svg?.getAttribute("width")).toBe("22");
    expect(svg?.getAttribute("height")).toBe("22");
  });
});

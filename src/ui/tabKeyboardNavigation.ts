import type { KeyboardEvent } from "react";

export function handleTabKeyboardNavigation<T>(input: {
  event: KeyboardEvent<HTMLButtonElement>;
  tabs: readonly T[];
  currentIndex: number;
  onActivate: (tab: T) => void;
}): void {
  const { event, tabs, currentIndex, onActivate } = input;
  if (tabs.length === 0) return;

  let nextIndex: number;
  switch (event.key) {
    case "ArrowRight":
    case "ArrowDown":
      nextIndex = (currentIndex + 1) % tabs.length;
      break;
    case "ArrowLeft":
    case "ArrowUp":
      nextIndex = (currentIndex - 1 + tabs.length) % tabs.length;
      break;
    case "Home":
      nextIndex = 0;
      break;
    case "End":
      nextIndex = tabs.length - 1;
      break;
    default:
      return;
  }

  event.preventDefault();
  const tabButtons = event.currentTarget.parentElement?.querySelectorAll<HTMLButtonElement>(
    ':scope > [role="tab"]',
  );
  tabButtons?.[nextIndex]?.focus();
  onActivate(tabs[nextIndex]);
}

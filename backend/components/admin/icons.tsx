/** Line icons of the admin panel, drawn on a 24 px grid like Material Symbols. */

export const ICON_PATHS = {
  menu: "M4 7h16M4 12h16M4 17h16",
  search: "M4 10.5a6.5 6.5 0 1 0 13 0a6.5 6.5 0 1 0-13 0M15.5 15.5L20 20",
  check: "M5 12.5l4.2 4.2L19 7",
  arrowUp: "M12 18.5V6M6.5 11.5L12 6l5.5 5.5",
  arrowDown: "M12 5.5V18M6.5 12.5L12 18l5.5-5.5",
  arrowRight: "M5 12h13.5M13 6.5l5.5 5.5-5.5 5.5",
  chart: "M5 19.5V12M10 19.5V6M15 19.5V10M20 19.5V14",
  table: "M4 5h16v14H4zM4 10h16M4 14.5h16M10 10v9",
  overview: "M4 4h6.5v8.5H4zM13.5 4H20v5h-6.5zM13.5 12H20v8h-6.5zM4 15.5h6.5V20H4z",
  activity: "M3 12a9 9 0 1 0 18 0a9 9 0 1 0-18 0M12 7.5V12l3 2",
  people:
    "M5.5 8a3.5 3.5 0 1 0 7 0a3.5 3.5 0 1 0-7 0M2.5 19.5c.7-3.1 3.3-5 6.5-5s5.8 1.9 6.5 5M15.5 4.8a3.5 3.5 0 0 1 0 6.4M17.5 14.6c2 .6 3.4 2.4 4 4.9",
  home: "M4 10.2L12 4l8 6.2V20h-5.5v-5.5h-5V20H4z",
  star: "M12 3.8l2.5 5.1 5.6.8-4.05 3.95.95 5.6L12 16.6l-5 2.65.95-5.6L3.9 9.7l5.6-.8z",
  sparkle:
    "M12 3.5l1.6 4.9 4.9 1.6-4.9 1.6L12 16.5l-1.6-4.9L5.5 10l4.9-1.6zM18 15l.8 2.2 2.2.8-2.2.8L18 21l-.8-2.2-2.2-.8 2.2-.8z",
  feedback: "M4.5 5h15v10.5H10l-4.5 4v-4h-1zM8.5 9h7M8.5 12h4.5",
  pulse: "M3 12h4l2.5-6 5 12 2.5-6H21",
  flask:
    "M9.5 3.5h5M10.5 3.5v5.2L5 18.2a1.6 1.6 0 0 0 1.4 2.3h11.2a1.6 1.6 0 0 0 1.4-2.3l-5.5-9.5V3.5M7.4 14.5h9.2",
  personAdd:
    "M6.5 8a3.5 3.5 0 1 0 7 0a3.5 3.5 0 1 0-7 0M3.5 19.5c.7-3.1 3.3-5 6.5-5 1.5 0 2.8.4 3.9 1.1M18.5 13.5v6M15.5 16.5h6",
  list: "M9 6.5h11M9 12h11M9 17.5h11M4.5 6.5h.1M4.5 12h.1M4.5 17.5h.1",
  cart: "M3 4.5h2.4l2.3 10.5h9.8l2-7.5H6.4M9 19.5h.1M17 19.5h.1",
  link: "M10.5 13.5a4 4 0 0 0 5.6 0l2.9-2.9a4 4 0 0 0-5.6-5.6l-1 1M13.5 10.5a4 4 0 0 0-5.6 0l-2.9 2.9a4 4 0 0 0 5.6 5.6l1-1",
  chevronLeft: "M14.5 6l-6 6 6 6",
  chevronRight: "M9.5 6l6 6-6 6",
  close: "M6.5 6.5l11 11M17.5 6.5l-11 11",
  arrowLeft: "M19 12H5.5M11 6.5L5.5 12l5.5 5.5",
  phone: "M7.5 3h9v18h-9zM11 17.5h2",
  calendar: "M4 6h16v14H4zM4 10h16M8.5 3.5V7M15.5 3.5V7",
  clock: "M3 12a9 9 0 1 0 18 0a9 9 0 1 0-18 0M12 7.5V12l3 2",
  language:
    "M3 12a9 9 0 1 0 18 0a9 9 0 1 0-18 0M3.5 12h17M12 3c2.4 2.5 3.6 5.5 3.6 9s-1.2 6.5-3.6 9c-2.4-2.5-3.6-5.5-3.6-9S9.6 5.5 12 3",
  shield: "M12 3.5l7 2.8v5.4c0 4.2-2.9 7.4-7 8.8-4.1-1.4-7-4.6-7-8.8V6.3z",
  checkCircle: "M3 12a9 9 0 1 0 18 0a9 9 0 1 0-18 0M7.8 12.3l2.9 2.9 5.5-5.6",
  info: "M3 12a9 9 0 1 0 18 0a9 9 0 1 0-18 0M12 11v5.5M12 7.8v.2",
  warning: "M12 4.2l9 15.6H3zM12 10v4.2M12 17v.1",
  refresh: "M20 12a8 8 0 1 1-2.34-5.66L20 8.5M20 4v4.5h-4.5",
} as const;

export type IconName = keyof typeof ICON_PATHS;

export function Icon({
  name,
  size = 20,
  strokeWidth = 1.8,
  color = "currentColor",
}: {
  name: IconName;
  size?: number;
  strokeWidth?: number;
  color?: string;
}) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke={color}
      strokeWidth={strokeWidth}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      focusable="false"
    >
      <path d={ICON_PATHS[name]} />
    </svg>
  );
}

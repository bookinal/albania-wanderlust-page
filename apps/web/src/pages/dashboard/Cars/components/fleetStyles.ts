/**
 * Shared Tailwind classes for the fleet (cars list) dashboard page.
 * Light/dark values follow the dashboard palette; dark mode is the `dark`
 * class set by ThemeContext.
 */
export const fleet = {
  surface: "bg-white border border-[#e5e2de] dark:bg-[#111115] dark:border-[#2a2a30]",
  divider: "border-[#e5e2de] dark:border-[#2a2a30]",
  heading: "text-[#111115] dark:text-[#f0ece8]",
  sub: "text-[#6b6560] dark:text-[#9a9490]",
  body: "text-[#3a3530] dark:text-[#c8c4c0]",
  muted: "text-[#9a9490] dark:text-[#6a6460]",
  input:
    "w-full rounded-lg border border-[#d5d2ce] bg-white text-sm text-[#3a3530] outline-none transition-colors focus:border-[#E8192C] " +
    "dark:border-[#2a2a30] dark:bg-[#1a1a1f] dark:text-[#c8c4c0]",
  chip: "bg-[#f0ece8] text-[#3a3530] dark:bg-[#2a2a30] dark:text-[#c8c4c0]",
  accentSoft: "bg-[#E8192C]/[0.08] text-[#E8192C] hover:bg-[#E8192C]/[0.15] dark:bg-[#E8192C]/[0.12] dark:hover:bg-[#E8192C]/[0.22]",
} as const;

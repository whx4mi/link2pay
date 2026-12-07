import type { NavigationIcon as IconName } from '@/lib/navigation'
const paths: Record<IconName, string> = {
  overview: 'M3 3h7v7H3z M14 3h7v7h-7z M3 14h7v7H3z M14 14h7v7h-7z',
  stores: 'M3 10h18L19 3H5z M5 10v11h14V10 M9 21v-7h6v7',
  setup: 'm4 13 5 5L20 6 M4 5h5 M16 19h4',
  billing: 'M3 5h18v14H3z M3 10h18 M7 15h3',
  reports: 'M4 20h17 M7 16v-5 M12 16V4 M17 16V8',
  team: 'M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2 M16 3a4 4 0 0 1 0 8 M22 21v-2a4 4 0 0 0-3-3.87 M13 7a4 4 0 1 1-8 0 4 4 0 0 1 8 0',
  audit: 'M6 3h12v18H6z M9 8h6 M9 12h6 M9 16h4',
  orders: 'M6 3h12v18l-3-2-3 2-3-2-3 2z M9 8h6 M9 12h6',
  delivery: 'M1 4h13v13H1z M14 9h4l4 4v4h-8 M8 19a2 2 0 1 1-4 0 2 2 0 0 1 4 0 M20 19a2 2 0 1 1-4 0 2 2 0 0 1 4 0',
  catalog: 'M3 3h7v7H3z M14 3h7v7h-7z M3 14h7v7H3z M14 14h7v7h-7z',
  settings: 'M4 6h16 M4 12h16 M4 18h16 M8 3v6 M16 9v6 M10 15v6',
}
export default function NavigationIcon({ name }: { name: IconName }) {
  return <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d={paths[name]} /></svg>
}

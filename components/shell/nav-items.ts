import { CollectionIcon, HomeIcon, ListIcon, SearchIcon, StoreIcon } from "@/components/ui/icons";

export const NAV_ITEMS = [
  { href: "/", label: "Home", icon: HomeIcon, match: (p: string) => p === "/" },
  { href: "/explore", label: "Explore", icon: SearchIcon, match: (p: string) => p.startsWith("/explore") || p.startsWith("/cards") },
  { href: "/collection", label: "Collection", icon: CollectionIcon, match: (p: string) => p.startsWith("/collection") },
  { href: "/marketplace", label: "Market", icon: StoreIcon, match: (p: string) => p.startsWith("/marketplace") },
  { href: "/lists", label: "My Lists", icon: ListIcon, match: (p: string) => p.startsWith("/lists") },
] as const;

import { useEffect, useSyncExternalStore } from "react";
import type { MouseEvent } from "react";
import { monday } from "./model";

export const routes = [
  { id: "menu", name: "Меню" },
  { id: "dishes", name: "Блюда" },
  { id: "products", name: "Продукты" },
  { id: "shopping", name: "Покупки" },
] as const;
type Tab = (typeof routes)[number]["id"];

const base = import.meta.env.BASE_URL;

export function routeHref(tab: Tab, week: string | null) {
  const path = tab === "menu" && base !== "/" ? base : base + tab;
  return path + (week ? "?week=" + week : "");
}

function currentUrl() {
  return location.pathname + location.search + location.hash;
}

export function navigate(href: string) {
  if (currentUrl() === href) return;
  history.pushState(null, "", href);
  window.dispatchEvent(new Event("routechange"));
}

export function followRoute(event: MouseEvent<HTMLAnchorElement>) {
  if (
    event.button !== 0 ||
    event.metaKey ||
    event.ctrlKey ||
    event.altKey ||
    event.shiftKey
  )
    return;
  event.preventDefault();
  const link = event.currentTarget;
  navigate(link.pathname + link.search);
}

function subscribe(onChange: () => void) {
  const events = ["popstate", "hashchange", "routechange"];
  events.forEach((event) => window.addEventListener(event, onChange));
  return () =>
    events.forEach((event) => window.removeEventListener(event, onChange));
}

export function useRoute() {
  const url = useSyncExternalStore(subscribe, currentUrl);
  const { pathname, search, hash } = new URL(url, location.origin);
  // Accept bookmarks saved before the move to history routing.
  const [path, query] = hash.startsWith("#/")
    ? hash.slice(2).split("?")
    : [pathname.slice(base.length).replace(/\/$/, ""), search];
  const route = routes.find(({ id }) => path === id) ?? routes[0];
  const week = new URLSearchParams(query).get("week");
  const selectedWeek =
    week && /^[1-9]\d{3}-\d{2}-\d{2}$/.test(week) && monday(week) === week
      ? week
      : null;

  useEffect(() => {
    document.title = route.name + " — Наше меню";
    const canonical = routeHref(route.id, selectedWeek);
    if (url !== canonical && currentUrl() === url) {
      history.replaceState(history.state, "", canonical);
      window.dispatchEvent(new Event("routechange"));
    }
  }, [url, route, selectedWeek]);

  return { tab: route.id, name: route.name, selectedWeek };
}

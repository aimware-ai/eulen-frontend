import { createFileRoute, Outlet } from "@tanstack/react-router";
import { LibraryI18n } from "../features/library/LibraryI18n";

/**
 * The Library (25-library-architecture.md §3): its list, an item and the import page, under one layout
 * that gives them the Library's words (`LibraryI18n`), loaded with the Library and not before.
 */
export const Route = createFileRoute("/_app/library")({
  component: () => (
    <LibraryI18n>
      <Outlet />
    </LibraryI18n>
  ),
});

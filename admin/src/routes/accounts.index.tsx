import { createFileRoute } from "@tanstack/react-router";
import { AccountsHome } from "../accounts/AccountsHome";

export const Route = createFileRoute("/accounts/")({ component: AccountsHome });

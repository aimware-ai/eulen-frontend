import { createFileRoute } from "@tanstack/react-router";
import { ChatScreen } from "../features/chat/ChatScreen";

/**
 * Chat: the new chat (`/`) and one thread (`/chat/$threadId`) under one layout, so the conversation and
 * its composer stay mounted when the first message's thread replaces the new chat's address (doc 19 §3):
 * nothing typed, focused or streaming is redrawn.
 */
export const Route = createFileRoute("/_app/_chat")({
  component: ChatScreen,
});

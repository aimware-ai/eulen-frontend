import { z } from "../../lib/api/zod";
import type { ApiClient } from "../../lib/api";

/**
 * The diagram routes as `eulen-backend` serves them (`eulen/workspace/diagrams_router.py`): how to
 * recognise a diagram block, and the two pictures the server draws for one. Every chart or diagram
 * inside an answer is the server's picture; the client never draws one (FRONTEND_TECH_STACK.md §3.6,
 * D19).
 */

/** `DiagramCapabilities`: the fence languages that mark a diagram, and the format each one names. */
export const diagramCapabilitiesSchema = z.object({
  fence_languages: z.record(z.string(), z.string()),
  max_characters: z.number().int().positive(),
});
export type DiagramCapabilities = z.output<typeof diagramCapabilitiesSchema>;

/** `DiagramPictureSet`: a PNG for each color scheme as a `data:` URL, and its size in CSS pixels. */
const pictureSetSchema = z.object({
  width: z.number().positive(),
  height: z.number().positive(),
  light: z.string().startsWith("data:image/png;base64,"),
  dark: z.string().startsWith("data:image/png;base64,"),
});
export type DiagramPictures = z.output<typeof pictureSetSchema>;

/**
 * `DiagramPreview`. `invalid` carries a `reason` from a closed set the backend may grow, so it is read
 * as a string. A `valid` diagram without pictures could not be drawn just now: `retry_after_seconds`
 * says when asking again may help, or is null where it will not.
 */
export const diagramPreviewSchema = z.object({
  status: z.enum(["valid", "invalid"]),
  reason: z.string().nullable().optional(),
  pictures: pictureSetSchema.nullable().optional(),
  retry_after_seconds: z.number().int().positive().nullable().optional(),
});
export type DiagramPreview = z.output<typeof diagramPreviewSchema>;

export function fetchDiagramCapabilities(
  client: ApiClient,
  signal?: AbortSignal,
): Promise<DiagramCapabilities> {
  return client.request({
    method: "GET",
    path: "/v1/capabilities/diagrams",
    schema: diagramCapabilitiesSchema,
    ...(signal === undefined ? {} : { signal }),
  });
}

/**
 * Judges one specification and draws it. Not idempotent by key, but it changes nothing on the server:
 * the same specification draws the same pictures, and a drawing the server has made before costs
 * nothing (`preview_diagram`), so asking again is safe.
 */
export function previewDiagram(
  client: ApiClient,
  format: string,
  spec: string,
  signal?: AbortSignal,
): Promise<DiagramPreview> {
  return client.request({
    method: "POST",
    path: "/v1/diagrams/preview",
    body: { format, spec },
    schema: diagramPreviewSchema,
    ...(signal === undefined ? {} : { signal }),
  });
}

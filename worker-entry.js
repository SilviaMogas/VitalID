// Wrapper around the OpenNext-generated worker (.open-next/worker.js).
// Adds Markdown representations for the small public marketing surface only.
import handler from "./.open-next/worker.js";
import {
  maybeServeMarkdown,
  withLlmsMarkdownNote,
  withMarkdownDiscovery,
} from "./worker-markdown.js";

const PUBLIC_EXACT_PATHS = new Set(["/pricing", "/brand", "/privacy", "/terms"]);

function isPublicPage(pathname) {
  const path = pathname.length > 1 ? pathname.replace(/\/+$/, "") : pathname;
  return PUBLIC_EXACT_PATHS.has(path);
}

export default {
  async fetch(request, env, ctx) {
    const url = new URL(request.url);
    const markdownResponse = await maybeServeMarkdown(
      request,
      (htmlRequest) => handler.fetch(htmlRequest, env, ctx),
      isPublicPage,
    );
    if (markdownResponse) return markdownResponse;
    const response = url.pathname === "/llms.txt"
      ? await env.ASSETS.fetch(request)
      : await handler.fetch(request, env, ctx);
    const withNote = await withLlmsMarkdownNote(response, url.pathname);
    return withMarkdownDiscovery(withNote, url, isPublicPage);
  },
};

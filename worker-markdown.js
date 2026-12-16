const MARKDOWN_CACHE_CONTROL = "public, max-age=3600, s-maxage=86400";

function decodeEntities(value) {
  const named = {
    amp: "&",
    apos: "'",
    copy: "(c)",
    gt: ">",
    hellip: "...",
    laquo: "<<",
    ldquo: '"',
    lsquo: "'",
    lt: "<",
    mdash: "-",
    nbsp: " ",
    ndash: "-",
    quot: '"',
    raquo: ">>",
    rdquo: '"',
    reg: "(r)",
    rsquo: "'",
  };
  return String(value ?? "").replace(/&(#x?[0-9a-f]+|[a-z][a-z0-9]+);/gi, (entity, code) => {
    const key = code.toLowerCase();
    if (key[0] === "#") {
      const hex = key[1] === "x";
      const number = Number.parseInt(key.slice(hex ? 2 : 1), hex ? 16 : 10);
      return Number.isFinite(number) ? String.fromCodePoint(number) : entity;
    }
    return Object.prototype.hasOwnProperty.call(named, key) ? named[key] : entity;
  });
}

function stripTags(value) {
  return String(value ?? "")
    .replace(/<\/?(?:p|div|section|article|main|aside|ul|ol|dl|dt|dd|li|table|thead|tbody|tr|td|th|br|blockquote|h[1-6]|figure|figcaption)\b[^>]*>/gi, " ")
    .replace(/<[^>]*>/g, "");
}

function cleanInline(value) {
  return decodeEntities(stripTags(value)).replaceAll(INLINE_BOUNDARY, " ").replace(/\s+/g, " ").trim();
}


const INLINE_BOUNDARY = "\uE000";

function inlineTextLength(value) {
  return decodeEntities(String(value ?? "")
    .replace(/<!--[\s\S]*?-->/g, "")
    .replace(/<[^>]*>/g, ""))
    .replace(/\s+/g, "").length;
}

function separateInlineBoundaries(source) {
  const inlineTags = "span|time|strong|b|em|i|code|small|abbr";
  const boundary = new RegExp(
    `(<(${inlineTags})\\b[^>]*>(?:(?!<\\/\\2>)[\\s\\S])*<\\/\\2>)(\\s*)(?=(?:<\\/(?:${inlineTags})\\s*>)*<(?:${inlineTags})\\b|[\\p{L}\\p{N}])`,
    "giu",
  );
  const imageBoundary = new RegExp(
    `(<img\\b[^>]*>)(?=<(?:${inlineTags}|a)\\b|[\\p{L}\\p{N}])`,
    "giu",
  );
  return String(source ?? "")
    .replace(imageBoundary, `$1${INLINE_BOUNDARY}`)
    .replace(boundary, (match, element, _tag, whitespace) => {
      if (whitespace || inlineTextLength(element) <= 1) return match;
      return `${element}${INLINE_BOUNDARY}`;
    });
}

function stripAriaHidden(source) {
  let current = String(source ?? "");
  let previous = "";
  const hidden = /<([a-z][a-z0-9-]*)\b(?=[^>]*\saria-hidden\s*=\s*(?:"true"|'true'|true))[^>]*(?:\/>|>[\s\S]*?<\/\1>)/gi;
  while (current !== previous) {
    previous = current;
    current = current.replace(hidden, " ");
  }
  return current;
}

function escapeMarkdownText(value) {
  // Links and images have already been emitted as Markdown by the time most
  // block-level cleanup runs, so brackets must pass through here.
  return String(value ?? "").replace(/\\/g, "\\\\");
}

function escapeTableCell(value) {
  return escapeMarkdownText(value).replace(/\|/g, "\\|").replace(/\n+/g, " ");
}

function readAttribute(attrs, name) {
  const match = String(attrs ?? "").match(new RegExp(`${name}\\s*=\\s*(?:"([^"]*)"|'([^']*)'|([^\\s>]+))`, "i"));
  return match ? decodeEntities(match[1] ?? match[2] ?? match[3] ?? "") : "";
}


function applyAriaLabels(source) {
  return String(source ?? "").replace(
    /<(a|p|span|h[1-6])\b([^>]*)>[\s\S]*?<\/\1>/gi,
    (match, _tag, attrs) => {
      const label = readAttribute(attrs, "aria-label");
      return label ? ` ${label} ` : match;
    },
  );
}

function absoluteUrl(href, baseUrl) {
  const value = String(href ?? "").trim();
  if (!value || value.startsWith("#")) return null;
  if (/^(?:javascript|data|mailto|tel):/i.test(value)) return null;
  try {
    return new URL(value, baseUrl).toString();
  } catch {
    return null;
  }
}

function convertImages(source, baseUrl) {
  return source.replace(/<img\b([^>]*)>/gi, (_match, attrs) => {
    const alt = cleanInline(readAttribute(attrs, "alt"));
    const src = absoluteUrl(readAttribute(attrs, "src"), baseUrl);
    return alt && src ? `![${escapeMarkdownText(alt)}](${src})` : " ";
  });
}


function cleanAnchorLabel(value) {
  const broken = String(value ?? "")
    .replace(/<br\s*\/?\s*>/gi, "\n")
    .replace(/<\/?(?:p|div|section|article|main|aside|ul|ol|dl|dt|dd|li|table|thead|tbody|tr|td|th|blockquote|h[1-6]|figure|figcaption)\b[^>]*>/gi, "\n");
  const decoded = decodeEntities(broken.replace(/<[^>]*>/g, ""));
  const withoutImages = decoded.replace(/!\[[^\]]*\]\([^)]*\)/g, "\n");
  const textSource = withoutImages.replace(/[\s\uE000]+/g, "").trim() ? withoutImages : decoded;
  return textSource
    .split(/[\n\uE000]+/)
    .map((part) => part.replace(/\s+/g, " ").trim())
    .filter((part) => part && !/^[→↗↘←↓↑\-–—]$/.test(part))
    .join(" — ");
}

function convertAnchors(source, baseUrl) {
  return source.replace(/<a\b([^>]*)>([\s\S]*?)<\/a>/gi, (_match, attrs, inner) => {
    const label = cleanAnchorLabel(inner);
    const href = absoluteUrl(readAttribute(attrs, "href"), baseUrl);
    if (!href) return label ? escapeMarkdownText(label) : " ";
    const text = label || href;
    const parts = text.split(" — ").map((part) => part.trim()).filter(Boolean);
    if (parts.length > 1) {
      const numbered = /^\d{1,2}$/.test(parts[0]) && parts[1].length <= 80;
      const linkText = numbered ? `${parts[0]} ${parts[1]}` : parts[0];
      const rest = parts.slice(numbered ? 2 : 1);
      if (!rest.length) return `[${escapeMarkdownText(linkText)}](${href})`;
      return `[${escapeMarkdownText(linkText)}](${href}) — ${escapeMarkdownText(rest.join(" — "))}`;
    }
    return `[${escapeMarkdownText(text)}](${href})`;
  });
}

function convertTables(source) {
  return source.replace(/<table\b[^>]*>([\s\S]*?)<\/table>/gi, (_match, tableHtml) => {
    const rows = [];
    for (const rowMatch of tableHtml.matchAll(/<tr\b[^>]*>([\s\S]*?)<\/tr>/gi)) {
      const cells = [];
      for (const cellMatch of rowMatch[1].matchAll(/<t[hd]\b[^>]*>([\s\S]*?)<\/t[hd]>/gi)) {
        cells.push(escapeTableCell(cleanInline(cellMatch[1])));
      }
      if (cells.length > 0) rows.push(cells);
    }
    if (rows.length === 0) return "\n\n";
    const width = Math.max(...rows.map((row) => row.length));
    const normalize = (row) => Array.from({ length: width }, (_, index) => row[index] ?? "");
    const header = normalize(rows[0]);
    const lines = [
      `| ${header.join(" | ")} |`,
      `| ${header.map(() => "---").join(" | ")} |`,
      ...rows.slice(1).map((row) => `| ${normalize(row).join(" | ")} |`),
    ];
    return `\n\n${lines.join("\n")}\n\n`;
  });
}

function cleanupMarkdown(value) {
  return decodeEntities(value)
    .replaceAll(INLINE_BOUNDARY, " ")
    .replace(/([\p{Ll}][,;])(?=[\p{L}])/gu, "$1 ")
    .replace(/([\p{Ll}])\.(?=[\p{Lu}])/gu, "$1. ")
    .replace(/\r/g, "")
    .replace(/[ \t]+\n/g, "\n")
    .split("\n")
    .map((line) => line.trimEnd())
    .join("\n")
    .replace(/\n{3,}/g, "\n\n")
    .replace(/(?:\n\s*-\s*){2,}/g, "\n")
    .trim();
}


function hydrateSuspenseFragments(html) {
  const fragments = new Map();
  const withoutFragments = String(html ?? "").replace(
    /<div\s+hidden\s+id=["']S:(\d+)["'][^>]*>([\s\S]*?)<\/div>\s*<script/gi,
    (_match, id, fragment) => {
      fragments.set(id, fragment);
      return "<script";
    },
  );
  return withoutFragments.replace(
    /<template\s+id=["']B:(\d+)["'][^>]*><\/template>/gi,
    (match, id) => fragments.get(id) ?? match,
  );
}

export function htmlToMarkdown(html, sourceUrl) {
  const hydratedHtml = hydrateSuspenseFragments(html);
  const mainMatch = hydratedHtml.match(/<main\b[^>]*>([\s\S]*?)<\/main>/i);
  const bodyMatch = hydratedHtml.match(/<body\b[^>]*>([\s\S]*?)<\/body>/i);
  let source = mainMatch?.[1] ?? bodyMatch?.[1] ?? hydratedHtml;

  source = source
    .replace(/<!--[\s\S]*?-->/g, "")
    .replace(/<(script|style|svg|template|iframe|object|canvas)\b[\s\S]*?<\/\1>/gi, " ")
    .replace(/<(nav|form|button|select|textarea)\b[\s\S]*?<\/\1>/gi, " ");
  source = separateInlineBoundaries(stripAriaHidden(applyAriaLabels(source)));

  source = convertImages(source, sourceUrl);
  source = source.replace(/<\/a>\s*<a\b/gi, "</a>\n<a");
  source = convertAnchors(source, sourceUrl);
  source = convertTables(source);
  source = source
    .replace(/<br\s*\/?\s*>/gi, "\n")
    .replace(/<(strong|b)\b[^>]*>([\s\S]*?)<\/\1>/gi, (_match, _tag, inner) => {
      const text = cleanInline(inner);
      return text ? `**${text}**` : " ";
    })
    .replace(/<(em|i)\b[^>]*>([\s\S]*?)<\/\1>/gi, (_match, _tag, inner) => {
      const text = cleanInline(inner);
      return text ? `*${text}*` : " ";
    })
    .replace(/<code\b[^>]*>([\s\S]*?)<\/code>/gi, (_match, inner) => {
      const text = cleanInline(inner).replace(/`/g, "\\`");
      return text ? `\`${text}\`` : " ";
    })
    .replace(/<li\b[^>]*>([\s\S]*?)<\/li>/gi, (_match, inner) => {
      const text = cleanInline(inner);
      return text ? `\n- ${escapeMarkdownText(text)}` : "\n";
    })
    .replace(/<h([1-6])\b[^>]*>([\s\S]*?)<\/h\1>/gi, (_match, level, inner) => {
      const text = escapeMarkdownText(cleanInline(inner));
      return text ? `\n\n${"#".repeat(Number(level))} ${text}\n\n` : "\n\n";
    })
    .replace(/<blockquote\b[^>]*>([\s\S]*?)<\/blockquote>/gi, (_match, inner) => {
      const text = cleanInline(inner);
      return text ? `\n\n> ${escapeMarkdownText(text)}\n\n` : "\n\n";
    })
    .replace(/<\/?(?:p|div|section|article|main|aside|ul|ol|dl|dt|dd|figure|figcaption|hr|noscript|header|footer)\b[^>]*>/gi, "\n")
    .replace(/<[^>]+>/g, "");

  const markdown = cleanupMarkdown(source);
  if (!markdown) return "";
  return `${markdown}\n\n---\n\nSource: ${sourceUrl}\n`;
}

export function markdownAlternatePath(pathname) {
  const clean = !pathname || pathname === "/" ? "/" : pathname.replace(/\/+$/, "");
  return clean === "/" ? "/index.md" : `${clean}.md`;
}

export function sourcePathForMarkdown(pathname) {
  if (pathname === "/index.md") return "/";
  if (!pathname.endsWith(".md")) return null;
  const source = pathname.slice(0, -3);
  return source || "/";
}

export function acceptsMarkdown(request) {
  const accept = request.headers.get("accept") ?? "";
  return accept.split(",").some((part) => {
    const pieces = part.trim().split(";").map((piece) => piece.trim().toLowerCase());
    if (!["text/markdown", "text/x-markdown"].includes(pieces[0])) return false;
    return !pieces.slice(1).some((parameter) => /^q\s*=\s*0(?:\.0+)?$/.test(parameter));
  });
}

function appendVary(headers, value) {
  const existing = headers.get("vary");
  if (!existing) {
    headers.set("vary", value);
    return;
  }
  const values = existing.split(",").map((item) => item.trim().toLowerCase());
  if (!values.includes(value.toLowerCase())) headers.set("vary", `${existing}, ${value}`);
}


function canonicalSiteHostname(hostname) {
  return String(hostname ?? "").toLowerCase().replace(/^www\./, "");
}

function isSafeMarkdownRedirect(fromUrl, redirectUrl, isPublicPage) {
  if (!["http:", "https:"].includes(redirectUrl.protocol)) return false;
  if (canonicalSiteHostname(redirectUrl.hostname) !== canonicalSiteHostname(fromUrl.hostname)) return false;
  if (redirectUrl.search) return false;
  return Boolean(isPublicPage(redirectUrl.pathname));
}

export async function maybeServeMarkdown(request, fetchHtml, isPublicPage) {
  if (!["GET", "HEAD"].includes(request.method)) return null;
  const url = new URL(request.url);
  const markdownSourcePath = sourcePathForMarkdown(url.pathname);
  let sourcePath = null;
  if (markdownSourcePath && isPublicPage(markdownSourcePath)) sourcePath = markdownSourcePath;
  if (!sourcePath && acceptsMarkdown(request) && isPublicPage(url.pathname)) sourcePath = url.pathname;
  if (!sourcePath) return null;

  const htmlUrl = new URL(request.url);
  htmlUrl.pathname = sourcePath;
  htmlUrl.search = "";
  htmlUrl.hash = "";
  const headers = new Headers({
    "accept": "text/html,application/xhtml+xml",
    "accept-encoding": "identity",
  });
  const htmlRequest = new Request(htmlUrl.toString(), {
    headers,
    method: "GET",
    redirect: "manual",
  });
  let upstream = await fetchHtml(htmlRequest);
  if ([301, 302, 303, 307, 308].includes(upstream.status)) {
    const location = upstream.headers.get("location");
    if (location) {
      const redirectUrl = new URL(location, htmlUrl);
      if (!isSafeMarkdownRedirect(htmlUrl, redirectUrl, isPublicPage)) {
        return new Response("Not found", {
          status: 404,
          headers: { "content-type": "text/plain; charset=utf-8", "cache-control": "no-store" },
        });
      }
      upstream = await fetchHtml(new Request(redirectUrl.toString(), {
        headers,
        method: "GET",
        redirect: "manual",
      }));
    }
  }
  if (upstream.status === 404) {
    return new Response("Not found", {
      status: 404,
      headers: { "content-type": "text/plain; charset=utf-8", "cache-control": "no-store" },
    });
  }
  if (!upstream.ok) {
    return new Response(`Markdown source unavailable: ${upstream.status}`, {
      status: 502,
      headers: { "content-type": "text/plain; charset=utf-8", "cache-control": "no-store" },
    });
  }
  const contentType = upstream.headers.get("content-type") ?? "";
  if (!contentType.includes("text/html")) return null;
  const markdown = htmlToMarkdown(await upstream.text(), htmlUrl.toString());
  if (!markdown) {
    return new Response("No Markdown content available for this page", {
      status: 404,
      headers: { "content-type": "text/plain; charset=utf-8", "cache-control": "no-store" },
    });
  }
  const responseHeaders = new Headers({
    "cache-control": MARKDOWN_CACHE_CONTROL,
    "cdn-cache-control": "public, max-age=86400",
    "content-type": "text/markdown; charset=utf-8",
    "x-markdown-source": sourcePath,
  });
  appendVary(responseHeaders, "Accept");
  return new Response(request.method === "HEAD" ? null : markdown, {
    status: 200,
    headers: responseHeaders,
  });
}

export function withMarkdownDiscovery(response, url, isPublicPage) {
  const contentType = response.headers.get("content-type") ?? "";
  if (!contentType.includes("text/html") || !isPublicPage(url.pathname)) return response;
  const headers = new Headers(response.headers);
  const alternate = new URL(markdownAlternatePath(url.pathname), url.origin).toString();
  const link = `<${alternate}>; rel="alternate"; type="text/markdown"`;
  const existing = headers.get("link");
  if (!existing?.includes('type="text/markdown"')) headers.set("link", existing ? `${existing}, ${link}` : link);
  headers.set("x-markdown-alternate", alternate);
  appendVary(headers, "Accept");
  return new Response(response.body, {
    status: response.status,
    statusText: response.statusText,
    headers,
  });
}

export async function withLlmsMarkdownNote(response, pathname) {
  if (pathname !== "/llms.txt") return response;
  const text = await response.text();
  if (text.includes("## Markdown representations")) return new Response(text, response);
  const note = `
## Markdown representations

Crawlable public pages included in the site Markdown allowlist have Markdown representations for AI agents. Either send an \`Accept: text/markdown\` request header to the page URL, or append \`.md\` to the page path (the homepage is \`/index.md\` where included). Markdown intentionally excludes private, authenticated, API, transactional and noindex routes.
`;
  const headers = new Headers(response.headers);
  headers.delete("content-length");
  return new Response(`${text.trimEnd()}\n\n${note}`, {
    status: response.status,
    statusText: response.statusText,
    headers,
  });
}

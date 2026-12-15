import type { ExtensionAPI } from "@earendil-works/pi-coding-agent";
import { Type } from "typebox";
import { configuredProviders } from "./settings";
import { fetchPage } from "./web-content";
import { searchWeb } from "./web-providers";

export default function (pi: ExtensionAPI) {
  pi.registerTool({
    name: "web_search",
    defaultActive: false,
    label: "Web Search",
    description: "Search the web through multiple free, keyless providers and merge their results. Returns titles, URLs, snippets (up to 1,000 characters), providers and failures. Output is capped at 20,000 characters and reports truncation. Use web_fetch for page content.",
    promptSnippet: "Search the web and return merged results with source URLs and short snippets.",
    promptGuidelines: [
      "Use web_search when the user asks for current, external, or web-sourced information.",
      "Cite URLs from web_search or web_fetch when answering factual web questions.",
    ],
    parameters: Type.Object({
      query: Type.String({ minLength: 1 }),
      limit: Type.Optional(Type.Integer({ minimum: 1, maximum: 20, description: "Maximum merged results (default: 5)." })),
    }),
    async execute(_id, params, signal) {
      if (!params.query.trim()) throw new Error("Search query must not be blank");
      const response = await searchWeb(params.query, params.limit ?? 5, configuredProviders(pi.getSettings()), signal);
      return {
        content: [{ type: "text", text: JSON.stringify(response) }],
        details: response,
        isError: response.providers.length === 0,
      };
    },
  });

  pi.registerTool({
    name: "web_fetch",
    defaultActive: false,
    label: "Web Fetch",
    description: "Fetch a URL and extract readable Markdown or text, preserving links and document structure. Tries direct retrieval first, then keyless hosted extraction. Reports provider, requested/returned URLs, and explicit truncation metadata.",
    promptSnippet: "Fetch a web page as readable Markdown or text, with hosted extraction fallback.",
    promptGuidelines: [
      "Use web_fetch to inspect specific URLs returned by web_search before relying on them.",
    ],
    parameters: Type.Object({
      url: Type.String(),
      maxChars: Type.Optional(Type.Integer({ minimum: 1000, maximum: 50000, description: "Maximum returned characters (default: 12000)." })),
    }),
    async execute(_id, params, signal) {
      const page = await fetchPage(params.url, configuredProviders(pi.getSettings()), signal);
      const maxChars = params.maxChars ?? 12000;
      const response = {
        ...page,
        requestedUrl: params.url,
        text: page.text.slice(0, maxChars),
        truncated: page.text.length > maxChars,
        totalChars: page.text.length,
      };
      return {
        content: [{ type: "text", text: JSON.stringify(response, null, 2) }],
        details: response,
      };
    },
  });
}

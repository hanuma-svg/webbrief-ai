import * as cheerio from "cheerio";
import { ScrapeValidationError } from "@/lib/scraper/validate-url";
import { extractDomain } from "@/lib/utils/url";

export interface ExtractedPageContent {
  title: string;
  description: string | null;
  content: string;
  wordCount: number;
}

const NON_CONTENT_SELECTORS = [
  "script",
  "style",
  "noscript",
  "svg",
  "iframe",
  "canvas",
  "template",
  "object",
  "embed",
  "form",
  "button",
  "input",
  "select",
  "textarea",
  "[hidden]",
].join(", ");

const BLOCK_ELEMENT_SELECTOR =
  "p, h1, h2, h3, h4, h5, h6, li, blockquote, pre, tr, section, article, div";

function normalizeInlineText(value: string): string {
  return value.replace(/\s+/g, " ").trim();
}

function normalizeExtractedBody(value: string): string {
  return value
    .replace(/\r\n?/g, "\n")
    .split("\n")
    .map((line) => line.replace(/[ \t\f\v]+/g, " ").trim())
    .filter((line) => line.length > 0)
    .join("\n\n");
}

/**
 * Extracts the title, meta description, and clean readable text from raw HTML
 * using Cheerio, removing scripts, styles, and boilerplate navigation elements.
 */
export function extractContentFromHtml(
  html: string,
  pageUrl: string,
): ExtractedPageContent {
  const $ = cheerio.load(html);

  const rawTitle =
    [
      $("title").first().text(),
      $('meta[property="og:title"]').attr("content"),
      $('meta[name="twitter:title"]').attr("content"),
      $("h1").first().text(),
    ]
      .map((candidate) => normalizeInlineText(candidate ?? ""))
      .find((candidate) => candidate.length > 0) ?? "";

  const rawDescription =
    [
      $('meta[name="description"]').attr("content"),
      $('meta[property="og:description"]').attr("content"),
    ]
      .map((candidate) => normalizeInlineText(candidate ?? ""))
      .find((candidate) => candidate.length > 0) ?? "";

  $(NON_CONTENT_SELECTORS).remove();

  // Prefer primary semantic containers when they contain meaningful prose.
  const articleContainer = $("article").first();
  const mainContainer = $("main").first();
  const bodyContainer =
    $("body").length > 0 ? $("body").first() : $("html").first();

  let targetContainer = bodyContainer;

  if (articleContainer.length > 0) {
    const articleClone = articleContainer.clone();
    articleClone.find("nav, aside, footer").remove();
    if (normalizeInlineText(articleClone.text()).length >= 80) {
      targetContainer = articleClone;
    }
  }

  if (targetContainer === bodyContainer && mainContainer.length > 0) {
    const mainClone = mainContainer.clone();
    mainClone.find("nav, aside, footer").remove();
    if (normalizeInlineText(mainClone.text()).length >= 80) {
      targetContainer = mainClone;
    }
  }

  if (targetContainer.length === 0) {
    throw new ScrapeValidationError(
      "EMPTY_CONTENT",
      "No readable text content could be extracted from the webpage.",
      422,
    );
  }

  if (targetContainer === bodyContainer) {
    targetContainer.find("nav, header, footer, aside").remove();
  }

  targetContainer.find("br").replaceWith("\n");
  targetContainer.find(BLOCK_ELEMENT_SELECTOR).each((_, element) => {
    $(element).prepend("\n").append("\n");
  });

  const content = normalizeExtractedBody(targetContainer.text());
  if (!content) {
    throw new ScrapeValidationError(
      "EMPTY_CONTENT",
      "No readable text content could be extracted from the webpage.",
      422,
    );
  }

  const title = normalizeInlineText(rawTitle) || extractDomain(pageUrl);
  const description = normalizeInlineText(rawDescription) || null;
  const wordCount = content.split(/\s+/).filter(Boolean).length;

  return {
    title,
    description,
    content,
    wordCount,
  };
}

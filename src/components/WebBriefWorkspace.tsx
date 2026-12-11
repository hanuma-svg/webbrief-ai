"use client";

import { useEffect, useRef, useState } from "react";
import type { FormEvent } from "react";
import { ErrorState } from "@/components/ErrorState";
import { HeroSection } from "@/components/HeroSection";
import { LoadingState } from "@/components/LoadingState";
import { SummaryResult } from "@/components/SummaryResult";
import { UrlInputForm } from "@/components/UrlInputForm";
import { SAMPLE_BRIEF, SAMPLE_URL_OPTIONS } from "@/lib/mock/briefs";
import { validateWebUrl } from "@/lib/utils/url";
import type {
  BriefSummary,
  ProcessingPhase,
  ScrapeApiResponse,
  SummarizeApiResponse,
} from "@/types/brief";

interface ApiErrorState {
  stage: "scrape" | "summarize";
  targetUrl: string;
  message: string;
}

class PipelineStepError extends Error {
  readonly stage: "scrape" | "summarize";

  constructor(stage: "scrape" | "summarize", message: string) {
    super(message);
    this.name = "PipelineStepError";
    this.stage = stage;
  }
}

async function parseJsonSafe<T>(response: Response): Promise<T | null> {
  try {
    return (await response.json()) as T;
  } catch {
    return null;
  }
}

export function WebBriefWorkspace() {
  const [urlInput, setUrlInput] = useState("");
  const [validationError, setValidationError] = useState<string | null>(null);
  const [hasAttemptedSubmit, setHasAttemptedSubmit] = useState(false);
  const [phase, setPhase] = useState<ProcessingPhase>("idle");
  const [activeUrl, setActiveUrl] = useState<string>(SAMPLE_BRIEF.sourceUrl);
  const [brief, setBrief] = useState<BriefSummary>(SAMPLE_BRIEF);
  const [apiError, setApiError] = useState<ApiErrorState | null>(null);

  const abortControllerRef = useRef<AbortController | null>(null);
  const inFlightRef = useRef(false);

  function abortActiveRequest() {
    if (abortControllerRef.current) {
      abortControllerRef.current.abort();
      abortControllerRef.current = null;
    }
    inFlightRef.current = false;
  }

  useEffect(() => {
    return () => {
      abortActiveRequest();
    };
  }, []);

  const isProcessing = phase === "extracting" || phase === "summarizing";

  async function runBriefPipeline(normalizedUrl: string) {
    if (inFlightRef.current) {
      return;
    }

    abortActiveRequest();
    const controller = new AbortController();
    abortControllerRef.current = controller;
    inFlightRef.current = true;

    setActiveUrl(normalizedUrl);
    setApiError(null);
    setPhase("extracting");

    try {
      const scrapeRes = await fetch("/api/scrape", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ url: normalizedUrl }),
        signal: controller.signal,
      });

      const scrapePayload = await parseJsonSafe<ScrapeApiResponse>(scrapeRes);
      if (!scrapeRes.ok || !scrapePayload || !scrapePayload.success) {
        const message =
          scrapePayload && !scrapePayload.success
            ? scrapePayload.error.message
            : "Unable to extract content from this webpage.";
        throw new PipelineStepError("scrape", message);
      }

      setPhase("summarizing");

      const summarizeRes = await fetch("/api/summarize", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          content: scrapePayload.data.content,
          title: scrapePayload.data.title,
          url: scrapePayload.data.finalUrl,
          domain: scrapePayload.data.domain,
          description: scrapePayload.data.description,
        }),
        signal: controller.signal,
      });

      const summarizePayload =
        await parseJsonSafe<SummarizeApiResponse>(summarizeRes);
      if (!summarizeRes.ok || !summarizePayload || !summarizePayload.success) {
        const message =
          summarizePayload && !summarizePayload.success
            ? summarizePayload.error.message
            : "Unable to generate a summary for this webpage.";
        throw new PipelineStepError("summarize", message);
      }

      const generated = summarizePayload.data;
      setBrief({
        id: `${generated.domain}-${Date.now()}`,
        title: generated.title,
        domain: generated.domain,
        sourceUrl: generated.sourceUrl || scrapePayload.data.finalUrl,
        summaryHeading: generated.summaryHeading,
        summary: generated.summary,
        takeaways: generated.takeaways,
        isSample: false,
      });
      setPhase("ready");
    } catch (error) {
      if (
        controller.signal.aborted ||
        (error instanceof Error && error.name === "AbortError")
      ) {
        setPhase("idle");
        return;
      }

      if (error instanceof PipelineStepError) {
        setApiError({
          stage: error.stage,
          targetUrl: normalizedUrl,
          message: error.message,
        });
      } else {
        setApiError({
          stage: "scrape",
          targetUrl: normalizedUrl,
          message:
            "A network error occurred while communicating with the server. Please try again.",
        });
      }
      setPhase("idle");
    } finally {
      if (abortControllerRef.current === controller) {
        abortControllerRef.current = null;
      }
      inFlightRef.current = false;
    }
  }

  function handleChange(nextValue: string) {
    setUrlInput(nextValue);

    if (!nextValue.trim()) {
      setValidationError(null);
      return;
    }

    if (hasAttemptedSubmit || validationError) {
      const result = validateWebUrl(nextValue);
      setValidationError(result.valid ? null : result.error);
    }
  }

  function handleBlur() {
    if (!urlInput.trim()) {
      setValidationError(null);
      return;
    }

    const result = validateWebUrl(urlInput);
    if (!result.valid) {
      setValidationError(result.error);
    }
  }

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (inFlightRef.current) {
      return;
    }

    setHasAttemptedSubmit(true);

    const result = validateWebUrl(urlInput);
    if (!result.valid || !result.normalizedUrl) {
      setValidationError(result.error);
      return;
    }

    setValidationError(null);
    setUrlInput(result.normalizedUrl);
    void runBriefPipeline(result.normalizedUrl);
  }

  function handleClear() {
    if (inFlightRef.current) {
      return;
    }

    setUrlInput("");
    setValidationError(null);
    setHasAttemptedSubmit(false);
    setApiError(null);
    setBrief(SAMPLE_BRIEF);
    setPhase("idle");
  }

  function handleSelectSample(sampleUrl: string) {
    if (inFlightRef.current) {
      return;
    }

    setUrlInput(sampleUrl);
    setValidationError(null);
    setHasAttemptedSubmit(false);
    void runBriefPipeline(sampleUrl);
  }

  function handleCancel() {
    abortActiveRequest();
    setPhase("idle");
  }

  function handleRetry() {
    if (!apiError || inFlightRef.current) {
      return;
    }
    void runBriefPipeline(apiError.targetUrl);
  }

  function handleDismissError() {
    setApiError(null);
    setBrief(SAMPLE_BRIEF);
    setPhase("idle");
  }

  return (
    <main className="mx-auto w-full max-w-4xl flex-1 px-5 pb-16 sm:px-8 sm:pb-24">
      <HeroSection />

      <UrlInputForm
        value={urlInput}
        error={validationError}
        isProcessing={isProcessing}
        sampleOptions={SAMPLE_URL_OPTIONS}
        onChange={handleChange}
        onBlur={handleBlur}
        onSubmit={handleSubmit}
        onClear={handleClear}
        onSelectSample={handleSelectSample}
      />

      {phase === "extracting" || phase === "summarizing" ? (
        <LoadingState
          phase={phase}
          targetUrl={activeUrl}
          onCancel={handleCancel}
        />
      ) : apiError ? (
        <ErrorState
          stage={apiError.stage}
          targetUrl={apiError.targetUrl}
          message={apiError.message}
          onRetry={handleRetry}
          onDismiss={handleDismissError}
        />
      ) : (
        <SummaryResult brief={brief} />
      )}
    </main>
  );
}

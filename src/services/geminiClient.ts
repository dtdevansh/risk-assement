import "server-only";

import { GoogleGenAI } from "@google/genai";
import { getGeminiModelName, getGeminiTimeoutMs } from "./aiConfig";

export class LlmUnavailableError extends Error {
  public readonly reason: "NO_API_KEY" | "TIMEOUT" | "LLM_ERROR";

  constructor(
    reason: "NO_API_KEY" | "TIMEOUT" | "LLM_ERROR",
    message: string
  ) {
    super(message);
    this.reason = reason;
  }
}

export interface GenerateJsonArgs {
  systemInstruction: string;
  userContent: string;
  jsonSchema: object;
  maxOutputTokens: number;
}

export interface GenerateJsonResult {
  text: string;
  model: string;
  inputTokens?: number;
  outputTokens?: number;
  latencyMs: number;
}

export async function generateJson(
  args: GenerateJsonArgs
): Promise<GenerateJsonResult> {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey) {
    throw new LlmUnavailableError("NO_API_KEY", "GEMINI_API_KEY is not set.");
  }

  const model = getGeminiModelName();
  const timeoutMs = getGeminiTimeoutMs();
  const startedAt = Date.now();

  const ai = new GoogleGenAI({ apiKey });
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);

  try {
    const responsePromise = ai.models.generateContent({
      model,
      contents: args.userContent,
      config: {
        systemInstruction: args.systemInstruction,
        maxOutputTokens: args.maxOutputTokens,
        responseMimeType: "application/json",
        responseJsonSchema: args.jsonSchema,
        abortSignal: controller.signal,
      },
    });

    const timeoutPromise = new Promise<never>((_resolve, reject) => {
      setTimeout(() => {
        reject(new LlmUnavailableError("TIMEOUT", `Gemini request timed out after ${timeoutMs}ms`));
      }, timeoutMs);
    });

    const response = await Promise.race([responsePromise, timeoutPromise]);
    const latencyMs = Date.now() - startedAt;
    const text = response.text?.trim();

    if (!text) {
      throw new LlmUnavailableError("LLM_ERROR", "Gemini returned empty text.");
    }

    return {
      text,
      model,
      inputTokens: response.usageMetadata?.promptTokenCount,
      outputTokens: response.usageMetadata?.candidatesTokenCount,
      latencyMs,
    };
  } catch (error) {
    if (error instanceof LlmUnavailableError) {
      throw error;
    }
    if (error instanceof Error && error.name === "AbortError") {
      throw new LlmUnavailableError(
        "TIMEOUT",
        `Gemini request aborted after ${timeoutMs}ms`
      );
    }
    const msg = error instanceof Error ? error.message : String(error);
    throw new LlmUnavailableError("LLM_ERROR", msg);
  } finally {
    clearTimeout(timer);
  }
}

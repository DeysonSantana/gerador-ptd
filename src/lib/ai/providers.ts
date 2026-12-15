import { ptdSchema } from "@/lib/ptd/schema";

export type Provider = "openai" | "anthropic" | "gemini";

export interface GenerateInput {
  provider: Provider;
  apiKey: string;
  model?: string;
  prompt: string;
  system: string;
}

const DEFAULT_MODELS: Record<Provider, string> = {
  openai: "gpt-4o-mini",
  anthropic: "claude-3-5-sonnet-latest",
  // Modelo padrão Gemini: escolher um disponível na chave do usuário (ListModels).
  gemini: "gemini-3.5-flash-lite",
};

// Ordem de fallback para Gemini (modelos de texto/JSON). O modelo solicitado vem primeiro.
// Preferir modelos leves e estáveis (flash-lite) para evitar timeouts em contas novas.
const GEMINI_FALLBACK_MODELS = [
  "gemini-3.5-flash-lite",
  "gemini-flash-lite-latest",
  "gemini-3.1-flash-lite",
  "gemini-3.5-flash",
  "gemini-flash-latest",
  "gemini-3.6-flash",
  "gemini-3.7-flash",
  "gemini-3.8-flash",
  "gemini-3.1-pro-preview",
  "gemini-pro-latest",
];

// Limite de tentativas para não transformar uma indisponibilidade em vários minutos de espera.
const AI_TIMEOUT_MS = 25000;
const MAX_GEMINI_ATTEMPTS = 3;

class ProviderHttpError extends Error {
  status: number;
  constructor(message: string, status: number) {
    super(message);
    this.name = "ProviderHttpError";
    this.status = status;
  }
}

async function fetchWithTimeout(url: string, options: RequestInit, timeoutMs = AI_TIMEOUT_MS) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    return await fetch(url, { ...options, signal: controller.signal });
  } catch (err: any) {
    if (err?.name === "AbortError") {
      throw new Error(
        `Tempo esgotado ao chamar o provedor (${Math.round(timeoutMs / 1000)}s). Tente novamente ou use um modelo menor.`
      );
    }
    throw err;
  } finally {
    clearTimeout(timer);
  }
}

function normalizeGeminiModel(model?: string) {
  return (model || DEFAULT_MODELS.gemini).replace(/^models\//, "").trim();
}

function buildGeminiModelCandidates(requested?: string): string[] {
  const preferred = normalizeGeminiModel(requested);
  const out: string[] = [];
  const seen = new Set<string>();
  for (const m of [preferred, ...GEMINI_FALLBACK_MODELS]) {
    const norm = normalizeGeminiModel(m);
    if (!norm || seen.has(norm)) continue;
    seen.add(norm);
    out.push(norm);
  }
  return out;
}

function shouldFallbackGeminiModel(err: unknown): boolean {
  const status = (err as any)?.status ?? 0;
  const message = String((err as any)?.message || "").toLowerCase();

  // Não faz fallback para credencial/chave inválida.
  if (message.includes("api key not valid") || message.includes("api_key_invalid")) return false;
  if ((status === 401 || status === 403) && /api key|credential|unauth|permission denied/.test(message)) {
    // 403 de acesso ao modelo pode ser fallback, 403 de chave não.
    if (!/model|not available|no longer available|not found|unsupported/.test(message)) return false;
  }

  return (
    status === 404 ||
    status === 408 ||
    status === 429 ||
    status === 500 ||
    status === 503 ||
    status === 504 ||
    /high demand|temporarily|try again later|unavailable|overloaded|resource has been exhausted|resource_exhausted|rate limit|quota|too many requests|not found|not supported|no longer available|is not found|tempo esgotado|timeout|abort/.test(
      message
    )
  );
}

function extractJson(text: string): unknown {
  // tenta extrair JSON de bloco ```json ... ``` ou direto
  const fenced = text.match(/```(?:json)?\s*([\s\S]*?)```/i);
  const candidate = fenced ? fenced[1] : text;
  // recorta do primeiro { ao último }
  const start = candidate.indexOf("{");
  const end = candidate.lastIndexOf("}");
  if (start === -1 || end === -1) throw new Error("Resposta da IA não contém JSON.");
  return JSON.parse(candidate.slice(start, end + 1));
}

async function callOpenAI(input: GenerateInput): Promise<string> {
  const model = input.model || DEFAULT_MODELS.openai;
  const res = await fetchWithTimeout(
    "https://api.openai.com/v1/chat/completions",
    {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${input.apiKey}`,
      },
      body: JSON.stringify({
        model,
        temperature: 0.4,
        response_format: { type: "json_object" },
        messages: [
          { role: "system", content: input.system },
          { role: "user", content: input.prompt },
        ],
      }),
    },
    AI_TIMEOUT_MS
  );
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new ProviderHttpError(data?.error?.message || `OpenAI erro ${res.status}`, res.status);
  return data.choices?.[0]?.message?.content || "";
}

async function callAnthropic(input: GenerateInput): Promise<string> {
  const model = input.model || DEFAULT_MODELS.anthropic;
  const res = await fetchWithTimeout(
    "https://api.anthropic.com/v1/messages",
    {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "x-api-key": input.apiKey,
        "anthropic-version": "2023-06-01",
      },
      body: JSON.stringify({
        model,
        max_tokens: 6000,
        temperature: 0.4,
        system: input.system,
        messages: [{ role: "user", content: input.prompt }],
      }),
    },
    AI_TIMEOUT_MS
  );
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new ProviderHttpError(data?.error?.message || `Anthropic erro ${res.status}`, res.status);
  const content = (data.content || []).map((c: any) => c.text || "").join("\n");
  return content;
}

async function callGemini(input: GenerateInput): Promise<string> {
  const model = normalizeGeminiModel(input.model);
  const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent?key=${encodeURIComponent(input.apiKey)}`;
  const res = await fetchWithTimeout(
    url,
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        systemInstruction: { parts: [{ text: input.system }] },
        contents: [{ role: "user", parts: [{ text: input.prompt }] }],
        generationConfig: {
          temperature: 0.4,
          responseMimeType: "application/json",
        },
      }),
    },
    AI_TIMEOUT_MS
  );
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new ProviderHttpError(data?.error?.message || `Gemini erro ${res.status}`, res.status);
  const parts = data.candidates?.[0]?.content?.parts || [];
  return parts.map((p: any) => p.text || "").join("\n");
}

export async function generatePTDWithAI(input: GenerateInput) {
  const callers: Record<Provider, (i: GenerateInput) => Promise<string>> = {
    openai: callOpenAI,
    anthropic: callAnthropic,
    gemini: callGemini,
  };

  const allCandidates =
    input.provider === "gemini"
      ? buildGeminiModelCandidates(input.model)
      : [input.model || DEFAULT_MODELS[input.provider]];
  const candidates = allCandidates.slice(0, input.provider === "gemini" ? MAX_GEMINI_ATTEMPTS : 1);

  let lastErr: unknown;
  const attempted: string[] = [];

  for (let i = 0; i < candidates.length; i++) {
    const model = candidates[i];
    attempted.push(model);
    try {
      const raw = await callers[input.provider]({ ...input, model });
      const json = extractJson(raw);
      // valida estrutura; se falhar, retorna erro detalhado
      const parsed = ptdSchema.safeParse(json);
      if (!parsed.success) {
        const msg = parsed.error.issues
          .map((issue) => `${issue.path.join(".")}: ${issue.message}`)
          .slice(0, 8)
          .join("; ");
        const err: any = new Error(`JSON gerado não passou na validação: ${msg}`);
        err.issues = parsed.error.issues;
        err.rawJson = json;
        throw err;
      }
      return { ptd: parsed.data, modelUsed: model, attempts: attempted.length, attemptedModels: attempted };
    } catch (err) {
      lastErr = err;
      const hasNext = i < candidates.length - 1;
      const canFallback = input.provider === "gemini" && hasNext && shouldFallbackGeminiModel(err);
      if (!canFallback) throw err;
      // tenta próximo modelo automaticamente
    }
  }

  const finalErr: any = lastErr || new Error("Falha ao gerar PTD.");
  finalErr.attemptedModels = attempted;
  throw finalErr;
}

/** Erros transitórios: vale usar rascunho local ou tentar novamente. */
export function isTransientProviderFailure(err: unknown): boolean {
  return shouldFallbackGeminiModel(err);
}

export function getDefaultModel(provider: Provider) {
  return DEFAULT_MODELS[provider];
}

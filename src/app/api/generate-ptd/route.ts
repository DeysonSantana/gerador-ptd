import { NextRequest, NextResponse } from "next/server";
import { buildSystemPrompt, buildUserPrompt } from "@/lib/ai/prompt";
import { generatePTDWithAI, isTransientProviderFailure, type Provider } from "@/lib/ai/providers";
import { buildPTDFromParsed, parseUCText, type ParsedUC } from "@/lib/ptd/parse-uc";
import { validatePTDBusinessRules } from "@/lib/ptd/schema";
import type { PTD } from "@/types/ptd";

type Overrides = {
  docente?: string;
  turma?: string;
  dataInicio?: string;
  dataFim?: string;
  ambiente?: string;
  modalidade?: string;
};

function applyOverrides(ptd: PTD, o: Overrides) {
  if (o.docente) ptd.identification.docente = o.docente;
  if (o.turma) ptd.identification.turmaNome = o.turma;
  if (o.dataInicio) ptd.identification.dataInicio = o.dataInicio;
  if (o.dataFim) ptd.identification.dataFim = o.dataFim;
  if (o.ambiente) {
    ptd.lessonPlans = ptd.lessonPlans.map((l) => ({
      ...l,
      ambientePedagogico: l.ambientePedagogico || o.ambiente,
    }));
  }
  if (o.modalidade) {
    ptd.uc.modalidade = o.modalidade;
    ptd.uc.planoExecucao = o.modalidade;
    ptd.situations = ptd.situations.map((s) => ({ ...s, formaExecucao: s.formaExecucao || o.modalidade }));
    ptd.lessonPlans = ptd.lessonPlans.map((l) => ({ ...l, formaExecucao: l.formaExecucao || o.modalidade }));
    ptd.assessments = ptd.assessments.map((a) => ({ ...a, formaExecucao: a.formaExecucao || o.modalidade }));
  }
  return ptd;
}

function buildFallbackPTD(
  parsed: ParsedUC,
  provider: Provider,
  blockHours: 2 | 3 | 4,
  attemptedModels: string[],
  o: Overrides
): PTD {
  const ptd = buildPTDFromParsed(parsed, {
    docente: o.docente || "",
    blockHours,
    turma: o.turma,
    dataInicio: o.dataInicio,
    dataFim: o.dataFim,
  });
  applyOverrides(ptd, o);
  ptd.meta = {
    ...(ptd.meta || {}),
    provider,
    model: attemptedModels[attemptedModels.length - 1],
    promptVersion: "v1-fallback-local",
    generatedAt: new Date().toISOString(),
    notes: [
      ...(ptd.meta?.notes || []),
      `A IA não respondeu a tempo ou ficou indisponível. Tentativas: ${attemptedModels.join(" -> ") || "nenhuma"}.`,
      "Rascunho local gerado para não bloquear o planejamento. Revise e complete os textos antes de copiar/exportar.",
    ],
  };
  return ptd;
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const {
      rawText,
      provider,
      apiKey,
      model,
      blockHours,
      docente,
      turma,
      dataInicio,
      dataFim,
      ambiente,
      modalidade,
    } = body ?? {};

    if (!rawText || typeof rawText !== "string" || rawText.trim().length < 20) {
      return NextResponse.json(
        { error: "Cole o texto da UC (conteúdo muito curto)." },
        { status: 400 }
      );
    }
    if (!provider || !["openai", "anthropic", "gemini"].includes(provider)) {
      return NextResponse.json(
        { error: "Selecione um provedor: OpenAI, Anthropic ou Gemini." },
        { status: 400 }
      );
    }
    if (!apiKey || typeof apiKey !== "string" || apiKey.trim().length < 10) {
      return NextResponse.json(
        { error: "Informe a chave de API do provedor (BYOK). A chave não é armazenada." },
        { status: 400 }
      );
    }

    const bh = [2, 3, 4].includes(Number(blockHours)) ? (Number(blockHours) as 2 | 3 | 4) : 4;
    const parsed = parseUCText(rawText);
    const system = buildSystemPrompt();
    const prompt = buildUserPrompt(rawText, {
      blockHours: bh,
      docente,
      turma,
      dataInicio,
      dataFim,
      ambiente,
      modalidade,
      parsed,
    });

    const overrides: Overrides = { docente, turma, dataInicio, dataFim, ambiente, modalidade };

    let generation;
    try {
      generation = await generatePTDWithAI({
        provider: provider as Provider,
        apiKey: apiKey.trim(),
        model: typeof model === "string" && model.trim() ? model.trim() : undefined,
        prompt,
        system,
      });
    } catch (err: any) {
      console.error("[generate-ptd] IA falhou:", err?.message || err);
      if (!isTransientProviderFailure(err)) throw err;

      // Indisponibilidade/timeout: devolve um rascunho estruturado em vez de travar o instrutor.
      const attemptedModels: string[] = Array.isArray(err?.attemptedModels) ? err.attemptedModels : [];
      const ptd = buildFallbackPTD(parsed, provider as Provider, bh, attemptedModels, overrides);
      const validation = validatePTDBusinessRules(ptd);
      return NextResponse.json({
        ok: true,
        ptd,
        parsed,
        validation,
        modelUsed: null,
        attemptedModels,
        usedFallback: true,
        warning:
          "A IA não respondeu a tempo ou ficou indisponível. Geramos um rascunho local estruturado; revise e complete os textos antes de usar no SIG.",
        providerError: err?.message || "Falha transitória no provedor.",
      });
    }

    const { ptd, modelUsed, attempts, attemptedModels } = generation;

    // Regras determinísticas do sistema (autoridade final)
    ptd.blockHours = bh;
    applyOverrides(ptd as PTD, overrides);
    ptd.meta = {
      ...(ptd.meta || {}),
      provider: provider as Provider,
      model: modelUsed || (typeof model === "string" && model.trim() ? model.trim() : undefined),
      promptVersion: "v1",
      generatedAt: new Date().toISOString(),
      notes: [
        ...((ptd.meta?.notes as string[] | undefined) || []),
        attempts > 1
          ? `Fallback automático de modelo. Tentativas: ${attemptedModels.join(" -> ")}`
          : `Modelo usado: ${modelUsed}`,
      ],
    };

    const validation = validatePTDBusinessRules(ptd);

    return NextResponse.json({ ok: true, ptd, parsed, validation, modelUsed, attemptedModels });
  } catch (err: any) {
    console.error("[generate-ptd] falha:", err?.message || err);
    const message = err?.message || "Erro ao gerar PTD.";
    const status = err?.status && typeof err.status === "number" ? err.status : 500;
    const details = Array.isArray(err?.issues)
      ? err.issues.slice(0, 6).map((i: any) => ({ path: i.path, message: i.message }))
      : undefined;
    return NextResponse.json({ error: message, details }, { status });
  }
}

import { NextRequest, NextResponse } from "next/server";
import { buildSystemPrompt, buildUserPrompt } from "@/lib/ai/prompt";
import { generatePTDWithAI, type Provider } from "@/lib/ai/providers";
import { parseUCText } from "@/lib/ptd/parse-uc";
import { validatePTDBusinessRules } from "@/lib/ptd/schema";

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

    const generation = await generatePTDWithAI({
      provider: provider as Provider,
      apiKey: apiKey.trim(),
      model: typeof model === "string" && model.trim() ? model.trim() : undefined,
      prompt,
      system,
    });
    const { ptd, modelUsed, attempts, attemptedModels } = generation;

    // Regras determinísticas do sistema (autoridade final)
    ptd.blockHours = bh;
    if (docente) ptd.identification.docente = docente;
    if (turma) ptd.identification.turmaNome = turma;
    if (dataInicio) ptd.identification.dataInicio = dataInicio;
    if (dataFim) ptd.identification.dataFim = dataFim;
    if (ambiente) {
      ptd.lessonPlans = ptd.lessonPlans.map((l) => ({
        ...l,
        ambientePedagogico: l.ambientePedagogico || ambiente,
      }));
    }
    ptd.meta = {
      ...(ptd.meta || {}),
      provider: provider as Provider,
      model: modelUsed || (typeof model === "string" && model.trim() ? model.trim() : undefined),
      promptVersion: "v1",
      generatedAt: new Date().toISOString(),
      notes: [
        ...((ptd.meta?.notes as string[] | undefined) || []),
        attempts > 1 ? `Fallback autom?tico de modelo Gemini. Tentativas: ${attemptedModels.join(" -> ")}` : `Modelo usado: ${modelUsed}`,
      ],
    };

    const validation = validatePTDBusinessRules(ptd);

    return NextResponse.json({ ok: true, ptd, parsed, validation, modelUsed, attemptedModels });
  } catch (err: any) {
    const message = err?.message || "Erro ao gerar PTD.";
    const details = Array.isArray(err?.issues)
      ? err.issues.slice(0, 6).map((i: any) => ({ path: i.path, message: i.message }))
      : undefined;
    return NextResponse.json({ error: message, details }, { status: 500 });
  }
}

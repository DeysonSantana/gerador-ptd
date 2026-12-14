import { z } from "zod";

/**
 * Schema canônico do PTD (Zod) — rascunho inicial.
 *
 * Usado para:
 * - validar payloads do editor
 * - validar saída estruturada da IA (geração)
 * - validar antes de exportar (PDF/DOCX/copiar)
 *
 * Ajustar nomes/obrigatoriedade após Fase 0 com os dados brutos do SIG.
 */

export const blockHoursSchema = z.union([z.literal(2), z.literal(3), z.literal(4)]);

export const indicatorSchema = z.object({
  id: z.string().min(1),
  code: z.string().optional(),
  description: z.string().min(1, "Descrição do indicador é obrigatória"),
});

export const ksaSchema = z.object({
  conhecimentos: z.array(z.string().min(1)).default([]),
  habilidades: z.array(z.string().min(1)).default([]),
  atitudesValores: z.array(z.string().min(1)).default([]),
});

export const ucSchema = z.object({
  id: z.string().min(1),
  numero: z.string().optional(),
  nome: z.string().min(1, "Nome da UC é obrigatório"),
  objetivo: z.string().min(1, "Objetivo da UC é obrigatório"),
  cargaHorariaTotal: z.number().positive("Carga horária total deve ser > 0"),
  minutosHoraAula: z.number().positive().optional(),
  quantidadeAulas: z.number().int().positive().optional(),
  caracteristica: z.string().optional(),
  modalidade: z.string().optional(),
  planoExecucao: z.string().optional(),
  chPresencial: z.number().nonnegative().optional(),
  indicadores: z.array(indicatorSchema).min(1, "Informe ao menos 1 indicador"),
  baseKSA: ksaSchema.default({ conhecimentos: [], habilidades: [], atitudesValores: [] }),
});

export const identificationSchema = z.object({
  departamentoRegional: z.string().optional(),
  unidade: z.string().optional(),
  estado: z.string().optional(),
  turmaCodigo: z.string().optional(),
  turmaNome: z.string().optional(),
  docente: z.string().min(1, "Docente é obrigatório"),
  dataInicio: z.string().optional(),
  dataFim: z.string().optional(),
  diasSemanaHorario: z.string().optional(),
  frequencia: z.string().optional(),
});

export const situationSchema = z.object({
  id: z.string().min(1),
  titulo: z.string().min(1, "Título da Situação de Aprendizagem é obrigatório"),
  cargaHoraria: z.number().positive(),
  formaExecucao: z.string().optional(),
  planejamento: z.string().min(1, "Planejamento da SA é obrigatório"),
  descricao: z.string().min(1, "Descrição da SA é obrigatória"),
  recursosDidaticos: z.array(z.string().min(1)).default([]),
  indicadoresIds: z.array(z.string().min(1)).default([]),
  periodicidadeIndicadores: z.string().optional(),
  ksa: ksaSchema,
});

export const projectIntegratorSchema = z.object({
  descricao: z.string().min(1, "Contribuição para o Projeto Integrador é obrigatória"),
});

export const lessonPlanSchema = z.object({
  id: z.string().min(1),
  sequencia: z.number().int().positive(),
  data: z.string().optional(),
  horarioInicio: z.string().optional(),
  horarioFim: z.string().optional(),
  cargaHoraria: z.number().positive(),
  ambientePedagogico: z.string().optional(),
  docente: z.string().optional(),
  formaExecucao: z.string().optional(),
  situationId: z.string().optional(),
  recursosDidaticos: z.array(z.string().min(1)).default([]),
  ksa: ksaSchema,
  planejamento: z.string().min(1, "Planejamento da aula é obrigatório"),
  tituloAtividade: z.string().optional(),
  indicadoresIds: z.array(z.string().min(1)).default([]),
});

export const assessmentSchema = z.object({
  id: z.string().min(1),
  type: z.enum(["final", "recuperacao", "outra"]),
  procedimento: z.string().min(1, "Procedimento de avaliação é obrigatório"),
  descricao: z.string().min(1, "Descrição da avaliação é obrigatória"),
  indicadoresIds: z.array(z.string().min(1)).default([]),
  aulaReferencia: z.number().int().positive().optional(),
  formaExecucao: z.string().optional(),
  situationId: z.string().optional(),
});

export const generationMetaSchema = z.object({
  provider: z.enum(["openai", "anthropic", "gemini"]).optional(),
  model: z.string().optional(),
  promptVersion: z.string().optional(),
  generatedAt: z.string().optional(),
  notes: z.array(z.string()).optional(),
});

export const ptdSchema = z.object({
  id: z.string().min(1),
  status: z.enum(["rascunho", "final"]).default("rascunho"),
  blockHours: blockHoursSchema.default(4),
  identification: identificationSchema,
  uc: ucSchema,
  contribuicaoProjetoIntegrador: projectIntegratorSchema,
  situations: z.array(situationSchema).min(1, "Informe ao menos 1 Situação de Aprendizagem"),
  lessonPlans: z.array(lessonPlanSchema).min(1, "Informe ao menos 1 aula"),
  assessments: z.array(assessmentSchema).min(2, "Informe avaliação final e de recuperação"),
  meta: generationMetaSchema.optional(),
});

export type PTDInput = z.input<typeof ptdSchema>;
export type PTDOutput = z.output<typeof ptdSchema>;

/**
 * Validação determinística de regras de negócio do PTD.
 * Use após o parse do schema (estrutura) para garantir consistência.
 */
export function validatePTDBusinessRules(ptd: PTDOutput) {
  const issues: Array<{ level: "error" | "warning"; code: string; message: string; path?: string }> = [];

  const cargaAulas = ptd.lessonPlans.reduce((sum, l) => sum + l.cargaHoraria, 0);
  if (Math.abs(cargaAulas - ptd.uc.cargaHorariaTotal) > 0.01) {
    issues.push({
      level: "error",
      code: "HORAS_DIVERGENTES",
      message: `Soma das horas das aulas (${cargaAulas}h) difere da carga da UC (${ptd.uc.cargaHorariaTotal}h).`,
      path: "lessonPlans",
    });
  }

  const hasFinal = ptd.assessments.some((a) => a.type === "final");
  const hasRec = ptd.assessments.some((a) => a.type === "recuperacao");
  if (!hasFinal) {
    issues.push({ level: "error", code: "AVALIACAO_FINAL_AUSENTE", message: "Avaliação final é obrigatória.", path: "assessments" });
  }
  if (!hasRec) {
    issues.push({ level: "error", code: "RECUPERACAO_AUSENTE", message: "Avaliação de recuperação é obrigatória.", path: "assessments" });
  }

  const covered = new Set<string>();
  for (const s of ptd.situations) s.indicadoresIds.forEach((id) => covered.add(id));
  for (const l of ptd.lessonPlans) l.indicadoresIds.forEach((id) => covered.add(id));
  for (const a of ptd.assessments) a.indicadoresIds.forEach((id) => covered.add(id));
  const missing = ptd.uc.indicadores.filter((i) => !covered.has(i.id)).map((i) => i.code ?? i.description);
  if (missing.length > 0) {
    issues.push({
      level: "warning",
      code: "INDICADORES_SEM_COBERTURA",
      message: `Indicadores sem cobertura em aulas/avaliações: ${missing.join(", ")}`,
      path: "uc.indicadores",
    });
  }

  // Bloco coerente (aviso): permite última aula residual
  const nonResidual = ptd.lessonPlans.filter((l) => l.cargaHoraria !== ptd.blockHours);
  const residualOk = nonResidual.length <= 1; // tolera 1 aula residual
  if (!residualOk) {
    issues.push({
      level: "warning",
      code: "BLOCO_INCONSISTENTE",
      message: `Há aulas com carga diferente do bloco configurado (${ptd.blockHours}h). Verifique se é intencional.`,
      path: "lessonPlans",
    });
  }

  return {
    valid: !issues.some((i) => i.level === "error"),
    issues,
    totals: {
      cargaHorariaUC: ptd.uc.cargaHorariaTotal,
      cargaHorariaAulas: cargaAulas,
      quantidadeAulas: ptd.lessonPlans.length,
      indicadoresSemCobertura: missing,
      temAvaliacaoFinal: hasFinal,
      temAvaliacaoRecuperacao: hasRec,
    },
  };
}

/**
 * Tipos canônicos do PTD (Plano de Trabalho Docente) — SENAC.
 *
 * Fonte de verdade: modelo do SIG + confirmações do instrutor.
 * Este arquivo define o contrato de dados usado por: editor, geração IA, validação e exportação.
 *
 * IMPORTANTE: nomes/rótulos exibidos na UI devem seguir o SIG; ajuste após Fase 0 (dados brutos).
 */

export type PTDStatus = "rascunho" | "final";
export type BlockHours = 2 | 3 | 4;
export type Modality = "Presencial" | "EAD" | "Hibrido" | string;
export type AssessmentType = "final" | "recuperacao" | "outra";

export interface Indicator {
  id: string;
  code?: string; // ex.: "Indicador 1"
  description: string;
}

export interface KnowledgeSkillsAttitudes {
  conhecimentos: string[];
  habilidades: string[];
  atitudesValores: string[];
}

export interface UC {
  id: string;
  numero?: string; // ex.: "UC 1"
  nome: string;
  objetivo: string; // campo separado (confirmado)
  cargaHorariaTotal: number; // horas
  minutosHoraAula?: number; // ex.: 60
  quantidadeAulas?: number; // calculado = cargaHorariaTotal / bloco (referência)
  caracteristica?: string; // ex.: "Desenvolve Competência"
  modalidade?: Modality;
  planoExecucao?: string; // ex.: "Presencial"
  chPresencial?: number;
  indicadores: Indicator[];
  /** K/S/A base da UC/SA (podem ser replicados por aula) */
  baseKSA: KnowledgeSkillsAttitudes;
}

export interface PTDIdentification {
  departamentoRegional?: string;
  unidade?: string; // Extensão/Centro
  estado?: string; // ex.: "Aprovado"
  turmaCodigo?: string;
  turmaNome?: string;
  docente: string;
  dataInicio?: string; // ISO date (yyyy-mm-dd) ou dd/mm/aaaa conforme SIG
  dataFim?: string;
  diasSemanaHorario?: string; // ex.: "2ª à 6ª (14:00 às 18:00)"
  frequencia?: string;
}

export interface Situation {
  id: string;
  titulo: string;
  cargaHoraria: number;
  formaExecucao?: Modality;
  /** Contextualização / provocação inicial */
  planejamento: string;
  /** Descrição geral da SA */
  descricao: string;
  recursosDidaticos: string[];
  indicadoresIds: string[]; // refs Indicator.id
  periodicidadeIndicadores?: string;
  ksa: KnowledgeSkillsAttitudes;
}

export interface ProjectIntegratorContribution {
  /** Contribuição da UC para o Projeto Integrador (campo próprio no SIG) */
  descricao: string;
}

export interface LessonPlan {
  id: string;
  sequencia: number; // Aula 1..N
  data?: string;
  horarioInicio?: string;
  horarioFim?: string;
  cargaHoraria: number; // 2 | 3 | 4 (ou residual)
  ambientePedagogico?: string;
  docente?: string;
  formaExecucao?: Modality;
  situationId?: string; // ref Situation.id
  recursosDidaticos: string[];
  /** K/S/A repetidos por aula (confirmado) */
  ksa: KnowledgeSkillsAttitudes;
  /** Conteúdo + atividades/estratégias */
  planejamento: string;
  tituloAtividade?: string;
  indicadoresIds: string[];
}

export interface Assessment {
  id: string;
  type: AssessmentType;
  procedimento: string; // ex.: "Atividade Prática"
  descricao: string;
  indicadoresIds: string[];
  aulaReferencia?: number; // sequência da aula
  formaExecucao?: Modality;
  situationId?: string;
}

export interface GenerationMeta {
  provider?: "openai" | "anthropic" | "gemini";
  model?: string;
  promptVersion?: string;
  generatedAt?: string;
  notes?: string[];
}

export interface PTD {
  id: string;
  status: PTDStatus;
  blockHours: BlockHours;
  identification: PTDIdentification;
  uc: UC;
  /** Contribuição para o Projeto Integrador (campo próprio) */
  contribuicaoProjetoIntegrador: ProjectIntegratorContribution;
  situations: Situation[]; // normalmente 1..N
  lessonPlans: LessonPlan[];
  /** Deve conter ao menos 1 final e 1 recuperação */
  assessments: Assessment[];
  meta?: GenerationMeta;
}

/** Resultado de validação determinística (regras de negócio). */
export interface PTDValidationIssue {
  level: "error" | "warning";
  code: string;
  message: string;
  path?: string;
}

export interface PTDValidationResult {
  valid: boolean;
  issues: PTDValidationIssue[];
  totals: {
    cargaHorariaUC: number;
    cargaHorariaAulas: number;
    quantidadeAulas: number;
    indicadoresSemCobertura: string[];
    temAvaliacaoFinal: boolean;
    temAvaliacaoRecuperacao: boolean;
  };
}

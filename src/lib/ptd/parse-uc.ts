import type { PTD, Indicator, LessonPlan, Assessment } from "@/types/ptd";

export interface ParsedUC {
  numero?: string;
  nome: string;
  objetivo: string;
  cargaHorariaTotal: number;
  indicadores: Indicator[];
  conhecimentos: string[];
  habilidades: string[];
  atitudesValores: string[];
  orientacoesPedagogicas?: string;
  raw: string;
}

function clean(s: string) {
  return s.replace(/\r/g, "").trim();
}

function extractList(block: string): string[] {
  return block
    .split(/\n/)
    .map((l) => l.replace(/^\s*(?:\d+[\.)\-]|[-•])\s*/, "").trim())
    .filter((l) => l.length > 0);
}

function sectionAfter(text: string, label: RegExp, nextLabels: RegExp[]): string {
  const m = label.exec(text);
  if (!m) return "";
  const start = m.index + m[0].length;
  let end = text.length;
  for (const nl of nextLabels) {
    const mm = nl.exec(text.slice(start));
    if (mm) {
      const idx = start + mm.index;
      if (idx < end) end = idx;
    }
  }
  return text.slice(start, end).trim();
}

export function parseUCText(rawInput: string): ParsedUC {
  const raw = clean(rawInput);
  const text = raw;

  // UC name/number
  const ucMatch = text.match(/UC\s*(\d+)\s*[:\-]\s*([^\n]+)/i) || text.match(/Unidade Curricular\s*(\d+)?\s*[:\-]\s*([^\n]+)/i);
  const numero = ucMatch ? (ucMatch[1] ? `UC ${ucMatch[1]}` : undefined) : undefined;
  const nome = ucMatch ? clean(ucMatch[2]) : "Unidade Curricular";

  // carga horária
  const chMatch = text.match(/Carga hor[áa]ria(?: m[íi]nima)?\s*:\s*(\d+)\s*h/i) || text.match(/(\d+)\s*h/i);
  const cargaHorariaTotal = chMatch ? parseInt(chMatch[1], 10) : 0;

  // indicadores
  const indBlock = sectionAfter(text, /Indicadores\s*/i, [/Elementos da Compet[êe]ncia/i, /Conhecimentos/i, /Habilidades/i, /Atitudes/i, /Carga hor[áa]ria/i]);
  const indicadores: Indicator[] = extractList(indBlock)
    .filter((l) => !/^sigla\s*:/i.test(l) && l.length > 3)
    .map((description, i) => ({ id: `ind-${i + 1}`, code: `Indicador ${i + 1}`, description }));

  const conhecimentos = extractList(sectionAfter(text, /Conhecimentos\s*/i, [/Habilidades/i, /Atitudes/i, /Unidade Curricular/i, /Sugere-se/i, /Recomenda-se/i]));
  const habilidades = extractList(sectionAfter(text, /Habilidades\s*/i, [/Atitudes/i, /Conhecimentos/i, /Unidade Curricular/i, /Sugere-se/i]));
  const atitudesValores = extractList(sectionAfter(text, /Atitudes\s*\/?\s*Valores\s*/i, [/Habilidades/i, /Conhecimentos/i, /Unidade Curricular/i, /Sugere-se/i]));

  // objetivo/orientações: texto pedagógico após "Unidade Curricular..." ou "Sugere-se"
  let objetivo = "";
  const objMatch = text.match(/(?:Objetivo\s*(?:da\s*UC)?\s*[:\-]\s*)([\s\S]*?)(?:\n\s*\n|\n(?:Indicadores|Conhecimentos|Habilidades|Atitudes|Situa))/i);
  if (objMatch) {
    objetivo = clean(objMatch[1]);
  } else {
    const sug = text.match(/((?:Sugere-se|Recomenda-se)[\s\S]*)$/i);
    objetivo = sug ? clean(sug[1]).slice(0, 800) : "";
  }

  const orientacoesPedagogicas = (() => {
    const sug = text.match(/((?:Sugere-se|Recomenda-se)[\s\S]*)$/i);
    return sug ? clean(sug[1]) : undefined;
  })();

  return {
    numero,
    nome,
    objetivo: objetivo || `Desenvolver competências relacionadas a ${nome.toLowerCase()}.`,
    cargaHorariaTotal,
    indicadores,
    conhecimentos,
    habilidades,
    atitudesValores,
    orientacoesPedagogicas,
    raw,
  };
}

export function buildPTDFromParsed(parsed: ParsedUC, opts: { docente: string; blockHours: 2 | 3 | 4; turma?: string; dataInicio?: string; dataFim?: string }): PTD {
  const { docente, blockHours, turma, dataInicio, dataFim } = opts;
  const total = parsed.cargaHorariaTotal || blockHours * 12;
  const count = Math.ceil(total / blockHours);
  const lessonPlans: LessonPlan[] = [];
  let remaining = total;
  for (let i = 1; i <= count; i++) {
    const h = Math.min(blockHours, remaining);
    remaining -= h;
    lessonPlans.push({
      id: `aula-${i}`,
      sequencia: i,
      cargaHoraria: h,
      recursosDidaticos: [],
      ksa: {
        conhecimentos: parsed.conhecimentos,
        habilidades: parsed.habilidades,
        atitudesValores: parsed.atitudesValores,
      },
      planejamento: "",
      indicadoresIds: parsed.indicadores.map((x) => x.id),
    });
  }

  const assessments: Assessment[] = [
    {
      id: "av-final",
      type: "final",
      procedimento: "Atividade Prática",
      descricao: "",
      indicadoresIds: parsed.indicadores.map((x) => x.id),
      aulaReferencia: lessonPlans.length,
      formaExecucao: "Presencial",
    },
    {
      id: "av-recuperacao",
      type: "recuperacao",
      procedimento: "Atividade Prática (recuperação)",
      descricao: "",
      indicadoresIds: parsed.indicadores.map((x) => x.id),
      formaExecucao: "Presencial",
    },
  ];

  const now = new Date().toISOString();
  return {
    id: `ptd-${Date.now()}`,
    status: "rascunho",
    blockHours,
    identification: {
      docente,
      turmaNome: turma,
      dataInicio,
      dataFim,
    },
    uc: {
      id: "uc-1",
      numero: parsed.numero,
      nome: parsed.nome,
      objetivo: parsed.objetivo,
      cargaHorariaTotal: total,
      minutosHoraAula: 60,
      quantidadeAulas: count,
      indicadores: parsed.indicadores,
      baseKSA: {
        conhecimentos: parsed.conhecimentos,
        habilidades: parsed.habilidades,
        atitudesValores: parsed.atitudesValores,
      },
    },
    contribuicaoProjetoIntegrador: { descricao: "" },
    situations: [
      {
        id: "sa-1",
        titulo: `Situação-problema: ${parsed.nome}`,
        cargaHoraria: total,
        formaExecucao: "Presencial",
        planejamento: "",
        descricao: "",
        recursosDidaticos: [],
        indicadoresIds: parsed.indicadores.map((x) => x.id),
        ksa: {
          conhecimentos: parsed.conhecimentos,
          habilidades: parsed.habilidades,
          atitudesValores: parsed.atitudesValores,
        },
      },
    ],
    lessonPlans,
    assessments,
    meta: { generatedAt: now, notes: ["Rascunho gerado localmente a partir do texto da UC. Use 'Gerar com IA' para completar o PTD."] },
  };
}

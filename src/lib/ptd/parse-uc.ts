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

export function buildPTDFromParsed(
  parsed: ParsedUC,
  opts: { docente: string; blockHours: 2 | 3 | 4; turma?: string; dataInicio?: string; dataFim?: string }
): PTD {
  const { docente, blockHours, turma, dataInicio, dataFim } = opts;
  const total = parsed.cargaHorariaTotal || blockHours * 12;
  const count = Math.ceil(total / blockHours);
  const indicadoresIds = parsed.indicadores.map((x) => x.id);
  const indicadoresTexto = parsed.indicadores.map((x) => x.description).join("; ") || "os indicadores da UC";
  const recursos = ["Computador/tablet com internet", "Quadro ou projetor", "Material didático da UC"];
  const ksa = {
    conhecimentos: parsed.conhecimentos,
    habilidades: parsed.habilidades,
    atitudesValores: parsed.atitudesValores,
  };
  const ksaTexto = [
    parsed.conhecimentos.length ? `Conhecimentos: ${parsed.conhecimentos.join(", ")}` : "",
    parsed.habilidades.length ? `Habilidades: ${parsed.habilidades.join(", ")}` : "",
    parsed.atitudesValores.length ? `Atitudes e valores: ${parsed.atitudesValores.join(", ")}` : "",
  ]
    .filter(Boolean)
    .join("\n");

  const lessonPlans: LessonPlan[] = [];
  let remaining = total;
  for (let i = 1; i <= count; i++) {
    const h = Math.min(blockHours, remaining);
    remaining -= h;
    const foco = parsed.indicadores[(i - 1) % Math.max(parsed.indicadores.length, 1)];
    lessonPlans.push({
      id: `aula-${i}`,
      sequencia: i,
      cargaHoraria: h,
      ambientePedagogico: "Laboratório de informática",
      formaExecucao: "Presencial",
      situationId: "sa-1",
      tituloAtividade: `Aula ${i} - ${parsed.nome}`,
      recursosDidaticos: recursos,
      ksa,
      planejamento:
        `Conteúdo: ${parsed.conhecimentos.join(", ") || parsed.objetivo}\n` +
        `Atividades e estratégias: contextualizar situações reais de trabalho; demonstrar o procedimento; ` +
        `orientar prática individual e em dupla; socializar resultados e registrar evidências.\n` +
        `Foco da aula: ${foco ? foco.description : indicadoresTexto}.\n` +
        `K/S/A trabalhados:\n${ksaTexto || "Extraídos da UC."}`.trim(),
      indicadoresIds,
    });
  }

  const assessments: Assessment[] = [
    {
      id: "av-final",
      type: "final",
      procedimento: "Atividade Prática",
      descricao: `Avaliação final prática para verificar a consecução dos indicadores: ${indicadoresTexto}. O instrutor deve observar a aplicação dos conhecimentos, habilidades e atitudes em uma situação-problema representativa da UC.`,
      indicadoresIds,
      aulaReferencia: lessonPlans.length,
      formaExecucao: "Presencial",
      situationId: "sa-1",
    },
    {
      id: "av-recuperacao",
      type: "recuperacao",
      procedimento: "Atividade Prática (recuperação)",
      descricao: `Atividade de recuperação com nova mediação e reforço orientado dos indicadores não demonstrados: ${indicadoresTexto}. Registrar evidências e resultado final.`,
      indicadoresIds,
      formaExecucao: "Presencial",
      situationId: "sa-1",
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
      caracteristica: "Desenvolve Competência",
      modalidade: "Presencial",
      planoExecucao: "Presencial",
      indicadores: parsed.indicadores,
      baseKSA: ksa,
    },
    contribuicaoProjetoIntegrador: {
      descricao: `A UC ${parsed.nome} contribui para o Projeto Integrador ao aplicar ${parsed.objetivo.charAt(0).toLowerCase() + parsed.objetivo.slice(1)} em situações reais de trabalho, articulando: ${indicadoresTexto}.`,
    },
    situations: [
      {
        id: "sa-1",
        titulo: `Situação-problema: ${parsed.nome}`,
        cargaHoraria: total,
        formaExecucao: "Presencial",
        planejamento:
          `Contextualização: ${parsed.objetivo}\n` +
          `Desafio: resolver uma situação-problema típica da área, identificando necessidades, recursos e critérios de qualidade.\n` +
          `Reflexão: comparar procedimentos, discutir erros e retomar os indicadores ${indicadoresTexto}.\n` +
          `Ação: executar a atividade prática e registrar evidências.\n` +
          `K/S/A da situação:\n${ksaTexto || "Extraídos da UC."}`.trim(),
        descricao: `Situação de Aprendizagem de ${total}h voltada a ${parsed.nome}. Os conhecimentos, habilidades e atitudes da UC são trabalhados de forma integrada e repetidos em todas as aulas. ${parsed.orientacoesPedagogicas || ""}`.trim(),
        recursosDidaticos: recursos,
        indicadoresIds,
        ksa,
      },
    ],
    lessonPlans,
    assessments,
    meta: { generatedAt: now, notes: ["Rascunho gerado localmente a partir do texto da UC. Revise e complete antes de exportar."] },
  };
}

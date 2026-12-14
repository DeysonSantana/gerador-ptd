import type { ParsedUC } from "@/lib/ptd/parse-uc";

export function buildSystemPrompt() {
  return `Você é um instrutor e planejador pedagógico do SENAC.
Sua tarefa: transformar o texto bruto de uma Unidade Curricular (UC) em um JSON COMPLETO de PTD (Plano de Trabalho Docente) no padrão do SIG.

REGRAS OBRIGATÓRIAS:
- Responda SOMENTE com JSON válido (sem markdown, sem comentários).
- Idioma: Português do Brasil.
- Gere conteúdo técnico-pedagógico coerente com a UC.
- Respeite a carga horária total: a soma de cargaHoraria de todas as aulas DEVE ser exatamente igual a uc.cargaHorariaTotal.
- Gere a quantidade de aulas = cargaHorariaTotal / blockHours (arredondando para cima apenas se houver resto; a última aula absorve o resto).
- Cada aula deve ter planejamento com CONTEÚDO e ATIVIDADES/ESTRATÉGIAS claros.
- Cubra TODOS os indicadores ao longo das aulas e nas avaliações.
- Inclua "Contribuição para o Projeto Integrador" (campo próprio).
- Inclua DUAS avaliações: uma type="final" e uma type="recuperacao" (separadas).
- Conhecimentos/Habilidades/Atitudes e Valores devem aparecer na Situação de Aprendizagem e se repetir nas aulas.
- "Objetivo da UC" deve ser um campo separado e claro.
- Use IDs estáveis simples: "ind-1", "sa-1", "aula-1", "av-final", "av-recuperacao".
- Não invente dados pessoais; se faltar docente/turma/data, deixe string vazia ou omita campos opcionais.

ESTRUTURA JSON (deve seguir exatamente este formato):
{
  "id": "ptd-1",
  "status": "rascunho",
  "blockHours": 4,
  "identification": {
    "docente": "",
    "turmaNome": "",
    "dataInicio": "",
    "dataFim": "",
    "diasSemanaHorario": "",
    "unidade": "",
    "departamentoRegional": ""
  },
  "uc": {
    "id": "uc-1",
    "numero": "UC 1",
    "nome": "...",
    "objetivo": "...",
    "cargaHorariaTotal": 48,
    "minutosHoraAula": 60,
    "quantidadeAulas": 12,
    "caracteristica": "Desenvolve Competência",
    "modalidade": "Presencial",
    "planoExecucao": "Presencial",
    "indicadores": [{"id":"ind-1","code":"Indicador 1","description":"..."}],
    "baseKSA": {"conhecimentos":["..."],"habilidades":["..."],"atitudesValores":["..."]}
  },
  "contribuicaoProjetoIntegrador": {"descricao": "..."},
  "situations": [
    {
      "id":"sa-1",
      "titulo":"Situação-problema: ...",
      "cargaHoraria": 48,
      "formaExecucao":"Presencial",
      "planejamento":"(contextualização, desafios, reflexão, ação - texto corrido ou em tópicos)",
      "descricao":"...",
      "recursosDidaticos":["..."],
      "indicadoresIds":["ind-1"],
      "ksa": {"conhecimentos":["..."],"habilidades":["..."],"atitudesValores":["..."]}
    }
  ],
  "lessonPlans": [
    {
      "id":"aula-1",
      "sequencia":1,
      "cargaHoraria":4,
      "ambientePedagogico":"Laboratório de informática",
      "formaExecucao":"Presencial",
      "situationId":"sa-1",
      "recursosDidaticos":["..."],
      "ksa": {"conhecimentos":["..."],"habilidades":["..."],"atitudesValores":["..."]},
      "planejamento":"Conteúdo: ...\\nAtividades:\\n- ...",
      "tituloAtividade":"Aula 1 - ...",
      "indicadoresIds":["ind-1"]
    }
  ],
  "assessments": [
    {
      "id":"av-final",
      "type":"final",
      "procedimento":"Atividade Prática",
      "descricao":"...",
      "indicadoresIds":["ind-1"],
      "aulaReferencia": 12,
      "formaExecucao":"Presencial",
      "situationId":"sa-1"
    },
    {
      "id":"av-recuperacao",
      "type":"recuperacao",
      "procedimento":"Atividade Prática (recuperação)",
      "descricao":"...",
      "indicadoresIds":["ind-1"],
      "formaExecucao":"Presencial",
      "situationId":"sa-1"
    }
  ],
  "meta": {"promptVersion":"v1", "notes":["Gerado por IA a partir do texto bruto da UC"]}
}

Gere o PTD completo, com todas as aulas preenchidas.`;
}

export function buildUserPrompt(rawText: string, opts: { blockHours: 2 | 3 | 4; docente?: string; turma?: string; dataInicio?: string; dataFim?: string; ambiente?: string; modalidade?: string; parsed?: ParsedUC }) {
  const { blockHours, docente, turma, dataInicio, dataFim, ambiente, modalidade, parsed } = opts;
  const header = [
    `CONFIGURAÇÕES DO PTD:`,
    `- Bloco de horas por aula: ${blockHours}h`,
    docente ? `- Docente: ${docente}` : `- Docente: (não informado)`,
    turma ? `- Turma: ${turma}` : `- Turma: (não informada)`,
    dataInicio ? `- Data início: ${dataInicio}` : null,
    dataFim ? `- Data fim: ${dataFim}` : null,
    ambiente ? `- Ambiente pedagógico padrão: ${ambiente}` : `- Ambiente pedagógico padrão: Laboratório de informática`,
    modalidade ? `- Modalidade/plano de execução: ${modalidade}` : `- Modalidade/plano de execução: Presencial`,
    parsed?.cargaHorariaTotal ? `- Carga horária total (extraída): ${parsed.cargaHorariaTotal}h` : null,
    parsed?.indicadores?.length ? `- Indicadores extraídos: ${parsed.indicadores.length}` : null,
  ].filter(Boolean).join("\n");

  return `${header}

TEXTO BRUTO DA UC (cole abaixo, extraia e estruture tudo):
---
${rawText}
---

TAREFA:
1. Extraia do texto: nome/numero da UC, objetivo, carga horária, indicadores, conhecimentos, habilidades, atitudes/valores e orientações pedagógicas.
2. Gere o PTD COMPLETO no JSON especificado, preenchendo: identificação, UC, contribuição para o Projeto Integrador, Situação de Aprendizagem, TODAS as aulas (cronograma por bloco de ${blockHours}h), avaliação final e avaliação de recuperação.
3. Garanta que a soma das horas das aulas seja exatamente a carga horária total.
4. Retorne SOMENTE o JSON.`;
}

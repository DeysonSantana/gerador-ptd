"use client";

import { useMemo, useState } from "react";
import type { PTD, PTDValidationResult } from "@/types/ptd";
import { parseUCText, buildPTDFromParsed } from "@/lib/ptd/parse-uc";

type Provider = "openai" | "anthropic" | "gemini";

const EXAMPLE = `UC1: Desenvolver algoritmos
Sigla:

Indicadores

1. Constrói algoritmos de acordo com conceitos da lógica de programação.
2. Soluciona situações-problema utilizando lógica de programação.

Elementos da Competência

Carga horária mínima: 48h
Carga horária máxima: 48h

Conhecimentos
1. Conceitos: lógica de programação, linguagens de programação e portugol.
2. Utilização de variáveis, operadores lógicos e aritméticos na criação de algoritmos.
3. Aplicação de estruturas condicionais e de repetição na criação de algoritmos.
4. Conceitos de programação orientada a objetos.
5. Funções e procedimentos: declaração, parâmetros, retorno e chamada.
Habilidades
1. Criar algoritmos estruturados.
2. Utilizar algoritmos.
Atitudes/Valores
1. Proatividade no desenvolvimento das atividades profissionais.
2. Colaboração no desenvolvimento do trabalho em equipe.
3. Respeito aos direitos de propriedade intelectual.

Unidade Curricular 1: Desenvolver algoritmos
Sugere-se um trabalho predominantemente prático no estudo da Lógica de Programação, mesmo em sua conceituação. Os alunos devem ser impulsionados através de exemplos do dia a dia ao entendimento do significado do Raciocínio Lógico e suas implicações no seu mundo e como transportar isso para a criação dos algoritmos que por sua vez se transformarão nos programas.
Recomenda-se listas de exercícios bem como sites de jogos que trabalham raciocínio lógico para que interajam com alunos e proporcionem um melhor aprendizado.
Conceitos de Programação Orientada a Objeto devem ser trabalhados e que ao final da UC o aluno entenda que a Lógica de Programação é o primeiro passo para o aprendizado da programação de sistemas.`;

function CopyButton({ text, label = "Copiar" }: { text: string; label?: string }) {
  const [ok, setOk] = useState(false);
  return (
    <button
      type="button"
      className="inline-flex items-center rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-600 hover:bg-slate-50 hover:text-slate-900 disabled:opacity-40 transition-colors"
      onClick={async (e) => {
        e.preventDefault();
        e.stopPropagation();
        await navigator.clipboard.writeText(text || "");
        setOk(true);
        setTimeout(() => setOk(false), 1200);
      }}
      disabled={!text}
      title="Copiar para colar no SIG"
    >
      {ok ? "Copiado!" : label}
    </button>
  );
}

function Field({
  label,
  value,
  onChange,
  multiline = false,
  rows = 3,
  placeholder,
}: {
  label: string;
  value: string;
  onChange?: (v: string) => void;
  multiline?: boolean;
  rows?: number;
  placeholder?: string;
}) {
  return (
    <div className="min-w-0">
      <div className="flex items-center justify-between gap-2 mb-1.5">
        <label className="label mb-0">{label}</label>
        <CopyButton text={value} />
      </div>
      {multiline ? (
        <textarea
          className="input min-h-[88px] resize-y"
          rows={rows}
          value={value}
          placeholder={placeholder}
          onChange={(e) => onChange?.(e.target.value)}
        />
      ) : (
        <input className="input" value={value} placeholder={placeholder} onChange={(e) => onChange?.(e.target.value)} />
      )}
    </div>
  );
}

function Section({
  title,
  subtitle,
  children,
  copyText,
  defaultOpen = true,
}: {
  title: string;
  subtitle?: string;
  children: React.ReactNode;
  copyText?: string;
  defaultOpen?: boolean;
}) {
  return (
    <details className="card overflow-hidden group" open={defaultOpen}>
      <summary className="cursor-pointer list-none px-4 md:px-5 py-4 flex items-start justify-between gap-3 border-b border-transparent group-open:border-slate-100 group-open:bg-slate-50/40">
        <div className="min-w-0">
          <h3 className="section-title">{title}</h3>
          {subtitle && <p className="text-xs text-slate-500 mt-1 leading-relaxed">{subtitle}</p>}
        </div>
        <div className="flex items-center gap-2 shrink-0">
          {copyText !== undefined && <CopyButton text={copyText} label="Copiar seção" />}
          <span className="text-slate-400 text-xs mt-1 select-none group-open:rotate-180 transition-transform">▾</span>
        </div>
      </summary>
      <div className="p-4 md:p-5">{children}</div>
    </details>
  );
}

function Stat({ label, value, tone = "slate" }: { label: string; value: string; tone?: "slate" | "green" | "amber" }) {
  const toneClass =
    tone === "green"
      ? "bg-emerald-50 border-emerald-200 text-emerald-800"
      : tone === "amber"
      ? "bg-amber-50 border-amber-200 text-amber-800"
      : "bg-slate-50/80 border-slate-200 text-slate-800";
  return (
    <div className={`rounded-xl border px-3 py-2.5 ${toneClass}`}>
      <p className="text-[11px] uppercase tracking-wide font-semibold opacity-70">{label}</p>
      <p className="text-sm font-semibold mt-0.5 break-words">{value}</p>
    </div>
  );
}

function StepCard({ step, title, desc }: { step: string; title: string; desc: string }) {
  return (
    <div className="card-soft p-4">
      <p className="text-[11px] font-semibold text-slate-500 uppercase tracking-wide">Passo {step}</p>
      <p className="text-sm font-semibold text-slate-800 mt-1">{title}</p>
      <p className="text-xs text-slate-500 mt-1 leading-relaxed">{desc}</p>
    </div>
  );
}

function listToText(items: string[]) {
  return items.map((i, idx) => `${idx + 1}. ${i}`).join("\n");
}

export default function Home() {
  const [rawText, setRawText] = useState("");
  const [provider, setProvider] = useState<Provider>("gemini");
  const [apiKey, setApiKey] = useState("");
  const [model, setModel] = useState("");
  const [blockHours, setBlockHours] = useState<2 | 3 | 4>(4);
  const [docente, setDocente] = useState("");
  const [turma, setTurma] = useState("");
  const [dataInicio, setDataInicio] = useState("");
  const [dataFim, setDataFim] = useState("");
  const [ambiente, setAmbiente] = useState("Laboratório de informática");
  const [modalidade, setModalidade] = useState("Presencial");

  const [ptd, setPtd] = useState<PTD | null>(null);
  const [validation, setValidation] = useState<PTDValidationResult | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [info, setInfo] = useState<string | null>(null);

  const parsedPreview = useMemo(() => {
    if (!rawText.trim()) return null;
    try {
      return parseUCText(rawText);
    } catch {
      return null;
    }
  }, [rawText]);

  function updatePTD(mutator: (draft: PTD) => void) {
    setPtd((prev) => {
      if (!prev) return prev;
      const next = structuredClone(prev);
      mutator(next);
      return next;
    });
  }

  async function handleLocalExtract() {
    setError(null);
    if (!rawText.trim()) {
      setError("Cole o texto da UC primeiro.");
      return;
    }
    const parsed = parseUCText(rawText);
    const draft = buildPTDFromParsed(parsed, { docente, blockHours, turma, dataInicio, dataFim });
    draft.identification.diasSemanaHorario = draft.identification.diasSemanaHorario || "";
    setPtd(draft);
    setValidation(null);
    setInfo("Extração local concluída (estrutura base). Para gerar o PTD completo (aulas, SA, avaliações, PI) use 'Gerar PTD com IA'.");
  }

  async function handleGenerate() {
    setError(null);
    setInfo(null);
    if (!rawText.trim()) {
      setError("Cole o texto da UC.");
      return;
    }
    if (!apiKey.trim()) {
      setError("Informe a chave de API do provedor (BYOK).");
      return;
    }
    setLoading(true);
    try {
      const res = await fetch("/api/generate-ptd", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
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
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data?.error || "Falha na geração.");
      }
      setPtd(data.ptd);
      setValidation(data.validation || null);
      const used = data?.modelUsed ? ` Modelo usado: ${data.modelUsed}.` : "";
      const attempts =
        Array.isArray(data?.attemptedModels) && data.attemptedModels.length > 1
          ? ` Tentativas: ${data.attemptedModels.join(" -> ")}.`
          : "";
      const warning = data?.warning ? ` ${data.warning}` : "";
      setInfo(`PTD pronto. Revise os campos antes de exportar/copiar para o SIG.${used}${attempts}${warning}`);
    } catch (e: any) {
      setError(e.message || "Erro ao gerar PTD.");
    } finally {
      setLoading(false);
    }
  }

  function copyAll() {
    if (!ptd) return "";
    const lines: string[] = [];
    lines.push(`UC: ${ptd.uc.numero ? ptd.uc.numero + " - " : ""}${ptd.uc.nome}`);
    lines.push(`Objetivo da UC: ${ptd.uc.objetivo}`);
    lines.push(`Carga horária: ${ptd.uc.cargaHorariaTotal}h`);
    lines.push(`Docente: ${ptd.identification.docente}`);
    lines.push("");
    lines.push("INDICADORES");
    lines.push(listToText(ptd.uc.indicadores.map((i) => i.description)));
    lines.push("");
    lines.push("CONHECIMENTOS");
    lines.push(listToText(ptd.uc.baseKSA.conhecimentos));
    lines.push("HABILIDADES");
    lines.push(listToText(ptd.uc.baseKSA.habilidades));
    lines.push("ATITUDES/VALORES");
    lines.push(listToText(ptd.uc.baseKSA.atitudesValores));
    lines.push("");
    lines.push("CONTRIBUIÇÃO PARA O PROJETO INTEGRADOR");
    lines.push(ptd.contribuicaoProjetoIntegrador.descricao);
    lines.push("");
    for (const sa of ptd.situations) {
      lines.push(`SITUAÇÃO DE APRENDIZAGEM: ${sa.titulo}`);
      lines.push(`Carga horária: ${sa.cargaHoraria}h`);
      lines.push("Planejamento da Situação de Aprendizagem:");
      lines.push(sa.planejamento);
      lines.push("Descrição da Situação de Aprendizagem:");
      lines.push(sa.descricao);
      lines.push("Recursos didáticos: " + sa.recursosDidaticos.join("; "));
      lines.push("");
    }
    lines.push("PLANEJAMENTO DAS AULAS");
    for (const a of ptd.lessonPlans) {
      lines.push(`Aula ${a.sequencia} (${a.cargaHoraria}h) - ${a.tituloAtividade || ""}`);
      lines.push(a.planejamento);
      lines.push("");
    }
    for (const av of ptd.assessments) {
      lines.push(av.type === "final" ? "AVALIAÇÃO FINAL" : av.type === "recuperacao" ? "AVALIAÇÃO DE RECUPERAÇÃO" : "AVALIAÇÃO");
      lines.push(`Procedimento: ${av.procedimento}`);
      lines.push(`Descrição: ${av.descricao}`);
      lines.push("");
    }
    return lines.join("\n");
  }

  const totalHorasAulas = ptd ? ptd.lessonPlans.reduce((s, a) => s + a.cargaHoraria, 0) : 0;

  return (
    <main className="min-h-screen pb-10">
      <header className="sticky top-0 z-20 border-b border-slate-200/80 bg-white/90 backdrop-blur">
        <div className="max-w-[1500px] mx-auto px-4 sm:px-6 py-3.5 flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
          <div className="flex items-start gap-3">
            <div className="h-10 w-10 rounded-xl bg-senac-blue text-white flex items-center justify-center font-bold text-sm shadow-sm shadow-blue-900/10">
              PTD
            </div>
            <div>
              <p className="text-[11px] font-semibold tracking-[0.12em] text-senac-orange uppercase">SENAC • Ferramenta interna</p>
              <h1 className="text-xl sm:text-2xl font-bold text-slate-900 leading-tight">Gerador de PTD</h1>
              <p className="text-sm text-slate-600">Cole o texto da UC, gere com IA e copie no padrão do SIG.</p>
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-2 text-xs">
            <span className="badge bg-blue-50 text-blue-700 border border-blue-100">BYOK (OpenAI / Anthropic / Gemini)</span>
            <span className="badge bg-amber-50 text-amber-700 border border-amber-100">Rascunho editável</span>
            <span className="badge bg-emerald-50 text-emerald-700 border border-emerald-100">Copiar por campo</span>
          </div>
        </div>
      </header>

      <div className="max-w-[1500px] mx-auto px-4 sm:px-6 py-5 sm:py-6 space-y-5">
        <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
          <StepCard step="1" title="Cole o texto bruto da UC" desc="Indicadores, conhecimentos, habilidades, atitudes e orientações." />
          <StepCard step="2" title="Gere com IA (BYOK)" desc="A chave é usada só nesta geração. Em alta demanda no Gemini, o sistema tenta outro modelo." />
          <StepCard step="3" title="Revise e copie para o SIG" desc="Edite os campos e use os botões de copiar por seção/campo." />
        </div>

        <div className="grid grid-cols-1 xl:grid-cols-[minmax(0,1.02fr)_minmax(0,0.98fr)] gap-5 items-start">
          {/* INPUT COLUMN */}
          <div className="space-y-4 xl:sticky xl:top-[84px]">
            <Section title="1. Texto da UC" subtitle="Cole o conteúdo bruto. Quanto mais completo, melhor o PTD gerado." copyText={rawText}>
              <textarea
                className="input min-h-[260px] sm:min-h-[320px] font-mono text-xs leading-relaxed"
                placeholder="Cole aqui o texto da UC (indicadores, conhecimentos, habilidades, atitudes/valores, orientações)..."
                value={rawText}
                onChange={(e) => setRawText(e.target.value)}
              />
              <div className="flex flex-wrap gap-2 mt-3 items-center">
                <button type="button" className="btn-secondary" onClick={() => setRawText(EXAMPLE)}>
                  Usar exemplo
                </button>
                <button type="button" className="btn-ghost" onClick={() => setRawText("")}>
                  Limpar
                </button>
                <span className="ml-auto text-xs text-slate-500">{rawText.trim().length} caracteres</span>
              </div>

              {parsedPreview && rawText.trim() && (
                <div className="mt-4 rounded-xl border border-slate-200 bg-slate-50/70 p-4">
                  <div className="flex items-center justify-between gap-2 mb-3">
                    <p className="text-sm font-semibold text-slate-800">Prévia da extração local</p>
                    <span className="badge bg-white border border-slate-200 text-slate-600">heurística</span>
                  </div>
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 mb-3">
                    <Stat label="Carga" value={`${parsedPreview.cargaHorariaTotal || "?"}h`} />
                    <Stat label="Indicadores" value={String(parsedPreview.indicadores.length)} />
                    <Stat label="Conhecimentos" value={String(parsedPreview.conhecimentos.length)} />
                    <Stat label="Hab./Atitudes" value={`${parsedPreview.habilidades.length}/${parsedPreview.atitudesValores.length}`} />
                  </div>
                  <p className="text-xs text-slate-700">
                    <span className="font-semibold">UC:</span> {parsedPreview.numero ? `${parsedPreview.numero} - ` : ""}
                    {parsedPreview.nome}
                  </p>
                </div>
              )}
            </Section>

            <Section title="2. Configurações da geração" subtitle="Defina provedor, bloco de horas e dados da turma." defaultOpen={true}>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="label">Provedor de IA (BYOK)</label>
                  <select className="input" value={provider} onChange={(e) => setProvider(e.target.value as Provider)}>
                    <option value="gemini">Gemini</option>
                    <option value="openai">OpenAI</option>
                    <option value="anthropic">Anthropic</option>
                  </select>
                </div>
                <div>
                  <label className="label">Modelo (opcional)</label>
                  <input
                    className="input"
                    placeholder={provider === "gemini" ? "gemini-3.5-flash-lite" : provider === "openai" ? "gpt-4o-mini" : "claude-3-5-sonnet-latest"}
                    value={model}
                    onChange={(e) => setModel(e.target.value)}
                  />
                  <p className="text-[11px] text-slate-500 mt-1">
                    Gemini: use um modelo da sua conta (ex.: gemini-3.5-flash-lite, gemini-3.5-flash, gemini-flash-latest).
                  </p>
                </div>
                <div className="sm:col-span-2">
                  <label className="label">Chave da API (não é salva)</label>
                  <input
                    className="input"
                    type="password"
                    placeholder="Cole sua chave aqui"
                    value={apiKey}
                    onChange={(e) => setApiKey(e.target.value)}
                    autoComplete="off"
                  />
                  <p className="text-[11px] text-slate-500 mt-1">
                    A chave é usada apenas nesta geração no backend. Em erro de alta demanda no Gemini, o sistema tenta outro modelo automaticamente.
                  </p>
                </div>

                <div>
                  <label className="label">Bloco por aula</label>
                  <select className="input" value={blockHours} onChange={(e) => setBlockHours(Number(e.target.value) as 2 | 3 | 4)}>
                    <option value={4}>4 horas (padrão)</option>
                    <option value={3}>3 horas</option>
                    <option value={2}>2 horas</option>
                  </select>
                </div>
                <div>
                  <label className="label">Modalidade</label>
                  <input className="input" value={modalidade} onChange={(e) => setModalidade(e.target.value)} />
                </div>
                <div>
                  <label className="label">Docente</label>
                  <input className="input" value={docente} onChange={(e) => setDocente(e.target.value)} placeholder="Nome do docente" />
                </div>
                <div>
                  <label className="label">Turma</label>
                  <input className="input" value={turma} onChange={(e) => setTurma(e.target.value)} placeholder="Código/nome da turma" />
                </div>
                <div>
                  <label className="label">Data início (opcional)</label>
                  <input className="input" type="date" value={dataInicio} onChange={(e) => setDataInicio(e.target.value)} />
                </div>
                <div>
                  <label className="label">Data fim (opcional)</label>
                  <input className="input" type="date" value={dataFim} onChange={(e) => setDataFim(e.target.value)} />
                </div>
                <div className="sm:col-span-2">
                  <label className="label">Ambiente pedagógico padrão</label>
                  <input className="input" value={ambiente} onChange={(e) => setAmbiente(e.target.value)} />
                </div>
              </div>

              <div className="flex flex-col sm:flex-row gap-2 mt-5">
                <button type="button" className="btn-primary w-full sm:w-auto" onClick={handleGenerate} disabled={loading}>
                  {loading ? "Gerando PTD com IA..." : "Gerar PTD com IA"}
                </button>
                <button type="button" className="btn-secondary w-full sm:w-auto" onClick={handleLocalExtract} disabled={loading}>
                  Extrair estrutura (sem IA)
                </button>
              </div>

              {loading && (
                <div className="mt-4 p-3.5 rounded-xl bg-slate-50 border border-slate-200 text-sm text-slate-700">
                  Gerando o PTD... isso pode levar alguns segundos dependendo do modelo.
                </div>
              )}
              {error && <div className="mt-4 p-3.5 rounded-xl bg-red-50 border border-red-200 text-sm text-red-700">{error}</div>}
              {info && <div className="mt-4 p-3.5 rounded-xl bg-blue-50 border border-blue-200 text-sm text-blue-800">{info}</div>}
            </Section>
          </div>

          {/* OUTPUT COLUMN */}
          <div className="space-y-4 min-w-0">
            <div className="card p-4 md:p-5">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div>
                  <p className="text-[11px] font-semibold tracking-[0.12em] text-slate-500 uppercase">Passo 3</p>
                  <h2 className="text-lg font-semibold text-slate-900 mt-1">PTD gerado (edite e copie)</h2>
                  <p className="text-sm text-slate-600 mt-1">Revise o rascunho antes de colar no SIG ou exportar.</p>
                </div>
                <div className="flex items-center gap-2">
                  {ptd && <CopyButton text={copyAll()} label="Copiar PTD completo" />}
                </div>
              </div>

              {ptd && (
                <div className="grid grid-cols-2 lg:grid-cols-4 gap-2 mt-4">
                  <Stat label="UC" value={ptd.uc.numero || "UC"} />
                  <Stat label="Carga total" value={`${ptd.uc.cargaHorariaTotal}h`} />
                  <Stat label="Aulas" value={`${ptd.lessonPlans.length} (${ptd.blockHours}h)`} />
                  <Stat
                    label="Soma aulas"
                    value={`${totalHorasAulas}h`}
                    tone={totalHorasAulas === ptd.uc.cargaHorariaTotal ? "green" : "amber"}
                  />
                </div>
              )}
            </div>

            {!ptd && (
              <div className="card p-6 sm:p-8">
                <div className="max-w-lg">
                  <div className="h-12 w-12 rounded-2xl bg-blue-50 text-senac-blue flex items-center justify-center text-xl mb-4">✦</div>
                  <p className="font-semibold text-slate-900 text-lg">Nenhum PTD gerado ainda</p>
                  <p className="text-sm text-slate-600 mt-2">
                    Cole o texto da UC, informe sua chave BYOK e clique em <strong>Gerar PTD com IA</strong>. O resultado aparecerá aqui já
                    organizado por seções do SIG.
                  </p>
                  <ul className="mt-4 space-y-2 text-sm text-slate-600">
                    <li className="flex gap-2"><span className="text-senac-orange font-bold">•</span><span>Gera objetivo, PI, situação de aprendizagem, cronograma e avaliações.</span></li>
                    <li className="flex gap-2"><span className="text-senac-orange font-bold">•</span><span>Permite editar tudo antes de copiar.</span></li>
                    <li className="flex gap-2"><span className="text-senac-orange font-bold">•</span><span>Fallback automático de modelo Gemini em caso de alta demanda.</span></li>
                  </ul>
                </div>
              </div>
            )}

            {ptd && (
              <>
                {validation && (
                  <div className={`card p-4 border ${validation.valid ? "border-emerald-200 bg-emerald-50/70" : "border-amber-200 bg-amber-50/70"}`}>
                    <div className="flex flex-wrap items-start justify-between gap-3">
                      <div>
                        <p className="font-semibold text-sm text-slate-900">
                          {validation.valid ? "Validação: OK (sem erros bloqueantes)" : "Validação: pendências encontradas"}
                        </p>
                        <p className="text-xs text-slate-700 mt-1">
                          Horas UC: {validation.totals.cargaHorariaUC}h • Soma aulas: {validation.totals.cargaHorariaAulas}h • Aulas: {validation.totals.quantidadeAulas}
                        </p>
                      </div>
                      <div className="flex gap-2 text-xs flex-wrap">
                        <span className={`badge border ${validation.totals.temAvaliacaoFinal ? "bg-white border-emerald-200 text-emerald-700" : "bg-red-50 border-red-200 text-red-700"}`}>
                          Final: {validation.totals.temAvaliacaoFinal ? "ok" : "falta"}
                        </span>
                        <span className={`badge border ${validation.totals.temAvaliacaoRecuperacao ? "bg-white border-emerald-200 text-emerald-700" : "bg-red-50 border-red-200 text-red-700"}`}>
                          Recuperação: {validation.totals.temAvaliacaoRecuperacao ? "ok" : "falta"}
                        </span>
                      </div>
                    </div>
                    {validation.issues.length > 0 && (
                      <div className="mt-3 space-y-1.5">
                        {validation.issues.map((iss, i) => (
                          <p key={i} className={`text-xs ${iss.level === "error" ? "text-red-700" : "text-amber-800"}`}>
                            <span className="font-semibold">[{iss.level}]</span> {iss.message}
                          </p>
                        ))}
                      </div>
                    )}
                  </div>
                )}

                <Section
                  title="A. Identificação / UC"
                  subtitle="Dados principais da UC e do docente."
                  copyText={`UC: ${ptd.uc.numero || ""} ${ptd.uc.nome}\nObjetivo: ${ptd.uc.objetivo}\nCarga horária: ${ptd.uc.cargaHorariaTotal}h\nDocente: ${ptd.identification.docente}\nTurma: ${ptd.identification.turmaNome || ""}`}
                >
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <Field
                      label="UC (nº/nome)"
                      value={`${ptd.uc.numero ? ptd.uc.numero + " - " : ""}${ptd.uc.nome}`}
                      onChange={(v) => updatePTD((d) => { d.uc.nome = v; })}
                    />
                    <Field
                      label="Carga horária total (h)"
                      value={String(ptd.uc.cargaHorariaTotal)}
                      onChange={(v) => updatePTD((d) => { d.uc.cargaHorariaTotal = Number(v) || 0; })}
                    />
                    <Field
                      label="Docente"
                      value={ptd.identification.docente}
                      onChange={(v) => updatePTD((d) => { d.identification.docente = v; })}
                    />
                    <Field
                      label="Turma"
                      value={ptd.identification.turmaNome || ""}
                      onChange={(v) => updatePTD((d) => { d.identification.turmaNome = v; })}
                    />
                    <div className="sm:col-span-2">
                      <Field
                        label="Objetivo da UC"
                        value={ptd.uc.objetivo}
                        multiline
                        rows={4}
                        onChange={(v) => updatePTD((d) => { d.uc.objetivo = v; })}
                      />
                    </div>
                  </div>
                </Section>

                <Section
                  title="B. Indicadores / Conhecimentos / Habilidades / Atitudes"
                  subtitle="Base pedagógica da UC. Um item por linha."
                  copyText={`INDICADORES\n${listToText(ptd.uc.indicadores.map((i) => i.description))}\n\nCONHECIMENTOS\n${listToText(ptd.uc.baseKSA.conhecimentos)}\n\nHABILIDADES\n${listToText(ptd.uc.baseKSA.habilidades)}\n\nATITUDES/VALORES\n${listToText(ptd.uc.baseKSA.atitudesValores)}`}
                >
                  <div className="space-y-3">
                    <Field
                      label="Indicadores (um por linha)"
                      value={ptd.uc.indicadores.map((i) => i.description).join("\n")}
                      multiline
                      rows={4}
                      onChange={(v) =>
                        updatePTD((d) => {
                          d.uc.indicadores = v
                            .split("\n")
                            .filter(Boolean)
                            .map((t, i) => ({ id: `ind-${i + 1}`, code: `Indicador ${i + 1}`, description: t.replace(/^\d+[\.)\-]\s*/, "").trim() }));
                        })
                      }
                    />
                    <Field
                      label="Conhecimentos (um por linha)"
                      value={ptd.uc.baseKSA.conhecimentos.join("\n")}
                      multiline
                      rows={4}
                      onChange={(v) =>
                        updatePTD((d) => {
                          d.uc.baseKSA.conhecimentos = v.split("\n").filter(Boolean).map((t) => t.replace(/^\d+[\.)\-]\s*/, "").trim());
                        })
                      }
                    />
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <Field
                        label="Habilidades (um por linha)"
                        value={ptd.uc.baseKSA.habilidades.join("\n")}
                        multiline
                        rows={4}
                        onChange={(v) =>
                          updatePTD((d) => {
                            d.uc.baseKSA.habilidades = v.split("\n").filter(Boolean).map((t) => t.replace(/^\d+[\.)\-]\s*/, "").trim());
                          })
                        }
                      />
                      <Field
                        label="Atitudes/Valores (um por linha)"
                        value={ptd.uc.baseKSA.atitudesValores.join("\n")}
                        multiline
                        rows={4}
                        onChange={(v) =>
                          updatePTD((d) => {
                            d.uc.baseKSA.atitudesValores = v.split("\n").filter(Boolean).map((t) => t.replace(/^\d+[\.)\-]\s*/, "").trim());
                          })
                        }
                      />
                    </div>
                  </div>
                </Section>

                <Section title="C. Contribuição para o Projeto Integrador" subtitle="Campo próprio do SIG." copyText={ptd.contribuicaoProjetoIntegrador.descricao}>
                  <Field
                    label="Descrição"
                    value={ptd.contribuicaoProjetoIntegrador.descricao}
                    multiline
                    rows={5}
                    onChange={(v) => updatePTD((d) => { d.contribuicaoProjetoIntegrador.descricao = v; })}
                  />
                </Section>

                {ptd.situations.map((sa, idx) => (
                  <Section
                    key={sa.id}
                    title={`D. Situação de Aprendizagem ${ptd.situations.length > 1 ? idx + 1 : ""}`}
                    subtitle="Planejamento, descrição e recursos da SA."
                    copyText={`Título: ${sa.titulo}\nCarga horária: ${sa.cargaHoraria}h\n\nPlanejamento:\n${sa.planejamento}\n\nDescrição:\n${sa.descricao}\n\nRecursos: ${sa.recursosDidaticos.join("; ")}`}
                  >
                    <div className="space-y-3">
                      <Field label="Título" value={sa.titulo} onChange={(v) => updatePTD((d) => { d.situations[idx].titulo = v; })} />
                      <Field
                        label="Planejamento da Situação de Aprendizagem"
                        value={sa.planejamento}
                        multiline
                        rows={5}
                        onChange={(v) => updatePTD((d) => { d.situations[idx].planejamento = v; })}
                      />
                      <Field
                        label="Descrição da Situação de Aprendizagem"
                        value={sa.descricao}
                        multiline
                        rows={4}
                        onChange={(v) => updatePTD((d) => { d.situations[idx].descricao = v; })}
                      />
                      <Field
                        label="Recursos didáticos (um por linha)"
                        value={sa.recursosDidaticos.join("\n")}
                        multiline
                        rows={3}
                        onChange={(v) => updatePTD((d) => { d.situations[idx].recursosDidaticos = v.split("\n").filter(Boolean); })}
                      />
                    </div>
                  </Section>
                ))}

                <Section
                  title="E. Planejamento das aulas (cronograma)"
                  subtitle={`Bloco ${ptd.blockHours}h • ${ptd.lessonPlans.length} aulas • ${totalHorasAulas}h totais`}
                  copyText={ptd.lessonPlans.map((a) => `Aula ${a.sequencia} (${a.cargaHoraria}h) - ${a.tituloAtividade || ""}\n${a.planejamento}`).join("\n\n")}
                  defaultOpen={false}
                >
                  <div className="space-y-3">
                    {ptd.lessonPlans.map((a, idx) => (
                      <div key={a.id} className="border border-slate-200 rounded-xl p-3 sm:p-4 bg-slate-50/60">
                        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 mb-3">
                          <div className="flex items-center gap-2 flex-wrap">
                            <span className="badge bg-white border border-slate-200 text-slate-700">Aula {a.sequencia}</span>
                            <span className="badge bg-blue-50 border border-blue-100 text-blue-700">{a.cargaHoraria}h</span>
                            {a.tituloAtividade && <span className="text-xs text-slate-500 truncate max-w-[260px]">{a.tituloAtividade}</span>}
                          </div>
                          <CopyButton text={`Aula ${a.sequencia} (${a.cargaHoraria}h)\n${a.tituloAtividade || ""}\n${a.planejamento}`} />
                        </div>
                        <div className="grid grid-cols-1 gap-2">
                          <input
                            className="input"
                            value={a.tituloAtividade || ""}
                            placeholder="Título da aula"
                            onChange={(e) => updatePTD((d) => { d.lessonPlans[idx].tituloAtividade = e.target.value; })}
                          />
                          <textarea
                            className="input min-h-[110px] resize-y"
                            value={a.planejamento}
                            placeholder="Conteúdo e atividades..."
                            onChange={(e) => updatePTD((d) => { d.lessonPlans[idx].planejamento = e.target.value; })}
                          />
                        </div>
                      </div>
                    ))}
                  </div>
                </Section>

                <Section
                  title="F. Avaliações (final e recuperação)"
                  subtitle="Seções separadas, conforme exigência do SIG."
                  copyText={ptd.assessments
                    .map((av) => `${av.type === "final" ? "Avaliação final" : av.type === "recuperacao" ? "Avaliação de recuperação" : "Avaliação"}\nProcedimento: ${av.procedimento}\nDescrição: ${av.descricao}`)
                    .join("\n\n")}
                >
                  <div className="space-y-3">
                    {ptd.assessments.map((av, idx) => (
                      <div key={av.id} className="border border-slate-200 rounded-xl p-3 sm:p-4 bg-white">
                        <div className="flex items-center justify-between gap-2 mb-3">
                          <div className="flex items-center gap-2">
                            <span
                              className={`badge border ${
                                av.type === "final"
                                  ? "bg-emerald-50 border-emerald-200 text-emerald-700"
                                  : av.type === "recuperacao"
                                  ? "bg-amber-50 border-amber-200 text-amber-700"
                                  : "bg-slate-50 border-slate-200 text-slate-700"
                              }`}
                            >
                              {av.type === "final" ? "Avaliação final" : av.type === "recuperacao" ? "Recuperação" : "Avaliação"}
                            </span>
                          </div>
                          <CopyButton text={`Procedimento: ${av.procedimento}\nDescrição: ${av.descricao}`} />
                        </div>
                        <div className="grid grid-cols-1 gap-2">
                          <input
                            className="input"
                            value={av.procedimento}
                            placeholder="Procedimento (ex.: Atividade Prática)"
                            onChange={(e) => updatePTD((d) => { d.assessments[idx].procedimento = e.target.value; })}
                          />
                          <textarea
                            className="input min-h-[90px] resize-y"
                            value={av.descricao}
                            placeholder="Descrição da avaliação..."
                            onChange={(e) => updatePTD((d) => { d.assessments[idx].descricao = e.target.value; })}
                          />
                        </div>
                      </div>
                    ))}
                  </div>
                </Section>

                <Section
                  title="G. JSON (modelo canônico)"
                  subtitle="Útil para depuração e para a futura exportação DOCX/PDF."
                  copyText={JSON.stringify(ptd, null, 2)}
                  defaultOpen={false}
                >
                  <textarea className="input min-h-[220px] font-mono text-xs" value={JSON.stringify(ptd, null, 2)} readOnly />
                </Section>
              </>
            )}
          </div>
        </div>
      </div>

      <footer className="max-w-[1500px] mx-auto px-4 sm:px-6 pt-2">
        <div className="text-xs text-slate-500 flex flex-col sm:flex-row gap-2 sm:items-center sm:justify-between border-t border-slate-200/80 pt-4">
          <p>Gerador de PTD (MVP) — rascunho gerado por IA. Sempre revise antes de publicar no SIG.</p>
          <p>Próxima etapa: exportação DOCX/PDF e mapeamento fino dos rótulos do SIG.</p>
        </div>
      </footer>
    </main>
  );
}

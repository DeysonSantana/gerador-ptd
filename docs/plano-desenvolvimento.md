# Plano de Desenvolvimento — Gerador de PTD (SENAC)

> Documento de planejamento técnico. Baseado no PTD real do SIG (ex.: UC "Desenvolver Algoritmos", 48h, 12 aulas) e nas confirmações do solicitante.

## 1. Contexto e objetivo

Instrutores do SENAC perdem tempo montando PTDs no formato exigido pelo SIG. O objetivo é uma aplicação web responsiva onde o instrutor informa **UC + indicadores + objetivo** e o sistema gera um PTD completo (rascunho), editável e exportável.

**Premissas:**
- A IA gera rascunho; o instrutor revisa antes de exportar (humano no loop).
- Fonte de verdade do formato = modelo PTD do SIG (a ser confirmado com dados brutos/prints).
- BYOK: cada instrutor usa a própria chave (OpenAI, Anthropic ou Gemini).
- MVP online (chamadas de IA no servidor). Sem modo offline.

## 2. Requisitos confirmados

| # | Requisito | Status |
|---|---|---|
| R1 | Exportar em **PDF, DOCX e copiar/colar por campo** | confirmado |
| R2 | Chave de IA por instrutor (**BYOK**), provedores **OpenAI/Anthropic/Gemini** | confirmado |
| R3 | **Contribuição para o Projeto Integrador** é campo próprio | confirmado |
| R4 | **Avaliação de recuperação** é seção/avaliação separada | confirmado |
| R5 | **Conhecimentos/Habilidades/Atitudes** se repetem na Situação de Aprendizagem e por aula | confirmado |
| R6 | **Objetivo da UC** é campo separado | confirmado |
| R7 | Bloco de aula padrão **4h**, ajustável para **3h ou 2h** | confirmado |
| R8 | Gerar cronograma/roteiro e conteúdos organizados por carga horária | confirmado |
| R9 | Web e responsiva | confirmado |

## 3. Escopo

### MVP
- Cadastro de UC (nome, carga horária, objetivo, indicadores, K/S/A).
- Configuração BYOK (OpenAI/Anthropic/Gemini) + teste de conexão.
- Geração do PTD via IA (JSON estruturado) com validação.
- Editor por seções/campos (todos editáveis).
- Planejamento por blocos 2/3/4h com recálculo automático de horas/aulas.
- Seções: identificação, objetivo, contribuição PI, situação de aprendizagem, planejamento de aulas, avaliação final, avaliação de recuperação.
- Exportação: PDF, DOCX, copiar por campo/seção.
- Validação: soma das horas = carga total; avaliação final e recuperação presentes; cobertura de indicadores (aviso).

### Pós-MVP
- Biblioteca de UCs/modelos reutilizáveis.
- Histórico de versões do PTD.
- Importação de calendário (feriados/datas reais).
- Colaboração/comentários.
- Integração direta com SIG (se houver API).
- Geração em 2 etapas para UCs longas (>80h).

## 4. ADRs

### ADR-001 — Monólito full-stack
- **Contexto:** app web, BYOK, exportação fiel, validação de regras.
- **Decisão:** Next.js (App Router, TypeScript) + Route Handlers server-side + PostgreSQL/Prisma + Tailwind.
- **Consequências:** (+) 1 deploy, chave protegida no server, validação/exportação centralizadas; (–) requer hosting com backend.
- **Não usar:** SPA estática com chave no browser (risco de exposição, CORS, exportação limitada).

### ADR-002 — BYOK multi-provedor
- **Contexto:** cada instrutor usa sua chave; provedores OpenAI/Anthropic/Gemini.
- **Decisão:** interface `LLMProvider.generate()` com adapters por provedor. Chave enviada por HTTPS apenas na geração, usada em memória, nunca logada. Padrão: chave só na sessão; persistência opcional cifrada (AES-GCM, segredo em env).
- **Consequências:** (+) sem custo centralizado, troca de provedor transparente; (–) diferenças de structured output entre provedores → normalizar com schema Zod + retry.

### ADR-003 — Modelo canônico + 3 exportadores
- **Contexto:** precisa PDF, DOCX e copiar/colar no SIG.
- **Decisão:** JSON canônico (Zod) como fonte única → editor (copiar por campo) + DOCX (template) + PDF (render de impressão).
- **Consequências:** (+) consistência entre saídas; (–) DOCX fiel exige calibração com modelo real do SIG.

## 5. Modelo de dados (canônico)

```text
User(id, name, email, password_hash)
UserAiConfig(user_id, provider, model, encrypted_key?, session_only)

UC(id, owner_id, number, name, objective, total_hours, minutes_per_hour,
   characteristics, modality, execution_plan)
Indicator(id, uc_id, code, description)

PTD(id, uc_id, owner_id, status[draft|final], block_hours[2|3|4],
    start_date, end_date, weekdays, schedule, environment, created_at)
Situation(id, ptd_id, title, workload_hours, modality, planning,
          description, resources, indicators[], knowledge, skills, attitudes)
ProjectIntegrator(id, ptd_id, contribution)
LessonPlan(id, ptd_id, situation_id, seq, date, start_time, end_time, hours,
           environment, resources, knowledge, skills, attitudes, content_plan, indicators[])
Assessment(id, ptd_id, type[final|recovery|other], procedure, description,
           lesson_ref, modality, situation_id, indicators[])
GenerationLog(id, ptd_id, provider, model, prompt_version, tokens, status)
```

### Invariantes (código)
- `sum(LessonPlan.hours) == UC.total_hours` (bloqueia exportação).
- `count(LessonPlan) == ceil(total_hours / block_hours)` (residual explícito).
- Todo indicador coberto em >=1 aula ou avaliação (warning).
- Avaliação final e recuperação presentes.

## 6. Pipeline de geração com IA

1. **Input:** UC + objetivo + carga total + indicadores + K/S/A + bloco (2/3/4) + contexto.
2. **Prompt server-side:** papel (instrutor SENAC), dados, schema JSON obrigatório, restrições (horas exatas, cobrir indicadores, pt-BR).
3. **Chamada adapter:** OpenAI/Anthropic/Gemini com structured output quando disponível.
4. **Validação:** Zod parse + regras determinísticas. Falha → 1 retry com erros; falha 2x → rascunho parcial + pendências.
5. **Pós-processamento:** normalizar horas/blocos no código (autoridade final = sistema).
6. **UI:** preenche editor; instrutor revisa/edita; exporta.

**Parâmetros de segurança:** timeout, limite de tokens, sem log de chave/conteúdo sensível, `prompt_version` versionado.

## 7. Exportação

| Formato | Estratégia | Prioridade |
|---|---|---|
| Copiar/colar por campo | Botão por campo/seção + copiar tudo (texto limpo) | Alta (uso direto no SIG) |
| DOCX | Template `.docx` com placeholders do schema canônico | Alta (documento fiel) |
| PDF | Render HTML imprimível (A4) / geração server-side | Alta (entrega/arquivo) |

## 8. Fases

| Fase | Duração ref. | Entregas | Critério de aceite |
|---:|---:|---|---|
| 0. Descoberta | 1–2 dias | Campos SIG confirmados, schema Zod, template DOCX base | 100% campos mapeados |
| 1. Fundação | 2–3 dias | Next.js+TS+Tailwind, Prisma, Auth, config BYOK, layout responsivo | App roda; chave por sessão; mobile ok |
| 2. Editor PTD | 3–4 dias | CRUD UC/indicadores, editor A–E, blocos 2/3/4h, copiar campo | PTD manual completo; horas batem |
| 3. Geração IA | 3–5 dias | 3 adapters, prompt versionado, validação+retry | UC real gera PTD válido |
| 4. Exportação | 2–4 dias | DOCX, PDF, copiar seção/tudo | Saídas conferem com PTD |
| 5. Qualidade | 2 dias | Testes (horas/schema/mock), hardening, logs seguros | Sem vazamento de chave |
| 6. Piloto | 1–2 dias | Deploy, 2–3 UCs reais, ajuste de prompt | PTD real em < 10 min |

**Estimativa MVP:** 2,5–4 semanas (1 dev part-time).

## 9. Riscos

| Risco | Impacto | Mitigação |
|---|---|---|
| Campos do SIG divergirem do mapeado | Alto | Fase 0 com dados brutos; editor flexível |
| IA erra horas/indicadores | Alto | Validação determinística + bloqueio de export |
| Vazamento de chave BYOK | Alto | Sessão por padrão, HTTPS, sem log, cifrar se persistir |
| Diferença entre provedores (JSON) | Médio | Adapter + Zod + retry |
| UC longa estoura contexto | Médio | 2 etapas / chunk (v1.1) |
| Fidelidade do DOCX | Médio | Template baseado no modelo real |

## 10. Checklist de confirmação (Fase 0)

- [ ] Nomes exatos dos rótulos dos campos no SIG (dos prints).
- [ ] "Contribuição para o Projeto Integrador" — posição/nome no SIG. (confirmado: existe)
- [ ] "Avaliação de recuperação" — seção separada. (confirmado: existe)
- [ ] K/S/A repetem por aula e na SA. (confirmado)
- [ ] "Objetivo da UC" separado. (confirmado)
- [ ] Campo "Periodicidade dos indicadores" existe/é obrigatório?
- [ ] "Atividades" é campo separado ou dentro do planejamento?
- [ ] Data/horário/ambiente por aula: obrigatório ou opcional no rascunho?
- [ ] Quantas Situações de Aprendizagem por UC (1 ou N)?
- [ ] Modelo DOCX/PDF em branco do SIG disponível para template.

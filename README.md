# Gerador de PTD — Plano de Trabalho Docente (SENAC)

Aplicação web para gerar **Planos de Trabalho Docente (PTD)** no padrão utilizado no SIG do SENAC, reduzindo o trabalho manual de montagem e formatação.

O instrutor informa os dados da UC e os indicadores; a aplicação usa IA (com chave do próprio instrutor) para montar um rascunho completo do PTD, que pode ser revisado, editado e exportado.

> **Status:** em desenvolvimento (MVP). Este repositório foi iniciado para receber as informações brutas do modelo SIG e evoluir para a aplicação completa.

---

## Objetivo

- Diminuir o tempo gasto para montar PTDs no formato exigido pelo SIG.
- Padronizar a qualidade do planejamento (cronograma, aulas, avaliações, indicadores).
- Manter o instrutor no controle: a IA gera um **rascunho**, o instrutor revisa antes de usar.

## Fluxo principal (MVP)

1. O instrutor **cola o texto bruto da UC** (indicadores, conhecimentos, habilidades, atitudes/valores, orientações pedagógicas).
2. Seleciona provedor/modelo e informa sua **chave de API (BYOK)**.
3. A IA extrai os dados e gera o **PTD completo em JSON estruturado** (padrão do sistema).
4. O instrutor **revisa/edita** os campos no editor.
5. Copia por campo/seção (para colar no SIG) ou exporta em PDF/DOCX (fases seguintes).

Também há um modo **"Extrair estrutura (sem IA)"** que faz uma extração local heurística para pré-preencher a UC/indicadores (útil para validar o texto colado).

## O que o sistema gera

Com base no texto da **UC** (e configurações como bloco/horário/docente), a aplicação monta:

- Identificação/cabeçalho do PTD (UC, turma, docente, carga horária, período, modalidade etc.).
- **Objetivo da UC** (campo separado).
- **Contribuição para o Projeto Integrador** (campo próprio).
- **Situação de Aprendizagem** (planejamento, descrição, recursos, indicadores, conhecimentos/habilidades/atitudes).
- **Planejamento individual das aulas** organizado por carga horária:
  - bloco padrão de **4h**, ajustável para **3h ou 2h**;
  - conteúdo, atividades/estratégias, recursos, ambiente, conhecimentos/habilidades/atitudes por aula;
  - cronograma/roteiro das aulas.
- **Avaliação final** (seção própria).
- **Avaliação de recuperação** (seção própria).

## Funcionalidades planejadas (MVP)

- [ ] Cadastro da UC (nome, código, carga horária total, objetivo).
- [ ] Cadastro de indicadores (e conhecimentos/habilidades/atitudes relacionados).
- [ ] Configuração de IA por instrutor (**BYOK**): OpenAI, Anthropic ou Gemini.
- [ ] Geração do PTD via IA em formato estruturado (rascunho editável).
- [ ] Editor do PTD por seções/campos (revisão humana).
- [ ] Ajuste do tamanho do bloco de aula (2h / 3h / 4h) com recálculo automático.
- [ ] Validação automática: soma das horas das aulas = carga horária da UC; cobertura de indicadores.
- [ ] **Exportação em PDF**.
- [ ] **Exportação em DOCX**.
- [ ] **Copiar/colar por campo** (botão de copiar por seção/campo e “copiar tudo”).
- [ ] Interface web responsiva (desktop e mobile).

## Fora do escopo do MVP (futuro)

- Integração direta com o SIG (preenchimento automático via API) — depende de disponibilidade de API do SIG.
- Multi-tenancy/gestão institucional completa.
- Importação de calendário com feriados.
- Colaboração simultânea entre instrutores.
- Biblioteca compartilhada de PTDs/modelos.

---

## Arquitetura (visão)

```text
[Browser (React/Next.js)]
        |
        | HTTPS (dados do PTD + solicitação de geração)
        v
[API server-side (Next.js Route Handlers)]
        |                    |                    |
        | validação          | exportação         | persistência
        | (Zod)              | (DOCX/PDF)         | (PostgreSQL/Prisma)
        v                    v                    v
[Adapter de IA]      [Modelo canônico PTD]   [Banco de dados]
  - OpenAI                   (JSON)
  - Anthropic
  - Gemini
```

### Princípios

- **Modelo canônico único:** o PTD é representado em um schema JSON validado; PDF, DOCX e copiar/colar são renderizações desse mesmo modelo.
- **BYOK (Bring Your Own Key):** cada instrutor usa sua própria chave de API. A chave não é exposta no front-end para terceiros; chamadas à IA ocorrem no servidor.
- **Validação determinística:** regras como carga horária total e cobertura de indicadores são validadas em código (não dependem da IA).
- **Humano no loop:** a IA produz rascunho; exportação ocorre após revisão.

### Decisões de arquitetura (resumo)

| ADR | Decisão | Motivo |
|---|---|---|
| ADR-001 | Monólito full-stack (Next.js + API server-side) | Simplicidade, 1 deploy, protege chave BYOK, centraliza validação/exportação |
| ADR-002 | BYOK com adapters OpenAI/Anthropic/Gemini | Sem custo centralizado; troca de provedor transparente; mesma interface |
| ADR-003 | JSON canônico → DOCX + PDF + copiar/campo | Uma fonte de verdade; 3 formas de uso (colar no SIG, baixar DOCX, baixar PDF) |

Trade-offs e detalhes: [`docs/plano-desenvolvimento.md`](docs/plano-desenvolvimento.md).

---

## Mapeamento de campos do PTD (SIG)

Campos confirmados (baseados no PTD real do SIG e nas confirmações do instrutor):

### A. Identificação
- Unidade/Extensão, Turma, Estado
- UC (nº/nome), **Objetivo da UC** (separado)
- Período de execução, dias/horário
- Carga horária total, minuto hora-aula, quantidade de aulas
- Docente(s), modalidade/plano de execução, CH presencial, característica

### B. Situação de Aprendizagem
- Título, carga horária, forma de execução
- Planejamento da Situação de Aprendizagem
- Descrição da Situação de Aprendizagem
- Recursos didáticos
- Indicadores
- Conhecimentos / Habilidades / Atitudes e Valores

### C. Contribuição para o Projeto Integrador
- Descrição da contribuição da UC para o PI (**campo próprio**).

### D. Planejamento individual das aulas (cronograma)
Por aula (bloco 2h/3h/4h, padrão 4h):
- Nº, data, horário, carga, ambiente pedagógico
- Docente, forma de execução, SA vinculada
- Recursos didáticos
- Conhecimentos / Habilidades / Atitudes e Valores (**repetem por aula**)
- Planejamento da aula (conteúdo + atividades)

### E. Avaliações
- **Avaliação final** (separada): procedimento, descrição, indicadores, aula/SA vinculada, forma de execução.
- **Avaliação de recuperação** (separada): mesmos campos.

> Os nomes exatos dos rótulos conforme o SIG serão confirmados quando as informações brutas (prints/campos) forem fornecidas. Checklist: [`docs/campos-sig.md`](docs/campos-sig.md).

---

## Stack planejada

| Camada | Tecnologia (proposta) | Observação |
|---|---|---|
| Front-end | Next.js (React) + TypeScript + Tailwind CSS | Responsivo, componente por seção do PTD |
| Back-end | Next.js Route Handlers (Node.js) | API de geração, exportação e persistência |
| Validação | Zod | Schema canônico do PTD + validação de saída da IA |
| Banco | PostgreSQL + Prisma (SQLite em dev) | Persistência de PTDs, UCs e configurações |
| IA (BYOK) | OpenAI / Anthropic / Gemini (adapters) | Chave do instrutor, chamada server-side |
| Exportação | Template DOCX + render PDF + clipboard por campo | 3 formatos de saída |
| Auth | Auth.js (ou equivalente) | Login simples por instrutor |

> A stack pode ser ajustada na Fase 0 conforme restrições de ambiente/hospedagem.

---

## Estrutura do repositório

```text
.
├── README.md
├── docs/
│   ├── plano-desenvolvimento.md   # Plano, ADRs, riscos, fases
│   └── campos-sig.md              # Checklist de campos do SIG (preencher com dados brutos)
├── src/
│   ├── lib/
│   │   └── ptd/
│   │       └── schema.ts          # Schema canônico do PTD (Zod) — rascunho
│   └── types/
│       └── ptd.ts                 # Tipos TypeScript do PTD — rascunho
└── .env.example                   # Variáveis de ambiente (sem segredos)
```

A estrutura será expandida conforme o desenvolvimento (app, componentes, rotas de API, adapters de IA, exportadores).

---

## Segurança e privacidade (BYOK)

- A chave de API do instrutor **não deve ser exposta no cliente** nem registrada em logs.
- Padrão recomendado: chave usada **apenas na sessão**; persistência opcional somente se cifrada.
- Comunicação sempre via HTTPS.
- Limites de timeout/tamanho de requisição para controlar custo e abuso.
- Dados do PTD são do instrutor; definir política de retenção antes do deploy.

---

## Como fornecer as informações brutas (para continuar o desenvolvimento)

Para fechar o schema fiel ao SIG, envie:

1. **Nomes exatos dos campos/rótulos** como aparecem no SIG (texto dos prints).
2. **Modelo PTD em branco/preenchido** (DOCX/PDF) que represente o layout esperado.
3. Um exemplo real de **UC + indicadores + objetivo** para teste de geração.
4. Regras específicas do SIG (se houver): campos obrigatórios, tamanho máximo, formato de data/horário, nomenclatura.

Use o checklist em [`docs/campos-sig.md`](docs/campos-sig.md) para marcar o que já foi confirmado.

---

## Roadmap de desenvolvimento

- **Fase 0 — Descoberta:** fechar mapeamento de campos do SIG + schema canônico + template DOCX.
- **Fase 1 — Fundação:** projeto Next.js, auth, banco, configurações BYOK, layout responsivo.
- **Fase 2 — Editor PTD:** CRUD UC/indicadores, editor por seções, blocos 2/3/4h, copiar por campo.
- **Fase 3 — Geração IA:** adapters OpenAI/Anthropic/Gemini, prompt versionado, validação e retry.
- **Fase 4 — Exportação:** DOCX, PDF, copiar/colar.
- **Fase 5 — Qualidade:** testes (horas/cobertura/schema), hardening de segurança/logs.
- **Fase 6 — Piloto:** deploy e validação com PTDs reais.

Detalhes: [`docs/plano-desenvolvimento.md`](docs/plano-desenvolvimento.md).

---

## Como executar (quando o app for scaffoldado)

> A aplicação ainda será scaffoldada (Fase 1). Os comandos abaixo serão válidos após a inicialização do projeto Next.js.

```bash
# instalar dependências
npm install

# configurar ambiente
cp .env.example .env.local
# editar .env.local

# preparar banco (dev)
npx prisma migrate dev

# rodar em desenvolvimento
npm run dev
```

---

## Contribuição / operação

- Mudanças de campos do SIG devem atualizar **schema + editor + exportadores + docs** juntos.
- Prompts de IA devem ser versionados (`prompt_version`) para rastreabilidade.
- Não commitar chaves de API nem arquivos `.env` com segredos.

## Licença

A definir.

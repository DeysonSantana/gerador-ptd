# Checklist de Campos do PTD (SIG SENAC)

Use este documento para colar as **informações brutas** do SIG. O que estiver confirmado vira campo no schema canônico (`src/lib/ptd/schema.ts`) e no editor.

**Legenda:** `[x]` confirmado | `[ ]` pendente de confirmação | `(?)` dúvida

---

## A. Identificação / Cabeçalho

- [x] Departamento Regional / Unidade (extensão/centro)
- [x] Estado (ex.: rascunho/aprovado)
- [x] Turma (código e nome)
- [x] UC (número e nome)
- [x] Objetivo da UC (**campo separado**) — *confirmado pelo solicitante*
- [x] Execução da UC — data início
- [x] Execução da UC — data fim
- [x] Dias da semana / horário
- [x] Carga horária total (h)
- [x] Minuto de hora-aula
- [x] Quantidade de aulas
- [x] Docente(s)
- [x] Frequência
- [x] Plano de execução (Presencial/EAD/etc.)
- [x] CH presencial
- [x] Característica (ex.: Desenvolve Competência)
- [ ] Nome exato do rótulo no SIG: ______________________________
- [ ] Outros campos do cabeçalho (colar abaixo):

```text
(copie aqui os campos do cabeçalho exatamente como aparecem no SIG)
```

## B. Situação de Aprendizagem

- [x] Título/nome da Situação de Aprendizagem
- [x] Carga horária da SA
- [x] Forma de execução
- [x] Planejamento da Situação de Aprendizagem
- [x] Descrição da Situação de Aprendizagem
- [x] Recursos didáticos
- [x] Indicadores
- [ ] Periodicidade dos indicadores (existe no SIG?) — (? confirmar)
- [x] Conhecimentos
- [x] Habilidades
- [x] Atitudes e Valores
- [ ] Quantas SAs por UC? (1 / N): ______
- [ ] Nome exato dos rótulos no SIG:

```text
(copie aqui)
```

## C. Contribuição para o Projeto Integrador

- [x] Existe como campo próprio no SIG — *confirmado pelo solicitante*
- [x] Descrição/conteúdo da contribuição
- [ ] Nome exato do rótulo no SIG: ______________________________
- [ ] Posição no PTD (antes/depois de qual seção?): ______________________________

```text
(copie aqui o texto/rótulo do campo no SIG)
```

## D. Planejamento individual das aulas / Cronograma

Por aula:
- [x] Aula nº (sequência)
- [x] Data
- [x] Horário (início/fim)
- [x] Carga horária (h)
- [x] Ambiente pedagógico
- [x] Docente
- [x] Forma de execução
- [x] Situação de Aprendizagem vinculada
- [x] Recursos didáticos
- [x] Conhecimentos (repete por aula) — *confirmado*
- [x] Habilidades (repete por aula) — *confirmado*
- [x] Atitudes e Valores (repete por aula) — *confirmado*
- [x] Planejamento da aula (conteúdo + atividades)
- [ ] "Atividades" é campo separado? (sim/não): ______
- [ ] Campos obrigatórios por aula no SIG: ______________________________

Regras de bloco:
- [x] Bloco padrão: 4h
- [x] Ajustável para: 3h, 2h
- [ ] Permitir bloco customizado? (ex.: 1h): ______
- [ ] Se carga não dividir exato, como tratar? (última aula menor / distribuir): ______

```text
(copie aqui os campos do planejamento de aula como aparecem no SIG)
```

## E. Avaliações

### Avaliação final
- [x] Existe como avaliação/seção separada — *confirmado*
- [x] Procedimento de avaliação (tipo)
- [x] Descrição da avaliação
- [x] Indicadores avaliados
- [x] Aula vinculada
- [x] Forma de execução
- [x] Situação de Aprendizagem vinculada
- [ ] Nome exato do rótulo no SIG: ______________________________

### Avaliação de recuperação
- [x] Existe como avaliação/seção separada — *confirmado*
- [x] Procedimento de avaliação (tipo)
- [x] Descrição da avaliação
- [x] Indicadores avaliados
- [x] Aula vinculada
- [x] Forma de execução
- [x] Situação de Aprendizagem vinculada
- [ ] Nome exato do rótulo no SIG: ______________________________

### Outras
- [ ] Existe seção "Atividades" separada de "Avaliações"? (conforme PDF): ______
- [ ] Outros tipos de avaliação possíveis: ______________________________

```text
(copie aqui os campos de avaliação como aparecem no SIG)
```

## F. Campos globais / observações

- [ ] Rodapé/assinatura/campos administrativos: ______________________________
- [ ] Campos que devem ser "copiar/colar" prioritários no SIG: ______________________________
- [ ] Formato de data esperado (dd/mm/aaaa etc.): ______________________________
- [ ] Formato de horário esperado: ______________________________

## G. Materiais de referência recebidos

- [x] PTD real gerado pelo SIG (PDF) — recebido (texto extraído para mapeamento).
- [x] Prints do formulário SIG (imagens) — recebidos, **pendente transcrição textual dos rótulos**.
- [ ] Modelo PTD em branco (DOCX/PDF) para template de exportação.
- [ ] Exemplo real de UC + indicadores + objetivo para teste de geração.

## H. Exemplo real para teste (colar aqui)

```text
UC:
Carga horária total:
Objetivo da UC:
Indicadores:
1.
2.

Conhecimentos:
Habilidades:
Atitudes e Valores:

Contexto da turma (opcional):
Datas/período (opcional):
Ambiente pedagógico (opcional):
```

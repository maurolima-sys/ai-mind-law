# Diagnóstico de desempenho — pipeline de PDFs (2026-11-28)

Diagnóstico sem alteração de código. Fontes: leitura de `documentProcessing.ts`, `tenderAnalysis.ts`, `firebaseAi.ts`, `evidence.ts`, `PocketMindApp.tsx`; `executionReport` gravado nas análises de `docs/analysis/`; benchmark local de extração (pdf.js em Node) nos PDFs de `docs/tenders/`.

## Conclusão curta

O tempo está quase todo na inferência de IA, não no processamento local. A extração de texto leva de 0,6 a 3,3 s. A análise por IA leva de 99 a 894 s. Otimizar CPU local (Rust, `fast-anything`) não mudaria nada perceptível. Os ganhos estão em **quantas** chamadas fazemos, **em que ordem** e **quanto trabalho perdemos com timeouts**.

## 1. Mapa do pipeline

| Etapa | Onde roda | Código | Medido hoje? |
|---|---|---|---|
| Validação (assinatura, ZIP) | navegador | `documentProcessing.ts` | não |
| Extração PDF (pdf.js, página a página) | navegador (worker) | `extractPdfText` | não (só progresso) |
| OCR LlamaParse (opcional, com consentimento) | server function | `externalOcr.ts` / `ocr.functions.ts` | não |
| Chunking (16k cloud / 4k on-device) | navegador | `chunkTenderText` | não |
| Inicialização do modelo on-device | Chrome Prompt API | `initializeDeviceModelWithTimeout` (60 s) | não |
| Inferência por seção, **em série** | Gemini / on-device | `analyzeTender` → `generateWithModelFallback` | **sim**, `SectionTrace.durationMs` |
| Validação JSON (zod) e evidências | navegador | `parseTenderResponse`, `verifyEvidence` | não |
| Gravação IndexedDB | navegador | `saveDocumentRecord` | não |

## 2. Medições

### Extração local (benchmark, Node + pdf.js, com carga a frio)

| PDF | Páginas | Caracteres | Extração | Seções cloud (16k) | Seções on-device (4k) |
|---|---|---|---|---|---|
| MUTD-CMAR-RFP-24-04 | 56 | 164.550 | 3,3 s | 11 | 42 |
| utility-office-rfp | 17 | 48.836 | 2,8 s | 4 | 13 |
| SEDA-Vinyl-Siding | 4 | 4.835 | 1,6 s | 1 | 2 |
| request_for_proposal | 3 | 8.422 | 0,6 s | 1 | 3 |
| demo-scanned | 3 | 0 (precisa OCR) | <0,1 s | — | — |

### Inferência (dados reais em `docs/analysis/*.json`)

| Análise | Modo | Seções | Tempo total | Por seção | Tentativas |
|---|---|---|---|---|---|
| SEDA | local | 3 | 211 s | 55–81 s | 1 cada |
| rfp-analysis-2 | hybrid → cloud | 1 | 99 s | 99 s | 2 |
| request_for_proposal (Lebanon) | hybrid → cloud | 6 | **894 s (~15 min)** | 68–213 s | 2–3 cada |

A IA responde por mais de 95% do tempo total.

## 3. Gargalos, por impacto

### G1. Seções processadas estritamente em série (impacto alto)
`analyzeTender` percorre `chunks` com `for … await`, e cada seção espera a anterior. Em cloud não há motivo técnico para isso, porque as seções são independentes. Os `records` são indexados por `chunkIndex`, então a ordem pode ser preservada mesmo em paralelo.
- **Otimização:** concorrência limitada (2–3) só no caminho cloud, mantendo a ordem dos resultados.
- **Ganho estimado:** 2–3× em documentos com várias seções (por exemplo, 11 seções do MUTD).
- **Risco:** médio. Mais pressão de quota/429 e App Check throttling. A interação com o re-chunk do hybrid (que faz `splice` em `chunks`) exige cuidado. Começar só por `preference === "cloud"`.

### G2. A cadeia de fallback recomeça do modelo primário em toda seção (impacto alto, a confirmar)
`generateWithModelFallback` só "lembra" falhas de quota diária. Se o `gemini-3.8-flash` estiver dando timeout (60 s), **cada** seção paga de novo cerca de 60 s + 3 s de backoff antes de chegar ao modelo que funciona. A análise Lebanon é compatível com isso: 6 seções, 2–3 tentativas cada, 130–213 s por seção.
- **Ressalva:** o `executionReport` não registra *qual* modelo falhou nem por quê. O campo `model` dessa análise cita só 3.8 Flash, o que não fecha com 3 tentativas, e uma seção (213 s) passa do orçamento de 180 s. O arquivo pode vir de um build anterior. **É preciso instrumentar antes de mexer.**
- **Otimização:** um "health" por análise. Depois de N timeouts do primário, as seções seguintes começam no modelo que respondeu.
- **Risco:** baixo a médio. Não muda a cadeia nem os timeouts por tentativa.

### G3. Timeout de 60 s descarta trabalho quase pronto (impacto médio, a confirmar)
Um chunk de 16k caracteres com saída estruturada pesada (excerpts exatos para cada achado) pode legitimamente passar de 60 s. O `abort` joga fora a geração e recomeça em outro modelo. Faltam dados de p50/p95 por modelo para decidir.
- **Otimização:** medir a latência por modelo. Depois, avaliar chunks menores para cloud (por exemplo, 8–10k em paralelo, combinando com G1) em vez de aumentar o timeout. Verificar também se o modelo está "pensando" (thinking) por padrão e se um orçamento de raciocínio menor reduz a latência sem perder qualidade. Isso precisa de teste A/B com os PDFs de referência.
- **Risco:** médio, porque afeta a qualidade/precisão da extração.

### G4. Hybrid/local com chunks de 4k multiplica as chamadas (impacto alto em documentos grandes)
No on-device cada seção de 4k leva cerca de 55–80 s (SEDA). O MUTD (56 páginas) daria cerca de 42 seções, ou seja, **~40–55 min** em modo local, em série e sem possibilidade de paralelizar (o modelo é um só).
- **Otimização:** estimar o tempo antes de começar (número de seções × latência observada) e avisar ou sugerir cloud acima de um limite. No hybrid, para documentos grandes, considerar começar direto com chunks cloud.
- **Risco:** baixo (aviso) a médio (mudança de roteamento, que precisa respeitar a escolha de privacidade do usuário).

### G5. Sem medição fora da IA (impacto indireto)
Extração, OCR, init do modelo on-device, parse/zod e gravação não têm tempo registrado. As tentativas individuais (modelo, status HTTP, duração, motivo) também não são registradas.
- **Otimização:** estender o `ExecutionReport` com `extractMs`, `ocrMs`, `deviceInitMs`, `saveMs` e `attempts[]: {model, status?, ms, outcome}`, mais `promptChars`/`responseChars` (contagens, **nunca texto**, conforme as regras de privacidade).
- **Risco:** baixo. **Pré-requisito de G2 e G3.**

### G6. Reanálise refaz tudo (impacto médio)
Analisar de novo o mesmo documento repete todas as seções.
- **Otimização:** cache em IndexedDB por hash(texto do chunk + modelo + versão do prompt + locale).
- **Risco:** médio. Exige invalidar o cache quando o prompt ou o schema mudar.

### Baixo impacto / não priorizar
- **Extração pdf.js:** 0,6–3,3 s. O loop por página dispara `setProgressDetail` e `appendMonitor` a cada página (re-render por página). Dá para fazer throttle, mas o ganho é pequeno.
- **`verifyEvidence`:** normaliza a página inteira para cada excerpt, O(achados × tamanho da página). Isso leva milissegundos; não vale mexer.
- **Rust / `fast-anything`:** fora de escopo, porque o custo de CPU local é desprezível frente à IA.

## 4. Ordem recomendada

1. **G5: instrumentação** (baixo risco) e uma rodada com 3–4 PDFs de tamanhos diferentes em cloud e hybrid.
2. **G2: fallback "sticky"**, se os dados confirmarem timeouts repetidos do primário.
3. **G1: concorrência limitada em cloud.**
4. **G4: estimativa de tempo e aviso** para documentos grandes em local/hybrid.
5. **G3 e G6**, guiados pelos dados de latência por modelo.

Cada item segue o protocolo de `docs/ENGINEERING.md`: teste falhando primeiro, uma causa por commit, smoke do fluxo upload → processing → analysis no preview.

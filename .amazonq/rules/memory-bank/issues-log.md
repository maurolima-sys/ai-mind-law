# Issues Log — PocketMind AI

> Gerado a partir de `git log --oneline -47`. Problemas ordenados do mais recente ao mais antigo.

---

## Problemas Resolvidos

### 1. Timeout de geração muito curto para o modelo on-device

- **Commit**: `d2b0356`
- **Sintoma**: Análise falhava com `Firebase AI Logic request timed out after 20 seconds` ao usar o modelo on-device (Chrome Prompt API), que é significativamente mais lento que cloud.
- **Causa**: `GENERATION_TIMEOUT_MS = 20_000` e `TOTAL_GENERATION_BUDGET_MS = 60_000` subdimensionados para latência on-device.
- **Fix**: `GENERATION_TIMEOUT_MS → 60_000`, `TOTAL_GENERATION_BUDGET_MS → 180_000`.

---

### 2. Modo de processamento padrão era "demo"

- **Commit**: `1ff7ff3`
- **Sintoma**: QA panel mostrava `preference = null`; utilizador tinha de selecionar manualmente um modo antes de poder fazer perguntas.
- **Causa**: `processingChoice` inicializado com `"demo"` em `PocketMindApp.tsx`.
- **Fix**: Pré-selecionar `"hybrid"` se Firebase configurado, `"local"` caso contrário.

---

### 3. `responseConstraint` não suportado pelo Chrome Prompt API (on-device)

- **Commit**: `95e2844`
- **Sintoma**: Chamadas on-device falhavam silenciosamente ou retornavam erro de parse.
- **Causa**: `responseConstraint` passado em `onDeviceParams` — a Chrome Prompt API não suporta JSON schema constraint, `responseMimeType`, nem structured output.
- **Fix**: Removido `responseConstraint` e `onDeviceParams` de `createTenderModel`.

---

### 4. Respostas on-device em texto livre causavam "Invalid format"

- **Commit**: `2698478`
- **Sintoma**: `parseResponse` lançava erro `"Invalid format"` para respostas do modelo on-device que não seguiam o schema JSON estrito.
- **Causa**: Schema Zod com `min(1)` em arrays e `regex` em `researchSourceIds`; sem fallback para texto livre.
- **Fix**: Arrays com `.default([])`, removido `min(1)` e `regex`; `parseResponse` usa `extractJsonBlock()` e faz fallback para envolver texto simples como `answer`.

---

### 5. SSR hydration mismatch no `LocaleProvider`

- **Commit**: `ca14c05`
- **Sintoma**: Erro de hidratação React no cliente; locale do servidor (`"en"`) divergia do locale armazenado no `localStorage` (ex: `"pt"`).
- **Causa**: `useState` no `LocaleProvider` lia `localStorage` diretamente no inicializador — executado no servidor onde `localStorage` não existe.
- **Fix**: Inicializar sempre com `"en"` (SSR-safe); sincronizar com `localStorage` em `useEffect`.

---

### 6. Nome do modelo incorreto (`gemini-2.0-flash` → 404)

- **Commits**: `14129f2` (introduziu o erro), `1b3529c` (reverteu para `gemini-3.8-flash`)
- **Sintoma**: Todas as chamadas cloud retornavam 404.
- **Causa**: Commit `14129f2` alterou o nome do modelo para `gemini-2.0-flash`, que não existe no endpoint Firebase AI Logic.
- **Fix**: Revertido para `gemini-3.8-flash`.

---

### 7. Erros transitórios 429/500/502/503 sem retry

- **Commit**: `1b3529c`
- **Sintoma**: Análise falhava definitivamente em erros de rate-limit ou instabilidade temporária do servidor.
- **Causa**: Sem lógica de retry com backoff.
- **Fix**: Adicionado retry com backoff exponencial para códigos 429/500/502/503.

---

### 8. Ausência de fallback entre modelos

- **Commit**: `4f88d44`
- **Sintoma**: Se `gemini-3.8-flash` falhasse, análise terminava em erro sem tentar alternativas.
- **Causa**: Sem cadeia de fallback de modelos.
- **Fix**: Cadeia `gemini-3.8-flash` (×2) → `gemini-3.6-flash` → `gemini-3.5-flash-lite`. A documentação atual do Firebase informa que o Gemini Developer API encaminha `gemini-3.7-flash` para `gemini-3.8-flash`, por isso foi removido como alternativa redundante.

---

### 9. Timeout de 60s insuficiente para `generateContent` (primeira versão)

- **Commit**: `578042d`
- **Sintoma**: Análise de documentos longos falhava por timeout antes do fix definitivo.
- **Causa**: Timeout inicial de 60s adicionado mas ainda insuficiente para on-device (resolvido definitivamente em `d2b0356`).
- **Fix parcial**: Adicionado timeout de 60s; tolerância a `inferenceSource` ausente no SDK.

---

### 10. `ReferenceError` em `OverviewScreen` / `AnalysisScreen` — `modeLabel` fora de escopo

- **Commit**: `312f31e`
- **Sintoma**: Crash em runtime ao renderizar os ecrãs de overview e análise após introdução do i18n.
- **Causa**: `modeLabel` definido dentro de um componente mas referenciado fora do seu escopo.
- **Fix**: Movido `modeLabel` para escopo de módulo com parâmetro `t`.

---

### 11. Vercel deployment — framework incorreto em `vercel.json`

- **Commit**: `7938769`
- **Sintoma**: Deploy Vercel falhava ou servia assets incorretos.
- **Causa**: `vercel.json` sem `framework: "tanstack-start"` e com `outputDirectory` incorreto.
- **Fix**: Definido `framework: "tanstack-start"`, removido `outputDirectory`.

---

### 12. Strings hardcoded em inglês após introdução do i18n

- **Commit**: `374bef4`
- **Sintoma**: Partes da UI não traduziam ao mudar de idioma.
- **Causa**: Strings literais em inglês espalhadas pelos componentes em vez de chamadas `t()`.
- **Fix**: Substituídas todas as strings hardcoded por `t()` com chaves EN/PT/ES.

---

### 13. Ficheiros stray (`firebaseAi.ts`, `model-fallback.test.ts`) na raiz do repo

- **Commits**: `a197013`, `fad6010`
- **Sintoma**: Ficheiros duplicados na raiz causavam confusão e potenciais conflitos de build.
- **Causa**: Ficheiros criados acidentalmente fora de `src/`.
- **Fix**: Adicionados ao `.gitignore`, removidos do tracking.

---

### 14. Token de debug do App Check exposto num registo de issues

- **Contexto**: Identificado durante uma sessão de trabalho; sem commit único.
- **Sintoma**: Um valor de token foi registado em texto no issues log.
- **Fix**: O valor foi removido do HEAD e o proprietário informou que o token foi substituído. A revogação no Firebase Console não foi verificada independentemente nesta revisão. Nunca commitar o valor do token.

---

### 15. Variáveis de ambiente não sincronizadas com Vercel

- **Commit**: `006a685` (script criado)
- **Sintoma**: Produção em `ai-mind-law.vercel.app` não tinha as variáveis Firebase/API configuradas.
- **Causa**: `.env.local` nunca sincronizado com Vercel.
- **Estado atual**: Uma verificação anterior encontrou as variáveis essenciais de Firebase e Firecrawl no Vercel Production. Não executar o script de sincronização sem revisão: ele remove e recria variáveis em vários ambientes.

---

### 16. Metadados sociais ainda identificavam o projeto como Lovable

- **Sintoma**: O HTML de produção tinha `og:title`, `og:description`, `author` e `twitter:site` com valores de placeholder Lovable.
- **Fix**: Atualizados os metadados genéricos para PocketMind AI; removidos os campos de autoria e perfil social sem titular confirmado.

---

### 17. Fallback Gemini redundante

- **Sintoma**: `gemini-3.7-flash` aparecia como alternativa distinta na cadeia.
- **Causa**: O Gemini Developer API encaminha esse ID para `gemini-3.8-flash`.
- **Fix**: Removido da cadeia; mantidos os modelos distintos `gemini-3.6-flash` e `gemini-3.5-flash-lite`, ambos listados na documentação do Firebase AI Logic.

---

### 18. Lint de CI não cobria schema e teste da análise

- **Sintoma**: O workflow não aplicava ESLint a `tenderAnalysisSchema.ts` nem a `tender-analysis.test.ts`.
- **Fix**: Ambos foram adicionados à etapa de lint direcionado.

---

### 19. Estado da credencial App Check de desenvolvimento

- **Estado**: O proprietário informou que o token antigo foi substituído. O HEAD atual contém apenas o marcador redigido no issues log; a revogação no Firebase Console não foi verificada independentemente nesta revisão. Nenhum valor de token deve ser incluído no log ou no repositório.

---

### 20. Teste CSV não compilava por import de tipo duplicado

- **Sintoma**: A suíte completa do Vitest falhava ao transformar `src/test/csv.test.ts`.
- **Causa**: `TranslationKey` era importado duas vezes no mesmo módulo.
- **Fix**: Removida a importação duplicada, sem alterar a lógica do teste.

---

### 21. Scroll para o fundo ao navegar para `/processing` — auto-focus no botão "Confirm and continue"

- **Sintoma**: Clicar em "Analyse the sample document" no Dashboard navegava para `/processing?doc=...` mas a página aparecia com scroll no fundo, mostrando o botão "Confirm and continue" em vez do topo.
- **Causa raiz**: O browser faz auto-scroll para o primeiro elemento focusável interativo ao montar um novo ecrã. O `ProcessingScreen` tem o botão confirm perto do fundo — o browser scrollava até ele automaticamente antes de qualquer código React correr.
- **Tentativas falhadas e porquê**:
  1. `scrollRestoration: false` no router — não impede o auto-focus do browser.
  2. `setTimeout(0)` com blur + scroll no `useEffect` do pai — corre tarde demais; o scroll já aconteceu.
  3. `useLayoutEffect` + `useEffect` two-pass blur com `document.activeElement` — falhava porque `ProcessingScreen` tem uma prop chamada `document: DocumentRecord` que **shadowa** `window.document` dentro do componente. `document.activeElement` resolvia para a prop (um `DocumentRecord`), não para o DOM — o blur nunca disparava.
  4. Corrigido para `window.document.activeElement` mas ainda falhava — o `useEffect` corre após o paint, o scroll já estava feito.
  5. `tabIndex={-1}` + `ref` no container + `useEffect` com `focus({ preventScroll: true })` — o focus era reclamado mas **depois** do browser já ter scrollado; o scroll não era revertido.
- **Fix correto**: Substituir `useEffect` por `useLayoutEffect` no `ProcessingScreen`.
  ```tsx
  // Em ProcessingScreen — corre antes do browser pintar, impedindo o auto-scroll
  useLayoutEffect(() => {
    screenRef.current?.focus({ preventScroll: true });
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  ```
  O container tem `tabIndex={-1}` e `style={{ outline: "none" }}`. O `useLayoutEffect` corre de forma **síncrona após o DOM ser mutado mas antes do browser pintar**, por isso o focus é reclamado antes de o browser ter oportunidade de fazer auto-scroll para o botão confirm.
- **Regra geral para problemas de scroll/focus no mount**:
  - Se `useEffect` chega tarde demais para impedir scroll → usar `useLayoutEffect`.
  - Verificar sempre se props com nomes como `document`, `window`, `location` **shadowam** os globais do browser dentro do componente — usar `window.document`, `window.location` explicitamente quando necessário.
  - `tabIndex={-1}` num container torna-o focusável programaticamente sem entrar na ordem de Tab natural.
  - `focus({ preventScroll: true })` foca sem causar scroll adicional.

---

### 22. App Check com reCAPTCHA Enterprise não verificado em produção

- **Commits**: `0f9474a` (ReCaptchaEnterpriseProvider em todos os envs), `ef4a84d` (limited-use tokens), `af4d42c` (deteção de erro 401 App Check), `f739a33` (401 adicionado a retryable codes)
- **Sintoma original**: App Check configurado no código mas sem confirmação de chamada real bem-sucedida em produção.
- **Causa**: `ReCaptchaEnterpriseProvider` implementado em `firebaseAi.ts`; site key pública em `.env` e `.env.public` (`VITE_FIREBASE_APPCHECK_RECAPTCHA_SITE_KEY`); debug bypass via `window.FIREBASE_APPCHECK_DEBUG_TOKEN` apenas em DEV. Tokens limited-use ativados (`useLimitedUseAppCheckTokens: true`). Deteção de erros 401/throttle com mensagens i18n EN/PT/ES.
- **Evidência de resolução**: Produção 2026-11-20, build `ed19ed4` — `exchangeRecaptchaEnterpriseToken` HTTP 200 observado no Network panel; análise completou com `Cloud (IN_CLOUD)`. Registado em `CHANGELOG.md`, `EVALUATOR_WALKTHROUGH.md` e `ChangelogPage.tsx`.
- **Estado**: ✅ Resolvido — reCAPTCHA Enterprise funcional em produção conforme observado em 2026-11-20.

---

## Problemas em Aberto / A Monitorizar

| #   | Problema                                                                                                                              | Risco                                                                      | Próximo passo                                                                                                     |
| --- | ------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------- |
| B   | On-device inference depende de Chrome + hardware disponível                                                                           | Médio — utilizadores sem suporte veem fallback cloud sem aviso claro       | Verificar mensagem de fallback na UI                                                                              |
| C   | LlamaParse OCR sem teste real com PDF digitalizado                                                                                    | Médio — fluxo OCR não validado end-to-end                                  | Testar com PDF real sem texto selecionável                                                                        |
| D   | `FIRECRAWL_API_KEY` deve permanecer server-side                                                                                       | Alto — exposição se colocada em `VITE_*`                                   | Variável encontrada no Vercel Production numa verificação anterior; validar a função quando o recurso for testado |
| E   | Contas, workspaces partilhados e armazenamento cloud não implementados                                                                | Baixo (v1 scope)                                                           | Roadmap pós-hackathon                                                                                             |
| F   | i18n: textos PT/ES mais longos podem quebrar layout em ecrãs pequenos                                                                 | Baixo                                                                      | Testar responsividade com PT/ES após gate técnico Firebase                                                        |

---

_Estado base desta atualização: HEAD `cd1ba02`; item A (reCAPTCHA Enterprise) fechado — evidência de produção 2026-11-20._

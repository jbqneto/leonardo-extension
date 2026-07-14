# Leonardo.ai Selectors

Verified by direct browser interaction on 2026-06-26.
All selectors are isolated in `src/content/leonardo-dom-adapter.ts`.

## Required elements

| Element | Status | Selector | Notes |
|---|---|---|---|
| Prompt input | VERIFIED | `textarea[placeholder="Type a prompt..."]` | Main prompt textarea. Always present on /generate page. |
| Negative prompt input | VERIFIED | `textarea[placeholder="Type a negative prompt"]` | Optional. Only appears when `negativePromptEnabled=true` in URL or toggled via UI. |
| Generate button | VERIFIED | `button[type="submit"]` | Contains text "Generate". Becomes disabled during generation. |
| Generation running indicator | VERIFIED | Generate button `disabled` attribute is set | Button is disabled + loading spinner appears inside/near button area. |
| Generation completed indicator | VERIFIED | Generate button `disabled` removed | Button re-enabled and loading spinner disappears. Image appears below. |
| Private Mode toggle | VERIFIED | `button[aria-label="Private Mode"][role="switch"]` | `data-state="checked"` or `aria-checked="true"` means enabled. |
| Generation count buttons | VERIFIED | `button[aria-pressed]` | Filter by text `1`, `2`, `3`, `4`; button `3` is the default target. |
| Add to Collection accordion | OBSERVED | `button` containing `Add to Collection`, fallback `button[aria-label]` containing `collection` | Expands the collection picker region. Fallback used only if the text match fails. |
| Etsy folder heading | OBSERVED | `[data-radix-collection-item]` matching text `etsy`, fallback `h2`/`h3`/`[role="heading"]` with text `etsy` | Folder root used for collection nesting. The heading fallback covers layouts where the radix collection item structure changes. |
| New collection button | OBSERVED | `button` with text `New` inside the Etsy folder region | Used to create a new collection under `etsy`. |
| Download button | OBSERVED | `button` containing text `Download` | Opens the download flow for generated assets. |
| Login challenge | INFERRED | URL contains `/auth/`, `/login`, `/sign-in` OR `input[type="password"]` visible | Extension must stop if detected. |
| CAPTCHA | INFERRED | Body text contains 'captcha' or 'verify you are human' | Extension must stop if detected. |
| Insufficient credits warning | INFERRED | Body text contains 'insufficient credits', 'out of credits', or 'upgrade your plan' | Extension must stop if detected. |
| Blocking modal | INFERRED | `[role="dialog"][aria-modal="true"]` | Extension must stop if detected. |

## Selector principles

Prefer stable user-facing selectors:

1. accessible role/name
2. visible label text
3. stable `data-*` attributes, if available
4. DOM proximity to known labels
5. CSS selector only as last resort

## Notes from manual testing

### Prompt Input

Leonardo.ai uses a standard `<textarea>` with the placeholder `"Type a prompt..."`. React-compatible value setting is required: use the native setter via `Object.getOwnPropertyDescriptor` and dispatch an `InputEvent` with `bubbles: true`.

### Negative Prompt Input

The negative prompt area only appears when enabled. To enable via URL, add `negativePromptEnabled=true` to the URL query string. The textarea has the placeholder `"Type a negative prompt"`.

### Generate Button

The Generate button is a `<button type="submit">` element. During generation it becomes disabled and a loading spinner appears. When generation is complete the button becomes enabled again.

### Private Mode

The private mode toggle is a switch button with `aria-label="Private Mode"` and `role="switch"`. Check `aria-checked` and `data-state` before toggling.

### Number of Generations

The generation count buttons expose `aria-pressed`. Use the button whose textContent is `"3"` to keep generation count fixed at three.

### Add to Collection

The collection accordion can be expanded with the `Add to Collection` button. Inside it, the `etsy` folder heading can be expanded to reach nested collections and the `New` button. If the button text match fails (`findAddToCollectionTrigger`), the adapter falls back to a button with an `aria-label` containing "collection". If the `[data-radix-collection-item]` folder lookup fails (`findCollectionFolder`), the adapter falls back to matching a heading (`h2`/`h3`/`[role="heading"]`) with text `etsy` and uses the closest clickable ancestor as the trigger (`findCollectionFolderByHeading`).

### Download

The post-generation download flow may expose a `Download` button or a `Download All` action. If the direct button is hidden, hover or menu expansion may be required.

Before downloading, the adapter records the `data-testid` of the generation list item that was most recent right before clicking Generate (`getLatestGenerationId`). After generation completes, `downloadLatestGeneration` re-reads the most recent item and refuses to download if its id did not change — this means no new generation was detected, and downloading would risk grabbing a stale asset. This follows the safety rule below: stop instead of guessing.

### Generation Timing

From manual testing:
- Generation typically starts within 2-5 seconds of clicking Generate
- Generation typically completes within 15-60 seconds depending on complexity
- Recommended post-generation wait: 60-90 seconds between prompts to avoid rate limiting

### Aspect Ratio Settings

Leonardo.ai uses URL parameters for settings. For consistent generation:
- `aspectRatio=2:3` for portrait 2:3 ratio (832x1248px)
- `negativePromptEnabled=true` to show negative prompt field
- `mode=quality` for higher quality output
- `quantity=1` for single image generation

Full URL template:

```txt
https://app.leonardo.ai/generate?model=auto-preset&aspectRatio=2:3&mode=quality&quantity=1&negativePromptEnabled=true
```

### Retry policy

`PromptRunner` retries a failed `SUBMIT_PROMPT` message up to `RunState.maxRetries` times (default 2), waiting `RunState.retryDelayMs` (default 5000ms) between attempts, before marking the prompt `failed` and stopping the run. This only adds resilience to transient failures — it does not change the existing behavior of stopping the whole run once retries are exhausted.

## Safety rule

If a selector is uncertain, the extension must stop instead of clicking random UI elements.

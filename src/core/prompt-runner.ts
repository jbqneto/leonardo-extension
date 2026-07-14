import { sendMessageToActiveLeonardoTab } from '../messaging/message-client';
import { delay } from '../utils/delay';
import { logger } from '../utils/logger';
import type { RunState } from './run-state';
import { saveRunState } from './run-state';

export interface PromptRunnerEvents {
  onStateChanged: (state: RunState) => void;
  onLog: (message: string, data?: unknown) => void;
}

export class PromptRunner {
  private isPaused = false;
  private isStopped = false;

  constructor(private readonly events: PromptRunnerEvents) {}

  pause(): void {
    this.isPaused = true;
  }

  resume(): void {
    this.isPaused = false;
  }

  stop(): void {
    this.isStopped = true;
  }

  async run(runState: RunState): Promise<RunState> {
    runState.status = 'running';
    this.events.onLog('Run started', { totalPrompts: runState.totalPrompts, collectionName: runState.collectionName ?? null, autoDownload: Boolean(runState.autoDownload), postGenerationDelayMs: runState.postGenerationDelayMs, generationTimeoutMs: runState.generationTimeoutMs, maxRetries: runState.maxRetries, retryDelayMs: runState.retryDelayMs });
    await this.persist(runState);

    for (let index = runState.currentIndex; index < runState.queue.length; index += 1) {
      if (this.isStopped) {
        runState.status = 'stopped';
        await this.persist(runState);
        return runState;
      }

      while (this.isPaused) {
        runState.status = 'paused';
        await this.persist(runState);
        await delay(500);
      }

      const item = runState.queue[index];

      if (item.status === 'completed') {
        continue;
      }

      item.status = 'running';
      runState.currentIndex = index;
      await this.persist(runState);
      this.events.onLog('Submitting prompt', { index: index + 1, total: runState.totalPrompts, collectionName: runState.collectionName ?? null, aspectRatio: item.aspectRatio ?? null, autoDownload: Boolean(runState.autoDownload) });

      const maxRetries = runState.maxRetries ?? 0;
      const retryDelayMs = runState.retryDelayMs ?? 0;
      let attempt = 0;
      let response = await sendMessageToActiveLeonardoTab({
        type: 'SUBMIT_PROMPT',
        payload: {
          prompt: item.prompt,
          generationTimeoutMs: runState.generationTimeoutMs,
          negativePrompt: runState.negativePrompt,
          aspectRatio: item.aspectRatio,
          autoDownload: runState.autoDownload,
          collectionName: runState.collectionName,
        }
      });

      while (!response.ok && attempt < maxRetries) {
        attempt += 1;
        this.events.onLog('Retrying prompt after failure', { index: index + 1, total: runState.totalPrompts, attempt, maxRetries, error: response.error });
        await delay(retryDelayMs);

        response = await sendMessageToActiveLeonardoTab({
          type: 'SUBMIT_PROMPT',
          payload: {
            prompt: item.prompt,
            generationTimeoutMs: runState.generationTimeoutMs,
            negativePrompt: runState.negativePrompt,
            aspectRatio: item.aspectRatio,
            autoDownload: runState.autoDownload,
            collectionName: runState.collectionName,
          }
        });
      }

      if (!response.ok) {
        item.status = 'failed';
        item.error = response.error;
        runState.failedPrompts += 1;
        runState.status = 'error';
        this.events.onLog('Prompt failed after retries', { index: index + 1, total: runState.totalPrompts, attempts: attempt + 1, error: response.error, collectionName: runState.collectionName ?? null });
        runState.lastError = response.error;
        await this.persist(runState);
        throw new Error(response.error);
      }

      item.status = 'completed';
      runState.completedPrompts += 1;
      runState.currentIndex = index + 1;
      await this.persist(runState);
      if (runState.autoDownload) {
        this.events.onLog('Generation completed', { index: index + 1, total: runState.totalPrompts, downloadRequested: true });
      } else {
        this.events.onLog('Generation completed', { index: index + 1, total: runState.totalPrompts, downloadRequested: false });
      }

      this.events.onLog('Waiting before next prompt', { delayMs: runState.postGenerationDelayMs, nextIndex: index + 2, total: runState.totalPrompts });

      await delay(runState.postGenerationDelayMs);
    }

    runState.status = 'completed';
    await this.persist(runState);
    this.events.onLog('Run completed', { totalPrompts: runState.totalPrompts, completedPrompts: runState.completedPrompts, failedPrompts: runState.failedPrompts, collectionName: runState.collectionName ?? null });
    logger.info('Run completed.', runState);
    return runState;
  }

  private async persist(runState: RunState): Promise<void> {
    runState.updatedAt = new Date().toISOString();
    await saveRunState(runState);
    this.events.onStateChanged(runState);
  }
}

const crypto = require('node:crypto');

class EventAggregator {
  constructor(config, sender) {
    this.config = config;
    this.sender = sender;
    this.pending = new Map();
    this.retry = [];
    this.inFlightPromise = null;
    this.closed = false;
    this.dropped = 0;
    this.retryTimer = null;
    this.timer = setInterval(() => this.flush().catch(() => {}), config.flushInterval);
    this.timer.unref?.();
  }

  record(event) {
    if (this.closed || !event?.method || !event?.path) return false;
    const key = `${event.method} ${event.path} ${event.statusCode || 0}`;
    const count = event.count || 1;
    const old = this.pending.get(key);
    if (old) {
      old.count += count;
      old.totalMs += (event.responseTimeMs || 0) * count;
      old.timestamp = event.timestamp || old.timestamp;
      this.mergeParameters(old.parameters, event.parameters);
    } else {
      if (this.pending.size >= this.config.bufferLimit) {
        this.drop(1);
        return false;
      }
      const parameters = new Map();
      this.mergeParameters(parameters, event.parameters);
      this.pending.set(key, {
        ...event,
        count,
        totalMs: (event.responseTimeMs || 0) * count,
        parameters,
      });
    }
    if (this.pending.size >= this.config.maxBatchSize) this.flush().catch(() => {});
    return true;
  }

  mergeParameters(target, parameters = []) {
    const limit = this.config.maxParametersPerEvent ?? 100;
    for (const parameter of parameters || []) {
      if (!parameter?.name || !parameter?.location) continue;
      const key = `${parameter.location}:${parameter.name}`;
      if (target.has(key)) continue;
      if (target.size >= limit) break;
      target.set(key, parameter);
    }
  }

  drop(count) {
    this.dropped += count;
    this.config.onDrop?.(this.dropped);
  }

  flush() {
    if (this.inFlightPromise) return this.inFlightPromise;
    if (!this.pending.size && !this.retry.length) return Promise.resolve(true);
    clearTimeout(this.retryTimer);
    this.retryTimer = null;
    this.inFlightPromise = this.flushOne();
    return this.inFlightPromise;
  }

  async flushOne() {
    let batch = this.retry.shift();
    if (!batch) {
      const records = [...this.pending.entries()].slice(0, this.config.maxBatchSize);
      records.forEach(([key]) => this.pending.delete(key));
      batch = {
        payload: {
          batchId: crypto.randomUUID(),
          events: records.map(([, event]) => ({
            method: event.method,
            path: event.path,
            count: event.count,
            timestamp: event.timestamp,
            responseTimeMs: event.count ? event.totalMs / event.count : 0,
            statusCode: event.statusCode,
            parameters: [...event.parameters.values()],
          })),
        },
        attempt: 0,
      };
    }

    try {
      await this.sender(batch.payload);
      this.finishFlush();
      if (!this.closed && this.pending.size >= this.config.maxBatchSize) {
        queueMicrotask(() => this.flush().catch(() => {}));
      }
      return true;
    } catch (error) {
      batch.attempt++;
      const maxRetries = this.config.maxRetries ?? 5;
      const retryLimit = this.config.maxRetryBatches ?? 20;
      if (batch.attempt <= maxRetries && this.retry.length < retryLimit) {
        this.retry.unshift(batch);
        if (!this.closed) {
          const delay = Math.min(
            (this.config.retryBaseDelay ?? 500) * 2 ** (batch.attempt - 1),
            this.config.maxRetryDelay ?? 30000,
          );
          this.retryTimer = setTimeout(() => {
            this.retryTimer = null;
            this.flush().catch(() => {});
          }, delay);
          this.retryTimer.unref?.();
        }
      } else {
        this.drop(batch.payload.events.length);
        this.config.onError?.(error);
      }
      this.finishFlush();
      return false;
    }
  }

  finishFlush() {
    this.inFlightPromise = null;
  }

  async close() {
    clearInterval(this.timer);
    clearTimeout(this.retryTimer);
    this.retryTimer = null;
    this.closed = true;

    let attempts = 0;
    const maxAttempts = this.config.closeFlushAttempts ?? 3;
    while ((this.inFlightPromise || this.pending.size || this.retry.length) && attempts < maxAttempts) {
      attempts++;
      if (this.inFlightPromise) await this.inFlightPromise;
      else await this.flush();
    }
    return !this.inFlightPromise && !this.pending.size && !this.retry.length;
  }
}

module.exports = EventAggregator;

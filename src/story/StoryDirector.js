export class StoryDirector {
  constructor(reset) {
    this.reset = reset;
    this.run = null;
  }

  skip() {
    this.run?.abort();
    this.run = null;
    this.reset();
  }

  async play(steps) {
    this.skip();
    const run = new AbortController();
    this.run = run;
    try {
      for (const step of steps) {
        if (run.signal.aborted) return false;
        await step(run.signal);
      }
      // 跳过最后一幕也可能正常 resolve，不能误触发演出后的摄像头授权。
      return !run.signal.aborted;
    } catch (error) {
      if (!run.signal.aborted) throw error;
      return false;
    } finally {
      // 重播可能已经接管场景，旧流程只能清理自己的监听。
      if (this.run === run) this.skip();
    }
  }
}

// 只累计连续可见的帧。浏览器切回前台时先重建时间基准。
export function wait(ms, signal, onFrame) {
  return new Promise((resolve, reject) => {
    let frame;
    let previous;
    let elapsed = 0;

    function cleanup() {
      cancelAnimationFrame(frame);
      document.removeEventListener('visibilitychange', onVisibility);
      signal.removeEventListener('abort', abort);
    }

    function abort() {
      cleanup();
      reject(new DOMException('Story cancelled', 'AbortError'));
    }

    function tick(now) {
      if (previous !== undefined) elapsed += now - previous;
      previous = now;
      onFrame?.(Math.min(ms, elapsed));
      if (elapsed >= ms) {
        cleanup();
        resolve();
      } else {
        frame = requestAnimationFrame(tick);
      }
    }

    function onVisibility() {
      cancelAnimationFrame(frame);
      previous = undefined;
      if (!document.hidden) frame = requestAnimationFrame(tick);
    }

    if (signal.aborted) return abort();
    if (!Number.isFinite(ms) || ms <= 0) return resolve();
    signal.addEventListener('abort', abort);
    document.addEventListener('visibilitychange', onVisibility);
    onVisibility();
  });
}

// 无照片的倒计时分支已包含文字祝福。
export function ending(count) {
  return count ? ['photoShow', 'text'] : ['countdownText'];
}

function parseDailyTime(value) {
  const [hoursText, minutesText] = String(value || "08:00").split(":");
  const hours = Number(hoursText);
  const minutes = Number(minutesText);
  if (!Number.isFinite(hours) || !Number.isFinite(minutes)) {
    return { hours: 8, minutes: 0 };
  }
  return {
    hours: Math.min(23, Math.max(0, Math.floor(hours))),
    minutes: Math.min(59, Math.max(0, Math.floor(minutes)))
  };
}

function nextDailyDelay(dailyTime) {
  const target = parseDailyTime(dailyTime);
  const now = new Date();
  const next = new Date(now);
  next.setHours(target.hours, target.minutes, 0, 0);
  if (next <= now) {
    next.setDate(next.getDate() + 1);
  }
  return Math.max(1000, next.getTime() - now.getTime());
}

function createScheduler({ schedule, logger = console, task }) {
  let stopped = false;
  let timer = null;
  let running = false;

  const computeDelay = () => {
    if (schedule.mode === "daily") {
      return nextDailyDelay(schedule.dailyTime);
    }
    const minutes = Number(schedule.everyMinutes || 60);
    return Math.max(1000, minutes * 60 * 1000);
  };

  const run = async () => {
    if (stopped || running) {
      return;
    }

    running = true;
    try {
      logger.log(`[scheduler] Running report at ${new Date().toISOString()}`);
      await task();
    } catch (error) {
      logger.error(`[scheduler] Job failed: ${error.message}`);
    } finally {
      running = false;
      if (!stopped) {
        timer = setTimeout(run, computeDelay());
      }
    }
  };

  const start = () => {
    if (schedule.runImmediately !== false) {
      timer = setTimeout(run, 10);
    } else {
      timer = setTimeout(run, computeDelay());
    }
    return {
      stop() {
        stopped = true;
        if (timer) clearTimeout(timer);
      }
    };
  };

  return {
    start
  };
}

module.exports = {
  createScheduler,
  parseDailyTime,
  nextDailyDelay
};

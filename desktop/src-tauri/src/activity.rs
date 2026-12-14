//! Keeps the times this computer was in use, as start and end times only.
//! Nothing about what was on screen is ever read or kept.

use serde::{Deserialize, Serialize};
use std::fs;
use std::path::{Path, PathBuf};
use std::time::{SystemTime, UNIX_EPOCH};

/// How often the sampler looks.
pub const SAMPLE_SECONDS: u64 = 30;
/// Away this long and the computer counts as not in use.
pub const IDLE_SECONDS: u64 = 120;
/// Spans older than this are dropped; the phone keeps its own longer history.
const KEEP_MS: i64 = 14 * 24 * 60 * 60 * 1000;
/// Two samples closer than this join into one span.
const JOIN_MS: i64 = (SAMPLE_SECONDS as i64) * 1000 * 2 + 5_000;

#[derive(Clone, Copy, Debug, Serialize, Deserialize, PartialEq)]
pub struct Span {
    pub start: i64,
    pub end: i64,
}

#[derive(Debug, Default, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct Activity {
    /// When tracking first ran; days before it are "not measured", not "no use".
    pub measured_from: i64,
    pub spans: Vec<Span>,
    #[serde(default)]
    pub paused_until: i64,
}

pub fn now_ms() -> i64 {
    SystemTime::now().duration_since(UNIX_EPOCH).map(|d| d.as_millis() as i64).unwrap_or(0)
}

impl Activity {
    pub fn load(path: &Path) -> Self {
        let mut activity: Activity = fs::read_to_string(path)
            .ok()
            .and_then(|text| serde_json::from_str(&text).ok())
            .unwrap_or_default();
        if activity.measured_from == 0 {
            activity.measured_from = now_ms();
        }
        activity
    }

    pub fn save(&self, path: &Path) -> std::io::Result<()> {
        if let Some(dir) = path.parent() {
            fs::create_dir_all(dir)?;
        }
        let temp: PathBuf = path.with_extension("json.tmp");
        fs::write(&temp, serde_json::to_vec(self)?)?;
        fs::rename(temp, path)
    }

    pub fn paused(&self, now: i64) -> bool {
        self.paused_until > now
    }

    /// Records one sample: the last `SAMPLE_SECONDS` were in use if input came recently.
    /// `since_last` is the real time since the previous sample, so a computer that
    /// slept in between doesn't get the sleep counted.
    pub fn sample(&mut self, now: i64, idle_seconds: u64, since_last_ms: i64) -> bool {
        if self.paused(now) || idle_seconds >= IDLE_SECONDS {
            return false;
        }
        let window = since_last_ms.clamp(0, (SAMPLE_SECONDS as i64) * 1000);
        let start = now - window;
        match self.spans.last_mut() {
            Some(last) if start - last.end <= JOIN_MS && now >= last.end => last.end = now,
            _ => self.spans.push(Span { start, end: now }),
        }
        self.prune(now);
        true
    }

    pub fn prune(&mut self, now: i64) {
        let cutoff = now - KEEP_MS;
        self.spans.retain(|span| span.end >= cutoff);
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    const MIN: i64 = 60_000;

    #[test]
    fn joins_close_samples_into_one_span() {
        let mut a = Activity { measured_from: 1, ..Default::default() };
        let t = 1_000 * MIN;
        a.sample(t, 5, 30_000);
        a.sample(t + 30_000, 5, 30_000);
        a.sample(t + 60_000, 5, 30_000);
        assert_eq!(a.spans, vec![Span { start: t - 30_000, end: t + 60_000 }]);
    }

    #[test]
    fn idle_breaks_the_span() {
        let mut a = Activity { measured_from: 1, ..Default::default() };
        let t = 1_000 * MIN;
        a.sample(t, 5, 30_000);
        assert!(!a.sample(t + 30_000, 400, 30_000));
        a.sample(t + 10 * MIN, 5, 30_000);
        assert_eq!(a.spans.len(), 2);
    }

    #[test]
    fn sleep_is_not_counted() {
        let mut a = Activity { measured_from: 1, ..Default::default() };
        let t = 1_000 * MIN;
        a.sample(t, 5, 30_000);
        // The laptop slept for an hour; the next sample covers only its own window.
        a.sample(t + 60 * MIN, 5, 60 * MIN);
        assert_eq!(a.spans[1], Span { start: t + 60 * MIN - 30_000, end: t + 60 * MIN });
    }

    #[test]
    fn pause_skips_samples() {
        let mut a = Activity { measured_from: 1, paused_until: 2_000 * MIN, ..Default::default() };
        assert!(!a.sample(1_000 * MIN, 0, 30_000));
        assert!(a.spans.is_empty());
    }

    #[test]
    fn drops_old_spans() {
        let mut a = Activity { measured_from: 1, ..Default::default() };
        a.spans.push(Span { start: 0, end: MIN });
        a.sample(20 * 24 * 60 * MIN, 0, 30_000);
        assert_eq!(a.spans.len(), 1);
    }
}

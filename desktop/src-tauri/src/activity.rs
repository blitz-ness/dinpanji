//! Keeps the times this computer was in use, as start and end times only.
//! Nothing about what was on screen is ever read or kept.
//!
//! When the person turns on work apps, it also keeps which app was in front:
//! the times for apps they marked as work, and, on this computer only, how
//! long each app was used lately so they can choose which ones are work.

use serde::{Deserialize, Serialize};
use std::collections::BTreeMap;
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
/// The break reminder choices, in minutes of use without a break of two minutes or more.
pub const BREAK_CHOICES: [u32; 3] = [60, 75, 90];
/// If the stretch goes on after a reminder, the next one comes this much later.
const BREAK_AGAIN_MS: i64 = 30 * 60_000;

#[derive(Clone, Copy, Debug, Serialize, Deserialize, PartialEq)]
pub struct Span {
    pub start: i64,
    pub end: i64,
}

#[derive(Clone, Debug, Serialize, Deserialize, PartialEq)]
pub struct AppSpan {
    pub app: String,
    pub start: i64,
    pub end: i64,
}

#[derive(Clone, Copy, Debug, Default, Serialize, Deserialize, PartialEq)]
pub struct Seen {
    pub seconds: u64,
    pub last: i64,
}

/// At most this many apps are remembered for choosing; the least recent go first.
const MAX_SEEN: usize = 150;

#[derive(Debug, Default, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct Activity {
    /// When tracking first ran; days before it are "not measured", not "no use".
    pub measured_from: i64,
    pub spans: Vec<Span>,
    #[serde(default)]
    pub paused_until: i64,
    /// True when the person turned on counting minutes in work apps.
    #[serde(default)]
    pub apps_on: bool,
    /// The apps to keep times for: the ones marked as work or as both.
    #[serde(default)]
    pub watched: Vec<String>,
    #[serde(default)]
    pub apps: Vec<AppSpan>,
    /// Every app seen lately, with its minutes, never shared: for choosing which are work.
    #[serde(default)]
    pub seen: BTreeMap<String, Seen>,
    /// Minutes of use without a break before a reminder; 0 is off, the default.
    #[serde(default)]
    pub break_after: u32,
    /// The reminder's words, in the language the window shows; empty means English.
    #[serde(default)]
    pub break_title: String,
    #[serde(default)]
    pub break_body: String,
}

pub fn now_ms() -> i64 {
    SystemTime::now().duration_since(UNIX_EPOCH).map(|d| d.as_millis() as i64).unwrap_or(0)
}

impl Activity {
    pub fn load(path: &Path) -> Self {
        let mut activity: Activity =
            fs::read_to_string(path).ok().and_then(|text| serde_json::from_str(&text).ok()).unwrap_or_default();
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
    pub fn sample(&mut self, now: i64, idle_seconds: u64, since_last_ms: i64, app: Option<&str>) -> bool {
        if self.paused(now) || idle_seconds >= IDLE_SECONDS {
            return false;
        }
        let window = since_last_ms.clamp(0, (SAMPLE_SECONDS as i64) * 1000);
        let start = now - window;
        match self.spans.last_mut() {
            Some(last) if start - last.end <= JOIN_MS && now >= last.end => last.end = now,
            _ => self.spans.push(Span { start, end: now }),
        }
        if let (true, Some(app)) = (self.apps_on, app) {
            let seen = self.seen.entry(app.to_string()).or_default();
            seen.seconds += (window / 1000) as u64;
            seen.last = now;
            if self.watched.iter().any(|w| w == app) {
                match self.apps.last_mut() {
                    Some(last) if last.app == app && start - last.end <= JOIN_MS && now >= last.end => last.end = now,
                    _ => self.apps.push(AppSpan { app: app.to_string(), start, end: now }),
                }
            }
        }
        self.prune(now);
        true
    }

    pub fn prune(&mut self, now: i64) {
        let cutoff = now - KEEP_MS;
        self.spans.retain(|span| span.end >= cutoff);
        self.apps.retain(|span| span.end >= cutoff);
        self.seen.retain(|_, seen| seen.last >= cutoff);
        while self.seen.len() > MAX_SEEN {
            let oldest = self.seen.iter().min_by_key(|(_, s)| s.last).map(|(k, _)| k.clone());
            match oldest {
                Some(key) => self.seen.remove(&key),
                None => break,
            };
        }
    }

    /// Sets the break reminder; anything but one of the choices turns it off.
    pub fn set_breaks(&mut self, minutes: u32, title: String, body: String) {
        self.break_after = if BREAK_CHOICES.contains(&minutes) { minutes } else { 0 };
        self.break_title = title.chars().take(80).collect();
        self.break_body = body.chars().take(200).collect();
    }

    /// True when a break reminder is due at `now`: the stretch of use going on
    /// right now has run `break_after` minutes, and no reminder came in it yet,
    /// or the last one came half an hour ago. Paused means no reminders.
    pub fn break_due(&self, now: i64, reminded_at: i64) -> bool {
        if self.break_after == 0 || self.paused(now) {
            return false;
        }
        let Some(last) = self.spans.last() else { return false };
        if now - last.end > JOIN_MS || last.end - last.start < i64::from(self.break_after) * 60_000 {
            return false;
        }
        reminded_at < last.start || now - reminded_at >= BREAK_AGAIN_MS
    }

    /// Turns work-app counting on or off; off forgets every app time and name kept so far.
    pub fn set_apps_on(&mut self, on: bool) {
        self.apps_on = on;
        if !on {
            self.apps.clear();
            self.seen.clear();
        }
    }

    /// Sets which apps to keep times for; times already kept for others are dropped.
    pub fn set_watched(&mut self, names: Vec<String>) {
        let mut names: Vec<String> =
            names.into_iter().map(|n| n.trim().to_lowercase()).filter(|n| !n.is_empty()).collect();
        names.sort();
        names.dedup();
        self.apps.retain(|span| names.contains(&span.app));
        self.watched = names;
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
        a.sample(t, 5, 30_000, None);
        a.sample(t + 30_000, 5, 30_000, None);
        a.sample(t + 60_000, 5, 30_000, None);
        assert_eq!(a.spans, vec![Span { start: t - 30_000, end: t + 60_000 }]);
    }

    fn used_for(a: &mut Activity, start: i64, minutes: i64) -> i64 {
        let mut t = start;
        for _ in 0..minutes * 2 {
            t += 30_000;
            a.sample(t, 5, 30_000, None);
        }
        t
    }

    #[test]
    fn break_reminder_after_the_chosen_stretch() {
        let mut a = Activity { measured_from: 1, ..Default::default() };
        a.set_breaks(60, String::new(), String::new());
        let t = used_for(&mut a, 1_000 * MIN, 50);
        assert!(!a.break_due(t, 0));
        let t = used_for(&mut a, t, 15);
        assert!(a.break_due(t, 0));
        // Reminded: quiet until half an hour later if the stretch goes on.
        let reminded = t;
        let t = used_for(&mut a, t, 20);
        assert!(!a.break_due(t, reminded));
        let t = used_for(&mut a, t, 15);
        assert!(a.break_due(t, reminded));
    }

    #[test]
    fn a_break_starts_the_count_again() {
        let mut a = Activity { measured_from: 1, ..Default::default() };
        a.set_breaks(60, String::new(), String::new());
        let t = used_for(&mut a, 1_000 * MIN, 70);
        assert!(a.break_due(t, 0));
        let reminded = t;
        // Five minutes away, then back for twenty.
        assert!(!a.sample(t + 5 * MIN, 300, 30_000, None));
        assert!(!a.break_due(t + 5 * MIN, reminded));
        let t = used_for(&mut a, t + 5 * MIN, 20);
        assert!(!a.break_due(t, reminded));
    }

    #[test]
    fn break_reminder_off_paused_or_odd_choice() {
        let mut a = Activity { measured_from: 1, ..Default::default() };
        let t = used_for(&mut a, 1_000 * MIN, 100);
        assert!(!a.break_due(t, 0));
        a.set_breaks(45, "x".into(), "y".into());
        assert_eq!(a.break_after, 0);
        a.set_breaks(90, "x".into(), "y".into());
        assert!(a.break_due(t, 0));
        a.paused_until = t + MIN;
        assert!(!a.break_due(t, 0));
    }

    #[test]
    fn idle_breaks_the_span() {
        let mut a = Activity { measured_from: 1, ..Default::default() };
        let t = 1_000 * MIN;
        a.sample(t, 5, 30_000, None);
        assert!(!a.sample(t + 30_000, 400, 30_000, None));
        a.sample(t + 10 * MIN, 5, 30_000, None);
        assert_eq!(a.spans.len(), 2);
    }

    #[test]
    fn sleep_is_not_counted() {
        let mut a = Activity { measured_from: 1, ..Default::default() };
        let t = 1_000 * MIN;
        a.sample(t, 5, 30_000, None);
        // The laptop slept for an hour; the next sample covers only its own window.
        a.sample(t + 60 * MIN, 5, 60 * MIN, None);
        assert_eq!(a.spans[1], Span { start: t + 60 * MIN - 30_000, end: t + 60 * MIN });
    }

    #[test]
    fn pause_skips_samples() {
        let mut a = Activity { measured_from: 1, paused_until: 2_000 * MIN, ..Default::default() };
        assert!(!a.sample(1_000 * MIN, 0, 30_000, None));
        assert!(a.spans.is_empty());
    }

    #[test]
    fn drops_old_spans() {
        let mut a = Activity { measured_from: 1, ..Default::default() };
        a.spans.push(Span { start: 0, end: MIN });
        a.sample(20 * 24 * 60 * MIN, 0, 30_000, None);
        assert_eq!(a.spans.len(), 1);
    }

    #[test]
    fn keeps_times_only_for_watched_apps_when_on() {
        let mut a = Activity { measured_from: 1, ..Default::default() };
        let t = 1_000 * MIN;
        a.sample(t, 5, 30_000, Some("slack"));
        assert!(a.apps.is_empty() && a.seen.is_empty());
        a.set_apps_on(true);
        a.set_watched(vec!["Slack".into()]);
        a.sample(t + 30_000, 5, 30_000, Some("slack"));
        a.sample(t + 60_000, 5, 30_000, Some("slack"));
        a.sample(t + 90_000, 5, 30_000, Some("firefox"));
        assert_eq!(a.apps, vec![AppSpan { app: "slack".into(), start: t, end: t + 60_000 }]);
        assert_eq!(a.seen["slack"].seconds, 60);
        assert_eq!(a.seen["firefox"].seconds, 30);
        a.set_apps_on(false);
        assert!(a.apps.is_empty() && a.seen.is_empty());
    }
}

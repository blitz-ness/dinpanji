//! Sirel for your computer. It sits in the tray, notes when the computer
//! is in use (never what is on it), and shares those minutes with the phone
//! app through the person's own Google Drive, like any other Sirel device.

mod activity;
mod foreground;
mod google;
mod idle;
mod secrets;

use activity::{now_ms, Activity, AppSpan, Span};
use serde::Serialize;
use std::path::PathBuf;
use std::sync::Mutex;
use std::time::{Duration, Instant};
use tauri::menu::{Menu, MenuItem, PredefinedMenuItem};
use tauri::tray::{MouseButton, MouseButtonState, TrayIconBuilder, TrayIconEvent};
use tauri::{AppHandle, Manager, State, WindowEvent};

const TOKENS: &str = "googleTokens";
/// The only secret the page may read or write itself: its sync keyring.
const PAGE_SECRETS: [&str; 1] = ["syncKeyring"];

struct App {
    activity: Mutex<Activity>,
    activity_path: PathBuf,
    idle_known: Mutex<bool>,
    secrets: secrets::Secrets,
    http: reqwest::Client,
    access: tokio::sync::Mutex<Option<google::Access>>,
    device: Device,
    /// When the last break reminder went out; kept in memory only.
    break_reminded: Mutex<i64>,
}

#[derive(Clone, Serialize)]
struct Device {
    id: String,
    name: String,
}

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
struct Tracking {
    measured_from: i64,
    spans: Vec<Span>,
    paused_until: i64,
    /// False when this computer can't report when it was last used.
    idle_known: bool,
    apps_on: bool,
    /// Times in the apps marked as work or both.
    apps: Vec<AppSpan>,
    /// False on a desktop that hides which app is in front (Linux on Wayland).
    apps_known: bool,
    /// Minutes of use without a break before a reminder; 0 is off.
    break_after: u32,
}

#[derive(Serialize)]
struct SeenApp {
    name: String,
    minutes: u64,
}

#[tauri::command]
fn tracking(app: State<App>) -> Tracking {
    let activity = app.activity.lock().unwrap();
    Tracking {
        measured_from: activity.measured_from,
        spans: activity.spans.clone(),
        paused_until: activity.paused_until,
        idle_known: *app.idle_known.lock().unwrap(),
        apps_on: activity.apps_on,
        apps: activity.apps.clone(),
        apps_known: foreground::supported(),
        break_after: activity.break_after,
    }
}

#[tauri::command]
fn set_apps_on(app: State<App>, on: bool) -> Result<(), String> {
    let mut activity = app.activity.lock().unwrap();
    activity.set_apps_on(on);
    activity.save(&app.activity_path).map_err(|e| e.to_string())
}

#[tauri::command]
fn set_watched_apps(app: State<App>, names: Vec<String>) -> Result<(), String> {
    let mut activity = app.activity.lock().unwrap();
    if activity.watched == names {
        return Ok(());
    }
    activity.set_watched(names);
    activity.save(&app.activity_path).map_err(|e| e.to_string())
}

/// Apps used lately on this computer, most used first, for choosing which are work.
#[tauri::command]
fn seen_apps(app: State<App>) -> Vec<SeenApp> {
    let activity = app.activity.lock().unwrap();
    let mut out: Vec<SeenApp> = activity
        .seen
        .iter()
        .filter(|(_, seen)| seen.seconds >= 60)
        .map(|(name, seen)| SeenApp { name: name.clone(), minutes: seen.seconds / 60 })
        .collect();
    out.sort_by(|a, b| b.minutes.cmp(&a.minutes));
    out.truncate(30);
    out
}

/// Sets the break reminder, with its words in the window's language.
#[tauri::command]
fn set_breaks(app: State<App>, minutes: u32, title: String, body: String) -> Result<(), String> {
    let mut activity = app.activity.lock().unwrap();
    activity.set_breaks(minutes, title, body);
    activity.save(&app.activity_path).map_err(|e| e.to_string())
}

#[tauri::command]
fn pause_tracking(app: State<App>, minutes: i64) -> Result<(), String> {
    let mut activity = app.activity.lock().unwrap();
    activity.paused_until = if minutes > 0 { now_ms() + minutes * 60_000 } else { 0 };
    activity.save(&app.activity_path).map_err(|e| e.to_string())
}

#[tauri::command]
fn device_info(app: State<App>) -> Device {
    app.device.clone()
}

#[tauri::command]
fn google_configured() -> bool {
    google::client().is_some()
}

#[tauri::command]
fn google_account(app: State<App>) -> Option<String> {
    let saved: google::Saved = serde_json::from_str(&app.secrets.get(TOKENS)?).ok()?;
    Some(saved.email.unwrap_or_default())
}

#[tauri::command]
async fn google_sign_in(handle: AppHandle, app: State<'_, App>) -> Result<Option<String>, String> {
    use tauri_plugin_opener::OpenerExt;
    let pending = google::start()?;
    handle.opener().open_url(pending.url.clone(), None::<&str>).map_err(|e| e.to_string())?;
    let (saved, access) = google::finish(pending, &app.http).await?;
    app.secrets.set(TOKENS, Some(&serde_json::to_string(&saved).map_err(|e| e.to_string())?))?;
    *app.access.lock().await = Some(access);
    if let Some(window) = handle.get_webview_window("main") {
        let _ = window.show();
        let _ = window.set_focus();
    }
    Ok(saved.email)
}

#[tauri::command]
async fn google_sign_out(app: State<'_, App>) -> Result<(), String> {
    *app.access.lock().await = None;
    app.secrets.set(TOKENS, None)?;
    app.secrets.set("syncKeyring", None)
}

/// A working access token for Drive, refreshed when it is about to run out.
#[tauri::command]
async fn google_token(app: State<'_, App>) -> Result<String, String> {
    let mut access = app.access.lock().await;
    if let Some(current) = access.as_ref() {
        if current.expires > Instant::now() + Duration::from_secs(60) {
            return Ok(current.token.clone());
        }
    }
    let saved: google::Saved =
        app.secrets.get(TOKENS).and_then(|text| serde_json::from_str(&text).ok()).ok_or("sign_in_needed")?;
    match google::refresh(&saved, &app.http).await {
        Ok(fresh) => {
            let token = fresh.token.clone();
            *access = Some(fresh);
            Ok(token)
        }
        Err(google::RefreshError::SignInNeeded) => {
            *access = None;
            app.secrets.set(TOKENS, None)?;
            Err("sign_in_needed".into())
        }
        Err(google::RefreshError::Other(message)) => Err(message),
    }
}

#[tauri::command]
fn secret_get(app: State<App>, name: String) -> Result<Option<String>, String> {
    if !PAGE_SECRETS.contains(&name.as_str()) {
        return Err("not allowed".into());
    }
    Ok(app.secrets.get(&name))
}

#[tauri::command]
fn secret_set(app: State<App>, name: String, value: Option<String>) -> Result<(), String> {
    if !PAGE_SECRETS.contains(&name.as_str()) {
        return Err("not allowed".into());
    }
    app.secrets.set(&name, value.as_deref())
}

fn load_device(dir: &std::path::Path) -> Device {
    let path = dir.join("device.txt");
    let id = std::fs::read_to_string(&path)
        .ok()
        .map(|text| text.trim().to_owned())
        .filter(|id| {
            !id.is_empty() && id.len() <= 64 && id.chars().all(|c| c.is_ascii_alphanumeric() || c == '-' || c == '_')
        })
        .unwrap_or_else(|| {
            use base64::Engine;
            use rand::RngCore;
            let mut bytes = [0u8; 15];
            rand::thread_rng().fill_bytes(&mut bytes);
            let id = format!("pc-{}", base64::engine::general_purpose::URL_SAFE_NO_PAD.encode(bytes));
            let _ = std::fs::create_dir_all(dir);
            let _ = std::fs::write(&path, &id);
            id
        });
    let name = gethostname::gethostname().to_string_lossy().trim_end_matches(".local").to_owned();
    Device { id, name: if name.is_empty() { "Computer".into() } else { name } }
}

/// Looks at the keyboard and mouse every 30 seconds for as long as the app runs.
fn start_sampler(handle: AppHandle) {
    std::thread::spawn(move || {
        let mut last = Instant::now() - Duration::from_secs(activity::SAMPLE_SECONDS);
        loop {
            let idle = idle::seconds();
            let app = handle.state::<App>();
            *app.idle_known.lock().unwrap() = idle.is_some();
            if let Some(seconds) = idle {
                let since_last = last.elapsed().as_millis() as i64;
                let front = if app.activity.lock().unwrap().apps_on { foreground::app() } else { None };
                let now = now_ms();
                let mut activity = app.activity.lock().unwrap();
                if activity.sample(now, seconds, since_last, front.as_deref()) {
                    let _ = activity.save(&app.activity_path);
                }
                let mut reminded = app.break_reminded.lock().unwrap();
                if activity.break_due(now, *reminded) {
                    *reminded = now;
                    remind_break(&handle, &activity);
                }
            }
            last = Instant::now();
            std::thread::sleep(Duration::from_secs(activity::SAMPLE_SECONDS));
        }
    });
}

/// Shows the break reminder as a system notification.
fn remind_break(handle: &AppHandle, activity: &Activity) {
    use tauri_plugin_notification::NotificationExt;
    let title = if activity.break_title.is_empty() { "Time for a short break" } else { activity.break_title.as_str() };
    let body = if activity.break_body.is_empty() {
        format!(
            "You've been at the computer for over {} minutes. A few minutes away from the screen helps.",
            activity.break_after
        )
    } else {
        activity.break_body.clone()
    };
    let _ = handle.notification().builder().title(title).body(body).show();
}

fn show_main(handle: &AppHandle) {
    if let Some(window) = handle.get_webview_window("main") {
        let _ = window.unminimize();
        let _ = window.show();
        let _ = window.set_focus();
    }
}

fn build_tray(handle: &AppHandle) -> tauri::Result<()> {
    let open = MenuItem::with_id(handle, "open", "Open Sirel", true, None::<&str>)?;
    let pause = MenuItem::with_id(handle, "pause", "Pause for an hour", true, None::<&str>)?;
    let resume = MenuItem::with_id(handle, "resume", "Resume", true, None::<&str>)?;
    let quit = MenuItem::with_id(handle, "quit", "Quit", true, None::<&str>)?;
    let separator = PredefinedMenuItem::separator(handle)?;
    let menu = Menu::with_items(handle, &[&open, &pause, &resume, &separator, &quit])?;
    let mut tray = TrayIconBuilder::with_id("main")
        .tooltip("Sirel")
        .menu(&menu)
        .show_menu_on_left_click(false)
        .on_menu_event(|handle, event| match event.id.as_ref() {
            "open" => show_main(handle),
            "pause" | "resume" => {
                let app = handle.state::<App>();
                let mut activity = app.activity.lock().unwrap();
                activity.paused_until = if event.id.as_ref() == "pause" { now_ms() + 60 * 60_000 } else { 0 };
                let _ = activity.save(&app.activity_path);
                drop(activity);
                let _ = tauri::Emitter::emit(handle, "tracking-changed", ());
            }
            "quit" => handle.exit(0),
            _ => {}
        })
        .on_tray_icon_event(|tray, event| {
            if let TrayIconEvent::Click { button: MouseButton::Left, button_state: MouseButtonState::Up, .. } = event {
                show_main(tray.app_handle());
            }
        });
    if let Some(icon) = handle.default_window_icon() {
        tray = tray.icon(icon.clone());
    }
    tray.build(handle)?;
    Ok(())
}

/// The app's id changed from app.dinpanji.desktop to app.sirel.desktop, and
/// the data folder is named after it. On the first start after the change,
/// move the old folder to the new name so nothing is lost.
fn move_old_data(dir: &std::path::Path) {
    if dir.exists() {
        return;
    }
    let Some(parent) = dir.parent() else { return };
    let old = parent.join("app.dinpanji.desktop");
    if old.is_dir() {
        let _ = std::fs::rename(&old, dir);
    }
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        .plugin(tauri_plugin_autostart::init(
            tauri_plugin_autostart::MacosLauncher::LaunchAgent,
            Some(vec!["--hidden"]),
        ))
        .plugin(tauri_plugin_http::init())
        .plugin(tauri_plugin_notification::init())
        .plugin(tauri_plugin_opener::init())
        .setup(|app| {
            let dir = app.path().app_data_dir()?;
            move_old_data(&dir);
            let activity_path = dir.join("activity.json");
            let activity = Activity::load(&activity_path);
            let _ = activity.save(&activity_path);
            app.manage(App {
                activity: Mutex::new(activity),
                activity_path,
                idle_known: Mutex::new(true),
                secrets: secrets::Secrets::new(dir.clone()),
                http: reqwest::Client::builder().timeout(Duration::from_secs(30)).build()?,
                access: tokio::sync::Mutex::new(None),
                device: load_device(&dir),
                break_reminded: Mutex::new(0),
            });
            build_tray(app.handle())?;
            start_sampler(app.handle().clone());
            // Started with the computer: stay in the tray until the person opens the window.
            if !std::env::args().any(|arg| arg == "--hidden") {
                show_main(app.handle());
            }
            Ok(())
        })
        .on_window_event(|window, event| {
            // Closing the window keeps tracking going; Quit in the tray menu stops it.
            if let WindowEvent::CloseRequested { api, .. } = event {
                let _ = window.hide();
                api.prevent_close();
            }
        })
        .invoke_handler(tauri::generate_handler![
            tracking,
            pause_tracking,
            set_breaks,
            set_apps_on,
            set_watched_apps,
            seen_apps,
            device_info,
            google_configured,
            google_account,
            google_sign_in,
            google_sign_out,
            google_token,
            secret_get,
            secret_set
        ])
        .run(tauri::generate_context!())
        .expect("error while running Sirel");
}

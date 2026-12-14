//! How long the person has been away from the keyboard and mouse.
//!
//! Windows and macOS ask the system directly. Linux has no single answer:
//! GNOME exposes Mutter's idle monitor over D-Bus, KDE the freedesktop
//! screensaver interface, and plain X11 sessions the XScreenSaver extension.

/// Seconds since the last input, or `None` when this computer can't tell us.
pub fn seconds() -> Option<u64> {
    platform::seconds()
}

#[cfg(not(target_os = "linux"))]
mod platform {
    pub fn seconds() -> Option<u64> {
        user_idle::UserIdle::get_time().ok().map(|idle| idle.as_seconds())
    }
}

#[cfg(target_os = "linux")]
mod platform {
    use std::sync::OnceLock;
    use zbus::blocking::Connection;

    fn session() -> Option<&'static Connection> {
        static BUS: OnceLock<Option<Connection>> = OnceLock::new();
        BUS.get_or_init(|| Connection::session().ok()).as_ref()
    }

    fn mutter() -> Option<u64> {
        let reply = session()?
            .call_method(
                Some("org.gnome.Mutter.IdleMonitor"),
                "/org/gnome/Mutter/IdleMonitor/Core",
                Some("org.gnome.Mutter.IdleMonitor"),
                "GetIdletime",
                &(),
            )
            .ok()?;
        let millis: u64 = reply.body().deserialize().ok()?;
        Some(millis / 1000)
    }

    fn screensaver() -> Option<u64> {
        for path in ["/org/freedesktop/ScreenSaver", "/ScreenSaver"] {
            let Ok(reply) = session()?.call_method(
                Some("org.freedesktop.ScreenSaver"),
                path,
                Some("org.freedesktop.ScreenSaver"),
                "GetSessionIdleTime",
                &(),
            ) else {
                continue;
            };
            let Ok(value) = reply.body().deserialize::<u32>() else { continue };
            // KDE answers in milliseconds although the interface says seconds.
            let kde = std::env::var("XDG_CURRENT_DESKTOP").map(|d| d.to_uppercase().contains("KDE")).unwrap_or(false);
            return Some(if kde { u64::from(value) / 1000 } else { u64::from(value) });
        }
        None
    }

    fn x11() -> Option<u64> {
        // Under Wayland, XScreenSaver only sees X programs, so its answer would be wrong.
        let wayland = std::env::var("XDG_SESSION_TYPE").map(|t| t == "wayland").unwrap_or(false);
        if wayland || std::env::var_os("DISPLAY").is_none() {
            return None;
        }
        user_idle::UserIdle::get_time().ok().map(|idle| idle.as_seconds())
    }

    pub fn seconds() -> Option<u64> {
        mutter().or_else(x11).or_else(screensaver)
    }
}

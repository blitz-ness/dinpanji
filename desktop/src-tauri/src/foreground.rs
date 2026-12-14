//! The name of the app in front, used only to count minutes in apps the
//! person marked as work. Windows gives the program's file name, a Mac the
//! app's name and Linux on X11 the window's class, all in lower case. Window
//! titles are never read. Wayland doesn't let apps see each other, so on a
//! Wayland desktop this returns None and only overall use is counted.

/// False where the app in front can't be seen at all (Linux on Wayland).
pub fn supported() -> bool {
    if cfg!(target_os = "linux") {
        std::env::var_os("WAYLAND_DISPLAY").is_none() && std::env::var_os("DISPLAY").is_some()
    } else {
        cfg!(any(target_os = "windows", target_os = "macos"))
    }
}

/// The app in front, lower case, or None when it can't be told.
pub fn app() -> Option<String> {
    let name = platform::app()?;
    let name = name.trim().to_lowercase();
    if name.is_empty() || name.len() > 80 {
        None
    } else {
        Some(name)
    }
}

#[cfg(target_os = "windows")]
mod platform {
    use windows_sys::Win32::Foundation::{CloseHandle, HWND};
    use windows_sys::Win32::System::Threading::{
        OpenProcess, QueryFullProcessImageNameW, PROCESS_NAME_WIN32, PROCESS_QUERY_LIMITED_INFORMATION,
    };
    use windows_sys::Win32::UI::WindowsAndMessaging::{GetForegroundWindow, GetWindowThreadProcessId};

    pub fn app() -> Option<String> {
        unsafe {
            let window: HWND = GetForegroundWindow();
            if window.is_null() {
                return None;
            }
            let mut pid: u32 = 0;
            GetWindowThreadProcessId(window, &mut pid);
            if pid == 0 {
                return None;
            }
            let process = OpenProcess(PROCESS_QUERY_LIMITED_INFORMATION, 0, pid);
            if process.is_null() {
                return None;
            }
            let mut buffer = [0u16; 1024];
            let mut size = buffer.len() as u32;
            let ok = QueryFullProcessImageNameW(process, PROCESS_NAME_WIN32, buffer.as_mut_ptr(), &mut size);
            CloseHandle(process);
            if ok == 0 {
                return None;
            }
            let path = String::from_utf16_lossy(&buffer[..size as usize]);
            let file = path.rsplit(['\\', '/']).next()?;
            Some(file.strip_suffix(".exe").or_else(|| file.strip_suffix(".EXE")).unwrap_or(file).to_string())
        }
    }
}

#[cfg(target_os = "macos")]
mod platform {
    use objc2_app_kit::NSWorkspace;

    pub fn app() -> Option<String> {
        let front = NSWorkspace::sharedWorkspace().frontmostApplication()?;
        Some(front.localizedName()?.to_string())
    }
}

#[cfg(target_os = "linux")]
mod platform {
    use std::ffi::{CStr, CString};
    use std::os::raw::{c_int, c_uchar, c_ulong};
    use std::ptr;
    use x11_dl::xlib::{self, Xlib};

    pub fn app() -> Option<String> {
        // On Wayland, X11 apps can't see native windows, so the answer would be wrong.
        if !super::supported() {
            return None;
        }
        let x = Xlib::open().ok()?;
        unsafe {
            let display = (x.XOpenDisplay)(ptr::null());
            if display.is_null() {
                return None;
            }
            let name = active_class(&x, display);
            (x.XCloseDisplay)(display);
            name
        }
    }

    unsafe fn active_class(x: &Xlib, display: *mut xlib::Display) -> Option<String> {
        let root = (x.XDefaultRootWindow)(display);
        let atom_name = CString::new("_NET_ACTIVE_WINDOW").ok()?;
        let atom = (x.XInternAtom)(display, atom_name.as_ptr(), xlib::True);
        if atom == 0 {
            return None;
        }
        let mut kind: c_ulong = 0;
        let mut format: c_int = 0;
        let mut count: c_ulong = 0;
        let mut after: c_ulong = 0;
        let mut data: *mut c_uchar = ptr::null_mut();
        let status = (x.XGetWindowProperty)(
            display,
            root,
            atom,
            0,
            1,
            xlib::False,
            xlib::XA_WINDOW,
            &mut kind,
            &mut format,
            &mut count,
            &mut after,
            &mut data,
        );
        if status != xlib::Success as c_int || data.is_null() || count == 0 || format != 32 {
            if !data.is_null() {
                (x.XFree)(data.cast());
            }
            return None;
        }
        let window = *(data as *const c_ulong);
        (x.XFree)(data.cast());
        if window == 0 {
            return None;
        }
        let mut hint = xlib::XClassHint { res_name: ptr::null_mut(), res_class: ptr::null_mut() };
        if (x.XGetClassHint)(display, window, &mut hint) == 0 {
            return None;
        }
        let class = if hint.res_class.is_null() {
            None
        } else {
            Some(CStr::from_ptr(hint.res_class).to_string_lossy().into_owned())
        };
        if !hint.res_name.is_null() {
            (x.XFree)(hint.res_name.cast());
        }
        if !hint.res_class.is_null() {
            (x.XFree)(hint.res_class.cast());
        }
        class
    }
}

#[cfg(not(any(target_os = "windows", target_os = "macos", target_os = "linux")))]
mod platform {
    pub fn app() -> Option<String> {
        None
    }
}

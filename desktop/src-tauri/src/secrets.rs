//! Small secrets (the Google refresh token, the sync keyring) live in the
//! system keychain: Keychain on macOS, Credential Manager on Windows, and the
//! Secret Service on Linux. Where Linux has no Secret Service running, they go
//! in a file only this user can read, inside the app's own data folder.

use std::fs;
use std::path::{Path, PathBuf};

const SERVICE: &str = "app.sirel.desktop";
/// The keychain service before the app's id changed to app.sirel. Secrets
/// found only there move to the new service the first time they are read.
const OLD_SERVICE: &str = "app.dinpanji.desktop";

pub struct Secrets {
    fallback_dir: PathBuf,
}

impl Secrets {
    pub fn new(fallback_dir: PathBuf) -> Self {
        Self { fallback_dir }
    }

    fn file(&self, name: &str) -> PathBuf {
        self.fallback_dir.join(format!("{name}.secret"))
    }

    pub fn get(&self, name: &str) -> Option<String> {
        if let Ok(entry) = keyring::Entry::new(SERVICE, name) {
            if let Ok(value) = entry.get_password() {
                return Some(value);
            }
        }
        if let Ok(value) = fs::read_to_string(self.file(name)) {
            return Some(value);
        }
        let old = keyring::Entry::new(OLD_SERVICE, name).ok()?;
        let value = old.get_password().ok()?;
        if self.set(name, Some(&value)).is_ok() {
            let _ = old.delete_credential();
        }
        Some(value)
    }

    pub fn set(&self, name: &str, value: Option<&str>) -> Result<(), String> {
        let keychain = keyring::Entry::new(SERVICE, name).map_err(|e| e.to_string());
        match value {
            Some(value) => {
                if keychain.as_ref().map(|entry| entry.set_password(value).is_ok()).unwrap_or(false) {
                    let _ = fs::remove_file(self.file(name));
                    return Ok(());
                }
                write_private(&self.file(name), value).map_err(|e| e.to_string())
            }
            None => {
                if let Ok(entry) = keychain {
                    let _ = entry.delete_credential();
                }
                let _ = fs::remove_file(self.file(name));
                Ok(())
            }
        }
    }
}

fn write_private(path: &Path, value: &str) -> std::io::Result<()> {
    if let Some(dir) = path.parent() {
        fs::create_dir_all(dir)?;
    }
    #[cfg(unix)]
    {
        use std::io::Write;
        use std::os::unix::fs::OpenOptionsExt;
        let mut file = fs::OpenOptions::new().create(true).write(true).truncate(true).mode(0o600).open(path)?;
        file.write_all(value.as_bytes())
    }
    #[cfg(not(unix))]
    {
        fs::write(path, value)
    }
}

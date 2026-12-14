//! Google sign-in for a desktop app: the system browser opens Google's own
//! page, and Google sends the answer back to a one-time listener on this
//! computer (127.0.0.1). PKCE ties the answer to this sign-in. The app asks
//! only for drive.file, so it can see the files it made and nothing else.

use base64::engine::general_purpose::URL_SAFE_NO_PAD;
use base64::Engine;
use rand::RngCore;
use serde::{Deserialize, Serialize};
use sha2::{Digest, Sha256};
use std::io::{BufRead, BufReader, Write};
use std::net::{TcpListener, TcpStream};
use std::time::{Duration, Instant};

const AUTH: &str = "https://accounts.google.com/o/oauth2/v2/auth";
const TOKEN: &str = "https://oauth2.googleapis.com/token";
const SCOPE: &str = "https://www.googleapis.com/auth/drive.file openid email";
const WAIT: Duration = Duration::from_secs(5 * 60);

/// Set at build time. Google treats a desktop app's secret as public, since
/// it ships inside the app, but still asks for it when tokens are exchanged.
pub fn client() -> Option<(&'static str, &'static str)> {
    let id = option_env!("DINPANJI_GOOGLE_DESKTOP_CLIENT_ID")?;
    let secret = option_env!("DINPANJI_GOOGLE_DESKTOP_CLIENT_SECRET").unwrap_or("");
    if id.trim().is_empty() {
        return None;
    }
    Some((id, secret))
}

/// What is kept in the keychain between runs.
#[derive(Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct Saved {
    pub refresh_token: String,
    pub email: Option<String>,
}

pub struct Access {
    pub token: String,
    pub expires: Instant,
}

#[derive(Deserialize)]
struct TokenReply {
    access_token: String,
    expires_in: u64,
    refresh_token: Option<String>,
    id_token: Option<String>,
}

fn random_text(bytes: usize) -> String {
    let mut buffer = vec![0u8; bytes];
    rand::thread_rng().fill_bytes(&mut buffer);
    URL_SAFE_NO_PAD.encode(buffer)
}

/// The authorisation page to open, and what is needed to finish afterwards.
pub struct Pending {
    pub url: String,
    listener: TcpListener,
    verifier: String,
    state: String,
    redirect: String,
}

pub fn start() -> Result<Pending, String> {
    let (id, _) = client().ok_or("not_configured")?;
    let listener = TcpListener::bind("127.0.0.1:0").map_err(|e| e.to_string())?;
    let port = listener.local_addr().map_err(|e| e.to_string())?.port();
    let redirect = format!("http://127.0.0.1:{port}");
    let verifier = random_text(48);
    let challenge = URL_SAFE_NO_PAD.encode(Sha256::digest(verifier.as_bytes()));
    let state = random_text(16);
    let mut url = url::Url::parse(AUTH).map_err(|e| e.to_string())?;
    url.query_pairs_mut()
        .append_pair("client_id", id)
        .append_pair("redirect_uri", &redirect)
        .append_pair("response_type", "code")
        .append_pair("scope", SCOPE)
        .append_pair("code_challenge", &challenge)
        .append_pair("code_challenge_method", "S256")
        .append_pair("state", &state)
        .append_pair("access_type", "offline")
        .append_pair("prompt", "consent");
    Ok(Pending { url: url.into(), listener, verifier, state, redirect })
}

const DONE_PAGE: &str = "<!doctype html><meta charset=utf-8><title>Dinpanji</title><body style=\"font:16px system-ui;padding:3em;text-align:center\"><h2>You're signed in.</h2><p>You can close this tab and go back to Dinpanji.</p>";
const FAIL_PAGE: &str = "<!doctype html><meta charset=utf-8><title>Dinpanji</title><body style=\"font:16px system-ui;padding:3em;text-align:center\"><h2>Sign-in didn't finish.</h2><p>Go back to Dinpanji and try again.</p>";

fn answer(stream: &mut TcpStream, page: &str) {
    let _ = write!(
        stream,
        "HTTP/1.1 200 OK\r\nContent-Type: text/html; charset=utf-8\r\nContent-Length: {}\r\nConnection: close\r\n\r\n{}",
        page.len(),
        page
    );
}

/// Waits for Google to send the browser back, then swaps the code for tokens.
pub async fn finish(pending: Pending, http: &reqwest::Client) -> Result<(Saved, Access), String> {
    let Pending { listener, verifier, state, redirect, .. } = pending;
    let code = tokio::task::spawn_blocking(move || wait_for_code(listener, &state))
        .await
        .map_err(|e| e.to_string())??;
    let (id, secret) = client().ok_or("not_configured")?;
    let reply: TokenReply = http
        .post(TOKEN)
        .form(&[
            ("grant_type", "authorization_code"),
            ("code", code.as_str()),
            ("code_verifier", verifier.as_str()),
            ("redirect_uri", redirect.as_str()),
            ("client_id", id),
            ("client_secret", secret),
        ])
        .send()
        .await
        .map_err(|e| e.to_string())?
        .error_for_status()
        .map_err(|e| e.to_string())?
        .json()
        .await
        .map_err(|e| e.to_string())?;
    let refresh_token = reply.refresh_token.ok_or("Google sent no refresh token")?;
    let email = reply.id_token.as_deref().and_then(email_of);
    let access = Access { token: reply.access_token, expires: Instant::now() + Duration::from_secs(reply.expires_in) };
    Ok((Saved { refresh_token, email }, access))
}

fn wait_for_code(listener: TcpListener, state: &str) -> Result<String, String> {
    listener.set_nonblocking(true).map_err(|e| e.to_string())?;
    let deadline = Instant::now() + WAIT;
    while Instant::now() < deadline {
        let mut stream = match listener.accept() {
            Ok((stream, _)) => stream,
            Err(e) if e.kind() == std::io::ErrorKind::WouldBlock => {
                std::thread::sleep(Duration::from_millis(200));
                continue;
            }
            Err(e) => return Err(e.to_string()),
        };
        let _ = stream.set_nonblocking(false);
        let _ = stream.set_read_timeout(Some(Duration::from_secs(10)));
        let mut line = String::new();
        if BufReader::new(&stream).read_line(&mut line).is_err() {
            continue;
        }
        // "GET /?state=...&code=... HTTP/1.1"
        let Some(target) = line.split_whitespace().nth(1) else { continue };
        let Ok(url) = url::Url::parse(&format!("http://127.0.0.1{target}")) else { continue };
        let query: std::collections::HashMap<_, _> = url.query_pairs().into_owned().collect();
        if query.get("state").map(String::as_str) != Some(state) {
            // Browsers also ask for /favicon.ico; anything without our state is ignored.
            answer(&mut stream, FAIL_PAGE);
            continue;
        }
        if let Some(code) = query.get("code") {
            answer(&mut stream, DONE_PAGE);
            return Ok(code.clone());
        }
        answer(&mut stream, FAIL_PAGE);
        return Err(query.get("error").cloned().unwrap_or_else(|| "cancelled".into()));
    }
    Err("timed_out".into())
}

/// The id token came straight from Google over TLS, so its email can be read without re-checking the signature.
fn email_of(id_token: &str) -> Option<String> {
    let payload = id_token.split('.').nth(1)?;
    let bytes = URL_SAFE_NO_PAD.decode(payload.trim_end_matches('=')).ok()?;
    let value: serde_json::Value = serde_json::from_slice(&bytes).ok()?;
    value.get("email")?.as_str().map(str::to_owned)
}

pub enum RefreshError {
    /// Google no longer accepts the refresh token; the person has to sign in again.
    SignInNeeded,
    Other(String),
}

pub async fn refresh(saved: &Saved, http: &reqwest::Client) -> Result<Access, RefreshError> {
    let (id, secret) = client().ok_or_else(|| RefreshError::Other("not_configured".into()))?;
    let response = http
        .post(TOKEN)
        .form(&[
            ("grant_type", "refresh_token"),
            ("refresh_token", saved.refresh_token.as_str()),
            ("client_id", id),
            ("client_secret", secret),
        ])
        .send()
        .await
        .map_err(|e| RefreshError::Other(e.to_string()))?;
    let status = response.status().as_u16();
    if status == 400 || status == 401 {
        return Err(RefreshError::SignInNeeded);
    }
    let reply: TokenReply = response
        .error_for_status()
        .map_err(|e| RefreshError::Other(e.to_string()))?
        .json()
        .await
        .map_err(|e| RefreshError::Other(e.to_string()))?;
    Ok(Access { token: reply.access_token, expires: Instant::now() + Duration::from_secs(reply.expires_in) })
}

#[cfg(test)]
mod tests {
    #[test]
    fn reads_email_from_id_token() {
        use base64::Engine;
        let payload = super::URL_SAFE_NO_PAD.encode(br#"{"email":"a@b.c"}"#);
        assert_eq!(super::email_of(&format!("x.{payload}.y")).as_deref(), Some("a@b.c"));
    }
}

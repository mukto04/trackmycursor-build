use std::collections::HashMap;
use std::sync::atomic::{AtomicBool, AtomicU64, Ordering};
use std::sync::{Arc, Mutex};
use std::time::{Duration, Instant};
use tauri::{AppHandle, Emitter, State};
use base64::prelude::*;

#[derive(serde::Serialize, Clone, Default, Debug)]
pub struct ActiveApp {
    pub name: String,
    #[serde(default)]
    pub title: String,
    pub duration: u64,
}

#[derive(serde::Serialize, Clone, Default, Debug)]
pub struct ActivityStats {
    pub keystrokes: u64,
    #[serde(rename = "mouseClicks")]
    pub mouse_clicks: u64,
    #[serde(rename = "activeApps")]
    pub active_apps: Vec<ActiveApp>,
    #[serde(rename = "currentApp")]
    pub current_app: String,
    #[serde(rename = "currentTitle")]
    pub current_title: String,
}

pub struct TrackerState {
    pub is_tracking: Arc<AtomicBool>,
    pub user_id: Arc<Mutex<String>>,
    pub keystrokes: Arc<AtomicU64>,
    pub mouse_clicks: Arc<AtomicU64>,
    pub active_apps: Arc<Mutex<HashMap<(String, String), u64>>>,
    pub current_window: Arc<Mutex<(String, String)>>,
}

impl Default for TrackerState {
    fn default() -> Self {
        Self {
            is_tracking: Arc::new(AtomicBool::new(false)),
            user_id: Arc::new(Mutex::new(String::new())),
            keystrokes: Arc::new(AtomicU64::new(0)),
            mouse_clicks: Arc::new(AtomicU64::new(0)),
            active_apps: Arc::new(Mutex::new(HashMap::new())),
            current_window: Arc::new(Mutex::new((String::new(), String::new()))),
        }
    }
}

// -------------------------------------------------------------
// NATIVE OS HELPERS (WINDOWS & CROSS-PLATFORM)
// -------------------------------------------------------------

#[cfg(target_os = "windows")]
fn get_system_idle_seconds_native() -> u64 {
    use windows_sys::Win32::System::SystemInformation::GetTickCount;
    use windows_sys::Win32::UI::Input::KeyboardAndMouse::{GetLastInputInfo, LASTINPUTINFO};
    unsafe {
        let mut lii = LASTINPUTINFO {
            cbSize: std::mem::size_of::<LASTINPUTINFO>() as u32,
            dwTime: 0,
        };
        if GetLastInputInfo(&mut lii) != 0 {
            let now = GetTickCount();
            let idle_ms = now.saturating_sub(lii.dwTime);
            (idle_ms / 1000) as u64
        } else {
            0
        }
    }
}

#[cfg(target_os = "macos")]
fn get_system_idle_seconds_native() -> u64 {
    // ioreg query on macOS returns HIDIdleTime in nanoseconds
    let output = std::process::Command::new("ioreg")
        .args(["-c", "IOHIDSystem"])
        .output();
    if let Ok(out) = output {
        let text = String::from_utf8_lossy(&out.stdout);
        for line in text.lines() {
            if line.contains("HIDIdleTime") {
                if let Some(val_str) = line.split('=').nth(1) {
                    if let Ok(nanos) = val_str.trim().parse::<u64>() {
                        return nanos / 1_000_000_000;
                    }
                }
            }
        }
    }
    0
}

#[cfg(target_os = "linux")]
fn get_system_idle_seconds_native() -> u64 {
    let output = std::process::Command::new("xprintidle").output();
    if let Ok(out) = output {
        if let Ok(text) = String::from_utf8(out.stdout) {
            if let Ok(ms) = text.trim().parse::<u64>() {
                return ms / 1000;
            }
        }
    }
    0
}

#[cfg(not(any(target_os = "windows", target_os = "macos", target_os = "linux")))]
fn get_system_idle_seconds_native() -> u64 {
    0
}

#[cfg(target_os = "windows")]
fn get_active_app_and_title_native() -> (String, String) {
    use windows_sys::Win32::Foundation::CloseHandle;
    use windows_sys::Win32::System::Threading::{
        OpenProcess, QueryFullProcessImageNameW, PROCESS_QUERY_LIMITED_INFORMATION,
    };
    use windows_sys::Win32::UI::WindowsAndMessaging::{
        GetForegroundWindow, GetWindowThreadProcessId, GetWindowTextW,
    };

    unsafe {
        let hwnd = GetForegroundWindow();
        if hwnd.is_null() {
            return (String::new(), String::new());
        }

        // Window Title
        let mut title_buf = [0u16; 1024];
        let title_len = GetWindowTextW(hwnd, title_buf.as_mut_ptr(), title_buf.len() as i32);
        let title = if title_len > 0 {
            String::from_utf16_lossy(&title_buf[..title_len as usize]).trim().to_string()
        } else {
            String::new()
        };

        let mut pid = 0;
        GetWindowThreadProcessId(hwnd, &mut pid);
        if pid == 0 {
            return (String::new(), title);
        }
        let handle = OpenProcess(PROCESS_QUERY_LIMITED_INFORMATION, 0, pid);
        if handle.is_null() {
            return (String::new(), title);
        }
        let mut buf = [0u16; 1024];
        let mut size = buf.len() as u32;
        let res = QueryFullProcessImageNameW(handle, 0, buf.as_mut_ptr(), &mut size);
        CloseHandle(handle);
        if res != 0 {
            let path_str = String::from_utf16_lossy(&buf[..size as usize]);
            if let Some(filename) = std::path::Path::new(&path_str).file_name() {
                let name = filename.to_string_lossy().to_string();
                let clean = name.trim_end_matches(".exe").to_string();
                remember_app_exe_path(&clean, &path_str);
                return (clean, title);
            }
        }
        (String::new(), title)
    }
}

// ---------------------------------------------------------------------------
// Native application icon extraction (real OS icons, like the taskbar/dock)
// ---------------------------------------------------------------------------
fn app_exe_paths() -> &'static Mutex<HashMap<String, String>> {
    static PATHS: std::sync::OnceLock<Mutex<HashMap<String, String>>> = std::sync::OnceLock::new();
    PATHS.get_or_init(|| Mutex::new(HashMap::new()))
}

fn app_icon_cache() -> &'static Mutex<HashMap<String, Option<String>>> {
    static ICONS: std::sync::OnceLock<Mutex<HashMap<String, Option<String>>>> = std::sync::OnceLock::new();
    ICONS.get_or_init(|| Mutex::new(HashMap::new()))
}

#[allow(dead_code)]
fn remember_app_exe_path(app_name: &str, exe_path: &str) {
    if let Ok(mut map) = app_exe_paths().lock() {
        map.insert(app_name.to_lowercase(), exe_path.to_string());
    }
}

fn rgba_to_png_data_url(width: u32, height: u32, rgba: Vec<u8>) -> Option<String> {
    let img = image::RgbaImage::from_raw(width, height, rgba)?;
    let mut bytes: Vec<u8> = Vec::new();
    image::DynamicImage::ImageRgba8(img)
        .write_to(&mut std::io::Cursor::new(&mut bytes), image::ImageFormat::Png)
        .ok()?;
    Some(format!("data:image/png;base64,{}", BASE64_STANDARD.encode(&bytes)))
}

#[cfg(target_os = "windows")]
fn extract_exe_icon_native(exe_path: &str) -> Option<String> {
    use windows_sys::Win32::Graphics::Gdi::{
        CreateCompatibleDC, DeleteDC, DeleteObject, GetDIBits, BITMAPINFO, BITMAPINFOHEADER, BI_RGB,
        DIB_RGB_COLORS,
    };
    use windows_sys::Win32::UI::WindowsAndMessaging::{DestroyIcon, GetIconInfo, PrivateExtractIconsW, ICONINFO};

    const SIZE: i32 = 64;
    let wide: Vec<u16> = exe_path.encode_utf16().chain(std::iter::once(0)).collect();
    unsafe {
        let mut hicon: windows_sys::Win32::UI::WindowsAndMessaging::HICON = std::ptr::null_mut();
        let mut icon_id: u32 = 0;
        let count = PrivateExtractIconsW(wide.as_ptr(), 0, SIZE, SIZE, &mut hicon, &mut icon_id, 1, 0);
        if count == 0 || count == u32::MAX || hicon.is_null() {
            return None;
        }

        let mut info: ICONINFO = std::mem::zeroed();
        if GetIconInfo(hicon, &mut info) == 0 {
            DestroyIcon(hicon);
            return None;
        }

        let hdc = CreateCompatibleDC(std::ptr::null_mut());
        let mut bmi: BITMAPINFO = std::mem::zeroed();
        bmi.bmiHeader.biSize = std::mem::size_of::<BITMAPINFOHEADER>() as u32;
        bmi.bmiHeader.biWidth = SIZE;
        bmi.bmiHeader.biHeight = -SIZE; // top-down rows
        bmi.bmiHeader.biPlanes = 1;
        bmi.bmiHeader.biBitCount = 32;
        bmi.bmiHeader.biCompression = BI_RGB as _;

        let mut pixels = vec![0u8; (SIZE * SIZE * 4) as usize];
        let mut ok = false;
        if !info.hbmColor.is_null() {
            let lines = GetDIBits(
                hdc,
                info.hbmColor,
                0,
                SIZE as u32,
                pixels.as_mut_ptr() as *mut _,
                &mut bmi,
                DIB_RGB_COLORS,
            );
            ok = lines > 0;
        }

        DeleteDC(hdc);
        if !info.hbmColor.is_null() {
            DeleteObject(info.hbmColor);
        }
        if !info.hbmMask.is_null() {
            DeleteObject(info.hbmMask);
        }
        DestroyIcon(hicon);

        if !ok {
            return None;
        }

        // BGRA -> RGBA; legacy icons without alpha get full opacity
        let has_alpha = pixels.chunks_exact(4).any(|p| p[3] != 0);
        for p in pixels.chunks_exact_mut(4) {
            p.swap(0, 2);
            if !has_alpha {
                p[3] = 255;
            }
        }
        rgba_to_png_data_url(SIZE as u32, SIZE as u32, pixels)
    }
}

#[cfg(target_os = "macos")]
fn extract_exe_icon_native(app_name: &str) -> Option<String> {
    // Resolve the .app bundle path, read its icon file and convert .icns -> PNG with sips
    let script = format!("POSIX path of (path to application \"{}\")", app_name.replace('"', ""));
    let out = std::process::Command::new("osascript").args(["-e", &script]).output().ok()?;
    let app_path = String::from_utf8_lossy(&out.stdout).trim().trim_end_matches('/').to_string();
    if app_path.is_empty() {
        return None;
    }
    let plist = format!("{}/Contents/Info", app_path);
    let icon_out = std::process::Command::new("defaults")
        .args(["read", &plist, "CFBundleIconFile"])
        .output()
        .ok()?;
    let mut icon_file = String::from_utf8_lossy(&icon_out.stdout).trim().to_string();
    if icon_file.is_empty() {
        return None;
    }
    if !icon_file.ends_with(".icns") {
        icon_file.push_str(".icns");
    }
    let icns = format!("{}/Contents/Resources/{}", app_path, icon_file);
    let tmp = std::env::temp_dir().join(format!("tmc_icon_{}.png", app_name.replace(['/', ' '], "_")));
    let status = std::process::Command::new("sips")
        .args(["-s", "format", "png", "-z", "64", "64", &icns, "--out"])
        .arg(&tmp)
        .output()
        .ok()?;
    if !status.status.success() {
        return None;
    }
    let bytes = std::fs::read(&tmp).ok()?;
    let _ = std::fs::remove_file(&tmp);
    Some(format!("data:image/png;base64,{}", BASE64_STANDARD.encode(&bytes)))
}

#[cfg(not(any(target_os = "windows", target_os = "macos")))]
fn extract_exe_icon_native(_app_name: &str) -> Option<String> {
    None
}

fn resolve_app_icon(app_name: &str) -> Option<String> {
    let key = app_name.trim().to_lowercase();
    if key.is_empty() {
        return None;
    }
    if let Ok(cache) = app_icon_cache().lock() {
        if let Some(hit) = cache.get(&key) {
            return hit.clone();
        }
    }

    #[cfg(target_os = "windows")]
    let result = {
        let path = app_exe_paths().lock().ok().and_then(|m| m.get(&key).cloned());
        match path {
            Some(p) => extract_exe_icon_native(&p),
            None => return None, // not seen yet; don't cache a miss so we retry once the path is known
        }
    };
    #[cfg(not(target_os = "windows"))]
    let result = extract_exe_icon_native(app_name.trim());

    if let Ok(mut cache) = app_icon_cache().lock() {
        cache.insert(key, result.clone());
    }
    result
}

#[cfg(target_os = "macos")]
fn get_active_app_and_title_native() -> (String, String) {
    let script = r#"tell application "System Events" to get name of first application process whose frontmost is true"#;
    let output = std::process::Command::new("osascript")
        .args(["-e", script])
        .output();
    if let Ok(out) = output {
        let name = String::from_utf8_lossy(&out.stdout).trim().to_string();
        if !name.is_empty() {
            return (name.clone(), format!("Working in {}", name));
        }
    }
    ("Desktop Workspace".to_string(), String::new())
}

#[cfg(target_os = "linux")]
fn get_active_app_and_title_native() -> (String, String) {
    let title = std::process::Command::new("xdotool")
        .args(["getactivewindow", "getwindowname"])
        .output()
        .ok()
        .map(|o| String::from_utf8_lossy(&o.stdout).trim().to_string())
        .unwrap_or_default();
    let app = std::process::Command::new("xdotool")
        .args(["getactivewindow", "getwindowclassname"])
        .output()
        .ok()
        .map(|o| String::from_utf8_lossy(&o.stdout).trim().to_string())
        .filter(|s| !s.is_empty())
        .unwrap_or_else(|| "Desktop Workspace".to_string());
    (app, title)
}

#[cfg(not(any(target_os = "windows", target_os = "macos", target_os = "linux")))]
fn get_active_app_and_title_native() -> (String, String) {
    ("Desktop Workspace".to_string(), String::new())
}

/// Returns (keyboard_event_count, mouse_event_count) since last call.
/// Uses GetAsyncKeyState toggle-bit polling so each physical key press is
/// counted exactly once per sample, regardless of how long the key is held.
#[cfg(target_os = "windows")]
fn sample_input_events_native(last_cursor: &mut (i32, i32)) -> (u64, u64) {
    use windows_sys::Win32::UI::Input::KeyboardAndMouse::GetAsyncKeyState;
    use windows_sys::Win32::Foundation::POINT;
    use windows_sys::Win32::UI::WindowsAndMessaging::GetCursorPos;

    // VK codes for mouse buttons (will be counted as mouse events, not keystrokes)
    const MOUSE_VKS: &[i32] = &[0x01, 0x02, 0x04]; // LButton, RButton, MButton

    // All VK codes we want to sample
    const ALL_VKS: &[i32] = &[
        0x01, 0x02, 0x04, // Mouse: L/R/M button
        // Keyboard keys
        0x08, 0x09, 0x0D, 0x10, 0x11, 0x12, 0x1B, 0x20,
        0x21, 0x22, 0x23, 0x24, 0x25, 0x26, 0x27, 0x28, 0x2E,
        // 0-9
        0x30, 0x31, 0x32, 0x33, 0x34, 0x35, 0x36, 0x37, 0x38, 0x39,
        // A-Z
        0x41, 0x42, 0x43, 0x44, 0x45, 0x46, 0x47, 0x48, 0x49, 0x4A,
        0x4B, 0x4C, 0x4D, 0x4E, 0x4F, 0x50, 0x51, 0x52, 0x53, 0x54,
        0x55, 0x56, 0x57, 0x58, 0x59, 0x5A,
        // Numpad 0-9
        0x60, 0x61, 0x62, 0x63, 0x64, 0x65, 0x66, 0x67, 0x68, 0x69,
        // F1-F12
        0x70, 0x71, 0x72, 0x73, 0x74, 0x75, 0x76, 0x77, 0x78, 0x79, 0x7A, 0x7B,
        // OEM punctuation
        0xBA, 0xBB, 0xBC, 0xBD, 0xBE, 0xBF, 0xC0, 0xDB, 0xDC, 0xDD, 0xDE,
    ];

    let mut kb_count: u64 = 0;
    let mut mouse_button_count: u64 = 0;
    let mut mouse_moved = false;

    unsafe {
        for &vk in ALL_VKS {
            // Check both high bit (key is currently pressed down) and low bit (pressed since last query)
            let state = GetAsyncKeyState(vk);
            if ((state as u16) & 0x8000) != 0 || (state & 0x0001) != 0 {
                if MOUSE_VKS.contains(&vk) {
                    mouse_button_count += 1;
                } else {
                    kb_count += 1;
                }
            }
        }

        // Track cursor movement as activity signal (not as a click count)
        // This prevents mouse_count from inflating every second just from movement.
        let mut pt = POINT { x: 0, y: 0 };
        if GetCursorPos(&mut pt) != 0 {
            let moved = (pt.x - last_cursor.0).abs() + (pt.y - last_cursor.1).abs() > 4;
            if moved {
                mouse_moved = true;
                last_cursor.0 = pt.x;
                last_cursor.1 = pt.y;
            }
        }
    }

    // mouse_count = actual button clicks + 1 if mouse moved this tick (not cumulative movement)
    let mouse_count = mouse_button_count + if mouse_moved { 1 } else { 0 };

    (kb_count, mouse_count)
}

#[cfg(not(target_os = "windows"))]
fn sample_input_events_native(_last_cursor: &mut (i32, i32)) -> (u64, u64) {
    let idle = get_system_idle_seconds_native();
    if idle < 2 {
        (1, 1)
    } else {
        (0, 0)
    }
}

fn capture_all_screens() -> Vec<String> {
    let screens = match screenshots::Screen::all() {
        Ok(s) => s,
        Err(_) => return Vec::new(),
    };
    if screens.is_empty() { return Vec::new(); }

    let mut results = Vec::new();

    // Sort screens by their horizontal x coordinate so Monitor 1, Monitor 2 are consistently ordered
    let mut sorted_screens = screens;
    sorted_screens.sort_by_key(|s| s.display_info.x);

    // Deduplicate screens by physical display ID so virtual or cloned adapters never double-capture
    let mut seen_ids = std::collections::HashSet::new();
    let mut unique_screens = Vec::new();
    for s in sorted_screens {
        if seen_ids.insert(s.display_info.id) {
            unique_screens.push(s);
        }
    }

    for screen in unique_screens {
        if let Ok(img) = screen.capture() {
            if let Some(rgba) = image::RgbaImage::from_raw(img.width(), img.height(), img.into_raw()) {
                let dynamic = image::DynamicImage::ImageRgba8(rgba);

                // Resize individual screen if wider than 1280px and encode at JPEG quality 60
                // to reduce R2 storage by ~65% while keeping on-screen text crisp.
                let target = if dynamic.width() > 1280 {
                    let new_height = (1280.0 / dynamic.width() as f32 * dynamic.height() as f32) as u32;
                    dynamic.resize_exact(1280, new_height, image::imageops::FilterType::Triangle)
                } else {
                    dynamic
                };

                let mut jpeg_bytes = Vec::new();
                let mut cursor = std::io::Cursor::new(&mut jpeg_bytes);
                let encoder = image::codecs::jpeg::JpegEncoder::new_with_quality(&mut cursor, 60);
                if target.write_with_encoder(encoder).is_ok() {
                    let b64 = BASE64_STANDARD.encode(&jpeg_bytes);
                    results.push(format!("data:image/jpeg;base64,{}", b64));
                }
            }
        }
    }

    results
}

#[allow(dead_code)]
fn capture_primary_screen() -> Option<String> {
    capture_all_screens().into_iter().next()
}

// -------------------------------------------------------------
// TAURI COMMANDS
// -------------------------------------------------------------

mod commands {
    use super::*;

    #[tauri::command]
    pub async fn get_app_icon(app_name: String) -> Option<String> {
        tauri::async_runtime::spawn_blocking(move || resolve_app_icon(&app_name))
            .await
            .ok()
            .flatten()
    }

    #[tauri::command]
    pub fn get_system_idle_time() -> u64 {
        get_system_idle_seconds_native()
    }

    #[tauri::command]
    pub fn get_activity_stats(state: State<'_, TrackerState>) -> ActivityStats {
        let keystrokes = state.keystrokes.swap(0, Ordering::Relaxed);
        let mouse_clicks = state.mouse_clicks.swap(0, Ordering::Relaxed);

        let mut map = state.active_apps.lock().unwrap();
        let active_apps: Vec<ActiveApp> = map
            .drain()
            .map(|((name, title), duration)| ActiveApp { name, title, duration })
            .collect();

        let (current_app, current_title) = state
            .current_window
            .lock()
            .map(|guard| guard.clone())
            .unwrap_or_default();

        ActivityStats {
            keystrokes,
            mouse_clicks,
            active_apps,
            current_app,
            current_title,
        }
    }

    #[tauri::command]
    pub fn start_tracking(
        app: AppHandle,
        state: State<'_, TrackerState>,
        user_id: String,
        screenshot_interval_seconds: Option<u64>,
    ) -> Result<bool, String> {
        if state.is_tracking.load(Ordering::Relaxed) {
            return Ok(true);
        }

        state.is_tracking.store(true, Ordering::Relaxed);
        if let Ok(mut u) = state.user_id.lock() {
            *u = user_id;
        }

        let is_tracking_clone = state.is_tracking.clone();
        let active_apps_clone = state.active_apps.clone();
        let current_window_clone = state.current_window.clone();
        let keystrokes_clone = state.keystrokes.clone();
        let mouse_clicks_clone = state.mouse_clicks.clone();
        let app_handle_clone = app.clone();

        // Configurable interval: 0 means screenshots disabled by company policy
        let interval_arg = screenshot_interval_seconds.unwrap_or(3 * 60);
        let screenshots_enabled = interval_arg > 0;
        let interval_secs = if screenshots_enabled { interval_arg.max(30) } else { 0 };

        // Spawn background tracker worker thread
        std::thread::spawn(move || {
            let mut last_screenshot = Instant::now();
            let mut last_cursor: (i32, i32) = (0, 0);
            let mut tick: u64 = 0;

            // Capture first screenshot immediately on start ONLY if screenshots are enabled
            if screenshots_enabled {
                for b64 in capture_all_screens() {
                    let _ = app_handle_clone.emit("screenshot-captured", b64);
                }
            }

            while is_tracking_clone.load(Ordering::Relaxed) {
                // Poll every 100ms for accurate keystroke & mouse detection.
                // GetAsyncKeyState's toggle-bit resets on each call, so more
                // frequent polling means fewer missed rapid keypresses.
                std::thread::sleep(Duration::from_millis(100));
                tick += 1;

                // Sample input events every 100ms
                let (kb, mc) = sample_input_events_native(&mut last_cursor);
                if kb > 0 {
                    keystrokes_clone.fetch_add(kb, Ordering::Relaxed);
                }
                if mc > 0 {
                    mouse_clicks_clone.fetch_add(mc, Ordering::Relaxed);
                }

                // Track which app/window is active every ~1 second (10 ticks × 100ms)
                if tick % 10 == 0 {
                    let (app_name, window_title) = get_active_app_and_title_native();
                    if !app_name.is_empty() {
                        if let Ok(mut cur) = current_window_clone.lock() {
                            *cur = (app_name.clone(), window_title.clone());
                        }
                        if let Ok(mut map) = active_apps_clone.lock() {
                            let entry = map.entry((app_name, window_title)).or_insert(0);
                            *entry += 1;
                        }
                    }
                }

                // Respect the exact capture interval configured by the company (skipped if disabled)
                if screenshots_enabled && last_screenshot.elapsed() >= Duration::from_secs(interval_secs) {
                    last_screenshot = Instant::now();
                    for b64 in capture_all_screens() {
                        let _ = app_handle_clone.emit("screenshot-captured", b64);
                    }
                }
            }
        });

        Ok(true)
    }

    #[tauri::command]
    pub fn stop_tracking(state: State<'_, TrackerState>) -> Result<bool, String> {
        state.is_tracking.store(false, Ordering::Relaxed);
        Ok(true)
    }

    #[tauri::command]
    pub fn show_notification(app: tauri::AppHandle, title: String, body: String) -> Result<bool, String> {
        use tauri_plugin_notification::NotificationExt;
        let _ = app.notification()
            .builder()
            .title(title)
            .body(body)
            .show();
        Ok(true)
    }

    #[tauri::command]
    pub fn open_browser(url: String) -> Result<bool, String> {
        #[cfg(target_os = "windows")]
        {
            let res = std::process::Command::new("rundll32")
                .args(["url.dll,FileProtocolHandler", &url])
                .spawn();
            if res.is_err() {
                let _ = std::process::Command::new("powershell")
                    .args(["-NoProfile", "-Command", &format!("Start-Process '{}'", url.replace('\'', "''"))])
                    .spawn();
            }
        }
        #[cfg(target_os = "macos")]
        {
            let _ = std::process::Command::new("open")
                .arg(&url)
                .spawn();
        }
        #[cfg(all(not(target_os = "windows"), not(target_os = "macos")))]
        {
            let _ = std::process::Command::new("xdg-open")
                .arg(&url)
                .spawn();
        }
        Ok(true)
    }

    #[tauri::command]
    pub fn restart_app(app: AppHandle) {
        app.restart();
    }

    #[tauri::command]
    pub fn get_autostart(app: AppHandle) -> bool {
        use tauri_plugin_autostart::ManagerExt;
        app.autolaunch().is_enabled().unwrap_or(false)
    }

    #[tauri::command]
    pub fn set_autostart(app: AppHandle, enabled: bool) -> Result<bool, String> {
        use tauri_plugin_autostart::ManagerExt;
        let manager = app.autolaunch();
        if enabled {
            manager.enable().map_err(|e| e.to_string())?;
        } else {
            manager.disable().map_err(|e| e.to_string())?;
        }
        Ok(manager.is_enabled().unwrap_or(enabled))
    }

    #[tauri::command]
    pub fn capture_live_frame() -> Result<Option<String>, String> {
        let screens = screenshots::Screen::all().map_err(|e| e.to_string())?;
        if screens.is_empty() {
            return Ok(None);
        }

        // Sort monitors left-to-right and deduplicate by display ID
        let mut sorted = screens;
        sorted.sort_by_key(|s| s.display_info.x);
        let mut seen = std::collections::HashSet::new();
        let mut unique = Vec::new();
        for s in sorted {
            if seen.insert(s.display_info.id) {
                unique.push(s);
            }
        }

        let per_screen_max_w: u32 = if unique.len() > 1 { 720 } else { 1024 };
        let mut resized_images: Vec<image::RgbaImage> = Vec::new();

        for screen in unique {
            if let Ok(img) = screen.capture() {
                if let Some(rgba) = image::RgbaImage::from_raw(img.width(), img.height(), img.into_raw()) {
                    let dynamic = image::DynamicImage::ImageRgba8(rgba);
                    let target = if dynamic.width() > per_screen_max_w {
                        let new_h = (per_screen_max_w as f32 / dynamic.width() as f32 * dynamic.height() as f32).max(1.0) as u32;
                        dynamic.resize_exact(per_screen_max_w, new_h, image::imageops::FilterType::Triangle)
                    } else {
                        dynamic
                    };
                    resized_images.push(target.to_rgba8());
                }
            }
        }

        if resized_images.is_empty() {
            return Ok(None);
        }

        let final_dynamic = if resized_images.len() == 1 {
            image::DynamicImage::ImageRgba8(resized_images.remove(0))
        } else {
            let divider: u32 = 3;
            let total_w: u32 = resized_images.iter().map(|i| i.width()).sum::<u32>()
                + divider * (resized_images.len() as u32 - 1);
            let max_h: u32 = resized_images.iter().map(|i| i.height()).max().unwrap_or(1);
            let mut canvas = image::RgbaImage::from_pixel(total_w, max_h, image::Rgba([15, 23, 42, 255]));
            let mut x_offset: u32 = 0;
            for (idx, img) in resized_images.iter().enumerate() {
                let y_offset = (max_h.saturating_sub(img.height())) / 2;
                image::imageops::overlay(&mut canvas, img, x_offset as i64, y_offset as i64);
                x_offset += img.width();
                if idx + 1 < resized_images.len() {
                    x_offset += divider;
                }
            }
            image::DynamicImage::ImageRgba8(canvas)
        };

        let mut jpeg_bytes = Vec::new();
        let mut cursor = std::io::Cursor::new(&mut jpeg_bytes);
        let encoder = image::codecs::jpeg::JpegEncoder::new_with_quality(&mut cursor, 42);
        final_dynamic.write_with_encoder(encoder).map_err(|e| e.to_string())?;
        let b64 = BASE64_STANDARD.encode(&jpeg_bytes);
        Ok(Some(format!("data:image/jpeg;base64,{}", b64)))
    }

    #[tauri::command]
    pub fn hide_main_window(app: AppHandle) {
        use tauri::Manager;
        if let Some(w) = app.get_webview_window("main") {
            let _ = w.hide();
        }
    }

    #[tauri::command]
    pub fn update_tray_timer(
        app: AppHandle,
        state: State<'_, TrackerState>,
        is_tracking: bool,
        timer_text: String,
    ) {
        state.is_tracking.store(is_tracking, Ordering::Relaxed);
        if let Some(tray) = app.tray_by_id("main-tray") {
            let title = if is_tracking {
                format!(" {}", timer_text)
            } else {
                String::new()
            };
            let _ = tray.set_title(Some(&title));
            let tooltip = if is_tracking {
                format!("TrackMyCursor — Tracking ({})", timer_text)
            } else {
                "TrackMyCursor — Paused".to_string()
            };
            let _ = tray.set_tooltip(Some(&tooltip));
        }
    }
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        .plugin(tauri_plugin_notification::init())
        .plugin(tauri_plugin_updater::Builder::new().build())
        .plugin(tauri_plugin_autostart::init(
            tauri_plugin_autostart::MacosLauncher::AppleScript,
            None,
        ))
        .manage(TrackerState::default())
        .setup(|app| {
            use tauri::Manager;
            use tauri::menu::{Menu, MenuItem};
            use tauri::tray::{MouseButton, MouseButtonState, TrayIconBuilder, TrayIconEvent};
            use tauri_plugin_autostart::ManagerExt;
            // Always refresh auto-launch path on OS startup in release builds so
            // app updates / binary renames (e.g. app.exe -> TrackMyCursor.exe)
            // never leave a stale startup registry path behind.
            if !cfg!(debug_assertions) {
                let autolaunch = app.autolaunch();
                let _ = autolaunch.enable();
            }

            // System tray / macOS Menu Bar icon with live timer & quick open/quit menu
            if let Ok(open_i) = MenuItem::with_id(app, "open", "Open TrackMyCursor", true, None::<&str>) {
                if let Ok(quit_i) = MenuItem::with_id(app, "quit", "Quit TrackMyCursor", true, None::<&str>) {
                    if let Ok(menu) = Menu::with_items(app, &[&open_i, &quit_i]) {
                        let mut builder = TrayIconBuilder::with_id("main-tray")
                            .menu(&menu)
                            .tooltip("TrackMyCursor")
                            .on_menu_event(|app, event| match event.id.as_ref() {
                                "open" => {
                                    if let Some(w) = app.get_webview_window("main") {
                                        let _ = w.unminimize();
                                        let _ = w.show();
                                        let _ = w.set_focus();
                                    }
                                }
                                "quit" => {
                                    let state = app.state::<TrackerState>();
                                    state.is_tracking.store(false, Ordering::Relaxed);
                                    app.exit(0);
                                }
                                _ => {}
                            })
                            .on_tray_icon_event(|tray, event| {
                                if let TrayIconEvent::Click {
                                    button: MouseButton::Left,
                                    button_state: MouseButtonState::Up,
                                    ..
                                } = event
                                {
                                    let app = tray.app_handle();
                                    if let Some(w) = app.get_webview_window("main") {
                                        let _ = w.unminimize();
                                        let _ = w.show();
                                        let _ = w.set_focus();
                                    }
                                }
                            });
                        if let Some(icon) = app.default_window_icon() {
                            builder = builder.icon(icon.clone());
                        }
                        let _ = builder.build(app);
                    }
                }
            }

            if let Some(window) = app.get_webview_window("main") {
                let _ = window.set_size(tauri::Size::Logical(tauri::LogicalSize { width: 740.0, height: 480.0 }));
                let _ = window.center();
                let _ = window.show();
                let _ = window.set_focus();
            }
            if cfg!(debug_assertions) {
                app.handle().plugin(
                    tauri_plugin_log::Builder::default()
                        .level(log::LevelFilter::Info)
                        .build(),
                )?;
            }
            Ok(())
        })
        .on_window_event(|window, event| {
            if let tauri::WindowEvent::CloseRequested { api, .. } = event {
                use tauri::Manager;
                let state = window.app_handle().state::<TrackerState>();
                if state.is_tracking.load(Ordering::Relaxed) {
                    // Keep tracking silently in the background (System Tray / macOS Menu Bar)
                    api.prevent_close();
                    let _ = window.hide();
                }
            }
        })
        .invoke_handler(tauri::generate_handler![
            commands::get_system_idle_time,
            commands::get_activity_stats,
            commands::get_app_icon,
            commands::start_tracking,
            commands::stop_tracking,
            commands::show_notification,
            commands::open_browser,
            commands::restart_app,
            commands::get_autostart,
            commands::set_autostart,
            commands::capture_live_frame,
            commands::hide_main_window,
            commands::update_tray_timer,
        ])
        .run(tauri::generate_context!())
        .expect("error while running tauri application");
}

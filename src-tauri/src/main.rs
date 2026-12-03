// Prevents additional console window on Windows in release, DO NOT REMOVE!!
#![cfg_attr(not(debug_assertions), windows_subsystem = "windows")]

fn main() {
  // Work around WebKitGTK DMABUF / EGL_BAD_PARAMETER blank-window crash on Linux
  // (common on NVIDIA GPUs and Wayland sessions) before GTK/WebKit initializes.
  #[cfg(target_os = "linux")]
  {
    if std::env::var_os("WEBKIT_DISABLE_DMABUF_RENDERER").is_none() {
      std::env::set_var("WEBKIT_DISABLE_DMABUF_RENDERER", "1");
    }
  }

  app_lib::run();
}

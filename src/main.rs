#![windows_subsystem = "windows"]
use std::{env, path::PathBuf};
use tao::{
    dpi::{LogicalPosition, LogicalSize},
    event::{Event, WindowEvent},
    event_loop::{ControlFlow, EventLoopBuilder},
    window::WindowBuilder,
};
use wry::{Rect, WebContext, WebView, WebViewBuilder};
const HOME: &str = "https://cloud.seaphone.net/index";
const LIMIT: usize = 4;
const BAR: u32 = 64;
fn rect(x: u32, y: u32, w: u32, h: u32) -> Rect {
    Rect {
        position: LogicalPosition::new(x, y).into(),
        size: LogicalSize::new(w, h).into(),
    }
}
fn cell(i: usize, n: usize, w: u32, h: u32) -> (u32, u32, u32, u32) {
    let c = if n == 1 { 1 } else { 2 };
    let r = if n > 2 { 2 } else { 1 };
    let i = i as u32;
    let hh = h.saturating_sub(BAR);
    let x = w * (i % c) / c;
    let y = hh * (i / c) / r;
    (
        x,
        BAR + y,
        w * ((i % c) + 1) / c - x,
        hh * ((i / c) + 1) / r - y,
    )
}
fn lab() -> Result<(), Box<dyn std::error::Error>> {
    let ev = EventLoopBuilder::<()>::with_user_event().build();
    let win = WindowBuilder::new()
        .with_title("SeaDesk | Lab QA lokal")
        .with_inner_size(LogicalSize::new(1050, 780))
        .build(&ev)?;
    let view = WebViewBuilder::new()
        .with_incognito(true)
        .with_html(include_str!("lab.html"))
        .with_navigation_handler(|url| url == "about:blank" || url.starts_with("data:text/html"))
        .build(&win)?;
    ev.run(move |event, _, flow| {
        let _keep = (&view, &win);
        *flow = ControlFlow::Wait;
        if matches!(
            event,
            Event::WindowEvent {
                event: WindowEvent::CloseRequested,
                ..
            }
        ) {
            *flow = ControlFlow::Exit;
        }
    });
}
fn run() -> Result<(), Box<dyn std::error::Error>> {
    if env::args().any(|a| a == "--qa-lab") {
        return lab();
    }
    let smoke = env::args().any(|a| a == "--smoke-test");
    let profile = if smoke {
        env::temp_dir().join(format!("SeaDeskRust-Test-{}", std::process::id()))
    } else {
        PathBuf::from(env::var_os("LOCALAPPDATA").ok_or("LOCALAPPDATA tidak tersedia")?)
            .join("SeaDeskRust")
            .join("WebProfile")
    };
    std::fs::create_dir_all(&profile)?;
    let mut ctx = WebContext::new(Some(profile));
    let ev = EventLoopBuilder::<String>::with_user_event().build();
    let win = WindowBuilder::new()
        .with_title("SeaDesk Rust | SeaPhone")
        .with_inner_size(LogicalSize::new(1200, 820))
        .with_min_inner_size(LogicalSize::new(660, 480))
        .build(&ev)?;
    let proxy = ev.create_proxy();
    let tester = proxy.clone();
    let toolbar = WebViewBuilder::new()
        .with_html(include_str!("toolbar.html"))
        .with_bounds(rect(0, 0, 1200, BAR))
        .with_navigation_handler(|url| url == "about:blank" || url.starts_with("data:text/html"))
        .with_ipc_handler(move |msg| {
            let _ = proxy.send_event(msg.body().clone());
        })
        .build_as_child(&win)?;
    let mut panels: Vec<(u32, WebView)> = Vec::new();
    let mut seq = 0;
    tester.send_event("add".into())?;
    let mut smoke_stage = 0;
    ev.run(move |event, _, flow| {
        *flow = ControlFlow::Wait;
        let mut redraw = false;
        match event {
            Event::WindowEvent {
                event: WindowEvent::CloseRequested,
                ..
            } => {
                *flow = ControlFlow::Exit;
                return;
            }
            Event::WindowEvent {
                event: WindowEvent::Resized(_) | WindowEvent::ScaleFactorChanged { .. },
                ..
            } => redraw = true,
            Event::UserEvent(cmd) => {
                match cmd.as_str() {
                    "ready" => {}
                    "lab" if !smoke => {
                        if let Err(e) = env::current_exe()
                            .and_then(|exe| std::process::Command::new(exe).arg("--qa-lab").spawn())
                        {
                            win.set_title(&format!("Lab gagal: {e}"));
                        }
                    }
                    "external" if !smoke => {
                        let _ = std::process::Command::new("explorer.exe").arg(HOME).spawn();
                    }
                    "add" if panels.len() < LIMIT => {
                        seq += 1;
                        let mut b = WebViewBuilder::new_with_web_context(&mut ctx)
                            .with_bounds(rect(0, BAR, 400, 400));
                        if smoke {
                            let p = tester.clone();
                            let id = seq;
                            b = b
                                .with_html("<title>Offline SeaDesk</title>Test WebView2")
                                .with_on_page_load_handler(move |stage, _| {
                                    if matches!(stage, wry::PageLoadEvent::Finished) {
                                        let _ = p.send_event(format!("loaded:{}", id));
                                    }
                                });
                        } else {
                            b = b
                                .with_initialization_script_for_main_only(
                                    include_str!("files-drop.js"),
                                    true,
                                )
                                .with_url(HOME);
                        }
                        match b.build_as_child(&win) {
                            Ok(view) => panels.push((seq, view)),
                            Err(e) => {
                                win.set_title(&format!("SeaDesk | Panel gagal: {}", e));
                                if smoke {
                                    std::process::exit(2)
                                }
                            }
                        }
                    }
                    s if smoke && s.starts_with("loaded:") => {
                        smoke_stage += 1;
                        if smoke_stage < LIMIT {
                            let _ = tester.send_event("add".into());
                        } else if smoke_stage == LIMIT && panels.len() == LIMIT {
                            let _ = tester.send_event("close:2".into());
                            let _ = tester.send_event("check".into());
                        }
                    }
                    "check" if smoke => {
                        if panels.iter().map(|p| p.0).collect::<Vec<_>>() != vec![1, 3, 4] {
                            std::process::exit(3)
                        }
                        *flow = ControlFlow::Exit;
                        return;
                    }
                    s => {
                        if let Some((op, id)) = s.split_once(':') {
                            if let Ok(id) = id.parse::<u32>() {
                                if let Some(i) = panels.iter().position(|p| p.0 == id) {
                                    match op {
                                        "email" => {
                                            let _ = panels[i]
                                                .1
                                                .load_url("https://cloud.seaphone.net/login-email");
                                        }
                                        "close" => {
                                            panels.remove(i);
                                        }
                                        "home" => {
                                            let _ = panels[i].1.load_url(HOME);
                                        }
                                        "reload" => {
                                            let _ = panels[i].1.reload();
                                        }
                                        _ => {}
                                    }
                                }
                            }
                        }
                    }
                }
                redraw = true;
            }
            _ => {}
        }
        if redraw {
            let sz = win.inner_size().to_logical::<u32>(win.scale_factor());
            if sz.width == 0 || sz.height <= BAR {
                return;
            }
            let _ = toolbar.set_bounds(rect(0, 0, sz.width, BAR));
            for (i, (_, v)) in panels.iter().enumerate() {
                let (x, y, w, h) = cell(i, panels.len(), sz.width, sz.height);
                let _ = v.set_bounds(rect(x, y, w, h));
            }
            let ids = panels.iter().map(|p| p.0).collect::<Vec<_>>();
            let _ = toolbar.evaluate_script(&format!("window.render && window.render({:?})", ids));
        }
    });
}
fn main() {
    if let Err(e) = run() {
        use std::os::windows::ffi::OsStrExt;
        let msg = format!(
            "SeaDesk gagal dibuka. Pastikan Edge WebView2 Runtime terpasang.\n{}",
            e
        );
        let wide = |s: &str| {
            std::ffi::OsStr::new(s)
                .encode_wide()
                .chain(Some(0))
                .collect::<Vec<u16>>()
        };
        #[link(name = "user32")]
        extern "system" {
            fn MessageBoxW(h: isize, t: *const u16, c: *const u16, f: u32) -> i32;
        }
        unsafe {
            MessageBoxW(0, wide(&msg).as_ptr(), wide("SeaDesk Rust").as_ptr(), 16);
        }
        std::process::exit(1)
    }
}
#[cfg(test)]
mod tests {
    use super::*;
    #[test]
    fn one() {
        assert_eq!(cell(0, 1, 800, 664), (0, 64, 800, 600))
    }
    #[test]
    fn four() {
        assert_eq!(cell(3, 4, 801, 665), (400, 364, 401, 301));
    }
    #[test]
    fn two() {
        assert_eq!(cell(1, 2, 801, 500), (400, 64, 401, 436));
    }
}

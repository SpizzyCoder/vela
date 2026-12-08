// SPDX-License-Identifier: GPL-3.0-or-later
// License: GNU GPLv3 or later. See the license file in the project root for more information.

//! Tauri hides and minimizes a window without telling WebView2, so Chromium keeps drawing the
//! page and holds its tiles and caches. When the main window is hidden to the tray or minimized,
//! Vela tells WebView2 (as WebKitGTK already knows) and asks it to use little memory until the
//! window shows again. Quick View, Print and the file dialog are left alone: they draw while
//! hidden so they open with their content.

use std::cell::Cell;

use tauri::{Runtime, Webview};
use webview2_com::Microsoft::Web::WebView2::Win32::{
    ICoreWebView2Controller, ICoreWebView2_19, COREWEBVIEW2_MEMORY_USAGE_TARGET_LEVEL,
    COREWEBVIEW2_MEMORY_USAGE_TARGET_LEVEL_LOW, COREWEBVIEW2_MEMORY_USAGE_TARGET_LEVEL_NORMAL,
};
use webview_com_bindings_core::{Interface, BOOL as WebviewBool};
use windows::Win32::Foundation::{HWND, LPARAM, LRESULT, WPARAM};
use windows::Win32::UI::Shell::{
    DefSubclassProc, GetWindowSubclass, RemoveWindowSubclass, SetWindowSubclass,
};
use windows::Win32::UI::WindowsAndMessaging::{
    IsIconic, IsWindowVisible, WM_NCDESTROY, WM_SHOWWINDOW, WM_WINDOWPOSCHANGED,
};

const SUBCLASS_ID: usize = 0x5645_4c41;

struct Watched {
    controller: ICoreWebView2Controller,
    shown_once: Cell<bool>,
}

/// Runs on every page load of the main window; it is set up only once. Until it is shown first it
/// keeps drawing, so startup has its first frame.
pub fn watch<R: Runtime>(webview: &Webview<R>) {
    if webview.label() != "main" {
        return;
    }
    let Ok(handle) = webview.window().hwnd() else {
        return;
    };
    let raw_hwnd = handle.0 as isize;
    let _ = webview.with_webview(move |platform_webview| unsafe {
        let hwnd = HWND(raw_hwnd as *mut _);
        if GetWindowSubclass(hwnd, Some(subclass_proc), SUBCLASS_ID, None).as_bool() {
            return;
        }
        let watched = Watched {
            controller: platform_webview.controller(),
            shown_once: Cell::new(IsWindowVisible(hwnd).as_bool()),
        };
        if watched.shown_once.get() {
            set_visible(&watched.controller, is_shown(hwnd));
        }
        let data = Box::into_raw(Box::new(watched)) as usize;
        if !SetWindowSubclass(hwnd, Some(subclass_proc), SUBCLASS_ID, data).as_bool() {
            drop(Box::from_raw(data as *mut Watched));
        }
    });
}

unsafe fn is_shown(hwnd: HWND) -> bool {
    IsWindowVisible(hwnd).as_bool() && !IsIconic(hwnd).as_bool()
}

unsafe fn set_visible(controller: &ICoreWebView2Controller, visible: bool) {
    let mut current = WebviewBool::default();
    if controller.IsVisible(&mut current).is_ok() && current.as_bool() == visible {
        return;
    }
    if visible {
        set_memory_level(controller, COREWEBVIEW2_MEMORY_USAGE_TARGET_LEVEL_NORMAL);
        let _ = controller.SetIsVisible(true);
    } else {
        let _ = controller.SetIsVisible(false);
        set_memory_level(controller, COREWEBVIEW2_MEMORY_USAGE_TARGET_LEVEL_LOW);
    }
}

unsafe fn set_memory_level(
    controller: &ICoreWebView2Controller,
    level: COREWEBVIEW2_MEMORY_USAGE_TARGET_LEVEL,
) {
    if let Ok(webview) = controller
        .CoreWebView2()
        .and_then(|core| core.cast::<ICoreWebView2_19>())
    {
        let _ = webview.SetMemoryUsageTargetLevel(level);
    }
}

unsafe extern "system" fn subclass_proc(
    hwnd: HWND,
    message: u32,
    wparam: WPARAM,
    lparam: LPARAM,
    _id: usize,
    data: usize,
) -> LRESULT {
    let watched = data as *mut Watched;
    match message {
        // Sent before the window shows, so Chromium starts drawing early.
        WM_SHOWWINDOW if wparam.0 != 0 && !IsIconic(hwnd).as_bool() => {
            (*watched).shown_once.set(true);
            // An own reference: a nested message may free the boxed one.
            set_visible(&(*watched).controller.clone(), true);
        }
        // Follows every show, hide, minimize and restore, whichever call caused it.
        WM_WINDOWPOSCHANGED => {
            let shown = is_shown(hwnd);
            if shown {
                (*watched).shown_once.set(true);
            }
            if (*watched).shown_once.get() {
                set_visible(&(*watched).controller.clone(), shown);
            }
        }
        WM_NCDESTROY => {
            let _ = RemoveWindowSubclass(hwnd, Some(subclass_proc), SUBCLASS_ID);
            drop(Box::from_raw(watched));
        }
        _ => {}
    }
    DefSubclassProc(hwnd, message, wparam, lparam)
}

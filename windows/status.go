//go:build windows

// windows/status.go - shows whether everything works on the icon near the clock. Built by scripts/build-exe.mjs.
package main

import (
	"encoding/json"
	"io"
	"path/filepath"
	"sync"
	"time"
	"unsafe"
)

type setupStatus struct {
	State string
	Title string
}

var (
	statusLock sync.Mutex
	statusNow  setupStatus
)

func currentStatus() setupStatus {
	statusLock.Lock()
	defer statusLock.Unlock()
	return statusNow
}

func readStatus() setupStatus {
	response, err := localClient.Get(proxyAddress("health"))
	if err != nil {
		return setupStatus{State: "off", Title: "Not running"}
	}
	defer response.Body.Close()
	var health struct{ Setup setupStatus }
	if json.NewDecoder(io.LimitReader(response.Body, 4<<20)).Decode(&health) != nil {
		return setupStatus{}
	}
	return health.Setup
}

func statusIcon(state string, cache map[string]uintptr) uintptr {
	name := map[string]string{"ok": "plaz-ok.ico", "warn": "plaz-warn.ico", "bad": "plaz-bad.ico", "off": "plaz-off.ico"}[state]
	if name == "" {
		name = "plaz.ico"
	}
	if cache[name] == 0 {
		size, _, _ := getSystemMetrics.Call(49)
		cache[name], _, _ = loadImage.Call(0, ptr(text(filepath.Join(installDir, name))), 1, size, size, 0x10)
	}
	return cache[name]
}

func watchStatus() {
	cache := map[string]uintptr{}
	missed := 0
	for {
		time.Sleep(3 * time.Second)
		now := readStatus()
		if now.State == "off" {
			if missed++; missed < 3 {
				continue
			}
		} else {
			missed = 0
		}
		before := currentStatus()
		if now == before || now.State == "checking" && before.State != "" && before.State != "off" {
			continue
		}
		statusLock.Lock()
		statusNow = now
		statusLock.Unlock()
		if icon := statusIcon(now.State, cache); icon != 0 {
			tray.icon = icon
		}
		tip := appName
		if now.Title != "" {
			tip += ": " + now.Title
		}
		setText(tray.tip[:], tip)
		shellNotifyIcon.Call(1, uintptr(unsafe.Pointer(&tray)))
	}
}

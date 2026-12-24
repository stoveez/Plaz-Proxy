//go:build windows

// windows/apps.go - finds open Codex, OpenCode and Claude apps and restarts the ones with a window. Built by scripts/build-exe.mjs.
package main

import (
	"debug/pe"
	"errors"
	"os"
	"path/filepath"
	"regexp"
	"strings"
	"syscall"
	"time"
	"unsafe"
)

type openApp struct {
	App     string `json:"app"`
	Gui     bool   `json:"gui"`
	Started int64  `json:"started"`
	pid     uint32
	path    string
}

type processEntry struct {
	size, usage, pid uint32
	heap             uintptr
	module, threads  uint32
	parent           uint32
	priority         int32
	flags            uint32
	name             [260]uint16
}

var (
	createSnapshot   = kernel32.NewProc("CreateToolhelp32Snapshot")
	firstProcess     = kernel32.NewProc("Process32FirstW")
	nextProcess      = kernel32.NewProc("Process32NextW")
	processImageName = kernel32.NewProc("QueryFullProcessImageNameW")
	storeApp         = regexp.MustCompile(`(?i)^(.*\\WindowsApps\\([^_\\]+)_[^\\]*__([a-z0-9]+))\\`)
	manifestApp      = regexp.MustCompile(`<Application\b[^>]*\bId="([^"]+)"`)
)

const (
	limitedInfo   = 0x1000
	terminate     = 0x0001
	synchronize   = 0x00100000
	subsystemGui  = 2
	stopWait      = 8000
	noPermission  = "Plaz isn’t allowed to restart it. Close it and open it again."
	couldNotStart = "It was closed but could not be opened again. Open it from the Start menu."
)

func hasWindow(path string) bool {
	file, err := pe.Open(path)
	if err != nil {
		lower := strings.ToLower(path)
		return strings.Contains(lower, `\anthropicclaude\`) || strings.Contains(lower, `\windowsapps\claude_`)
	}
	defer file.Close()
	switch header := file.OptionalHeader.(type) {
	case *pe.OptionalHeader64:
		return header.Subsystem == subsystemGui
	case *pe.OptionalHeader32:
		return header.Subsystem == subsystemGui
	}
	return false
}

func processDetails(pid uint32) (string, int64) {
	h, err := syscall.OpenProcess(limitedInfo, false, pid)
	if err != nil {
		return "", 0
	}
	defer syscall.CloseHandle(h)
	buf := make([]uint16, 1024)
	size := uint32(len(buf))
	if ok, _, _ := processImageName.Call(uintptr(h), 0, uintptr(unsafe.Pointer(&buf[0])), uintptr(unsafe.Pointer(&size))); ok == 0 {
		return "", 0
	}
	var created, exited, kernel, user syscall.Filetime
	if syscall.GetProcessTimes(h, &created, &exited, &kernel, &user) != nil {
		return "", 0
	}
	return syscall.UTF16ToString(buf[:size]), created.Nanoseconds() / int64(time.Millisecond)
}

func runningApps() []openApp {
	names := map[string]bool{"codex.exe": true, "opencode.exe": true, "claude.exe": true}
	found := []openApp{}
	snapshot, _, _ := createSnapshot.Call(2, 0)
	if snapshot == 0 || snapshot == ^uintptr(0) {
		return found
	}
	defer syscall.CloseHandle(syscall.Handle(snapshot))
	var entry processEntry
	entry.size = uint32(unsafe.Sizeof(entry))
	for ok, _, _ := firstProcess.Call(snapshot, uintptr(unsafe.Pointer(&entry))); ok != 0; ok, _, _ = nextProcess.Call(snapshot, uintptr(unsafe.Pointer(&entry))) {
		name := strings.ToLower(syscall.UTF16ToString(entry.name[:]))
		if !names[name] {
			continue
		}
		path, started := processDetails(entry.pid)
		if path == "" {
			continue
		}
		app := openApp{App: strings.TrimSuffix(name, ".exe"), Gui: hasWindow(path), Started: started, pid: entry.pid, path: path}
		if app.App == "claude" && app.Gui {
			app.App = "desktop"
		}
		found = append(found, app)
	}
	kept := []openApp{}
	for _, app := range found {
		helper := false
		for _, other := range found {
			helper = helper || (!app.Gui && other.Gui && inside(app.path, filepath.Dir(other.path)))
		}
		if !helper {
			kept = append(kept, app)
		}
	}
	return kept
}

func inside(path, dir string) bool {
	return strings.HasPrefix(strings.ToLower(path), strings.ToLower(dir)+`\`)
}

func launchTarget(path string) string {
	store := storeApp.FindStringSubmatch(path)
	if store == nil {
		return path
	}
	manifest, err := os.ReadFile(filepath.Join(store[1], "AppxManifest.xml"))
	if err != nil {
		return ""
	}
	id := manifestApp.FindSubmatch(manifest)
	if id == nil {
		return ""
	}
	return `shell:AppsFolder\` + store[2] + "_" + store[3] + "!" + string(id[1])
}

func stopProcess(pid uint32) error {
	h, err := syscall.OpenProcess(terminate|synchronize, false, pid)
	if err != nil {
		return err
	}
	defer syscall.CloseHandle(h)
	if err := syscall.TerminateProcess(h, 0); err != nil {
		return err
	}
	_, err = syscall.WaitForSingleObject(h, stopWait)
	return err
}

func restartApp(id string) error {
	var first openApp
	for _, app := range runningApps() {
		if app.App != id || !app.Gui {
			continue
		}
		if first.pid == 0 || app.Started < first.Started {
			first = app
		}
	}
	if first.pid == 0 {
		return errors.New("That app is not open.")
	}
	target := launchTarget(first.path)
	if target == "" {
		return errors.New("Plaz can’t open this app again by itself. Close it and open it again.")
	}
	if err := stopProcess(first.pid); err != nil {
		return errors.New(noPermission)
	}
	time.Sleep(300 * time.Millisecond)
	for _, app := range runningApps() {
		if app.Gui && strings.EqualFold(app.path, first.path) {
			stopProcess(app.pid)
		}
	}
	time.Sleep(700 * time.Millisecond)
	if ok, _, _ := shellExecute.Call(0, ptr(text("open")), ptr(text(target)), 0, 0, 1); ok <= 32 {
		return errors.New(couldNotStart)
	}
	return nil
}

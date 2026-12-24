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
	codexEngine      = regexp.MustCompile(`(?i)\\OpenAI\\Codex\\bin\\`)
	codexPackage     = regexp.MustCompile(`(?i)\\WindowsApps\\OpenAI\.Codex[^\\]*\\`)
)

const (
	limitedInfo   = 0x1000
	terminate     = 0x0001
	synchronize   = 0x00100000
	subsystemGui  = 2
	stopWait      = 5000
	noPermission  = "Plaz isn’t allowed to restart it. Close it and open it again."
	couldNotStart = "It was closed but could not be opened again. Open it from the Start menu."
)

func hasWindow(path string) bool {
	file, err := pe.Open(path)
	if err != nil {
		lower := strings.ToLower(path)
		return strings.HasSuffix(lower, `\chatgpt.exe`) || strings.Contains(lower, `\anthropicclaude\`) || strings.Contains(lower, `\windowsapps\claude_`)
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

func isCodexApp(path string) bool {
	if codexPackage.MatchString(path) {
		return true
	}
	_, err := os.Stat(filepath.Join(filepath.Dir(path), "resources", "codex.exe"))
	return err == nil
}

func allApps() []openApp {
	names := map[string]bool{"codex.exe": true, "chatgpt.exe": true, "opencode.exe": true, "claude.exe": true}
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
		if app.App == "chatgpt" {
			if !isCodexApp(path) {
				continue
			}
			app.App = "codex"
		}
		if app.App == "claude" && app.Gui {
			app.App = "desktop"
		}
		found = append(found, app)
	}
	return found
}

func runningApps() []openApp {
	found := allApps()
	kept := []openApp{}
	for _, app := range found {
		helper := !app.Gui && codexEngine.MatchString(app.path)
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
	name := "App"
	if manifest, err := os.ReadFile(filepath.Join(store[1], "AppxManifest.xml")); err == nil {
		if id := manifestApp.FindSubmatch(manifest); id != nil {
			name = string(id[1])
		}
	}
	return `shell:AppsFolder\` + store[2] + "_" + store[3] + "!" + name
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
	if err := stopProcess(first.pid); err != nil {
		return errors.New(noPermission)
	}
	partOf := func(app openApp) bool {
		return strings.EqualFold(app.path, first.path) || (!app.Gui && inside(app.path, filepath.Dir(first.path))) || (id == "codex" && codexEngine.MatchString(app.path))
	}
	for i := 0; i < 25; i++ {
		left := 0
		for _, app := range allApps() {
			if partOf(app) {
				left++
				stopProcess(app.pid)
			}
		}
		if left == 0 {
			break
		}
		time.Sleep(200 * time.Millisecond)
	}
	for try := 0; try < 2; try++ {
		if ok, _, _ := shellExecute.Call(0, ptr(text("open")), ptr(text(target)), 0, 0, 1); ok <= 32 {
			continue
		}
		for i := 0; i < 25; i++ {
			time.Sleep(200 * time.Millisecond)
			for _, app := range runningApps() {
				if app.App == id && app.Gui {
					return nil
				}
			}
		}
	}
	return errors.New(couldNotStart)
}

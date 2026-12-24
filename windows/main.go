//go:build windows

// windows/main.go - PlazProxy.exe: app window, tray icon and single instance. Built by scripts/build-exe.mjs.
package main

import (
	"bytes"
	"encoding/json"
	"errors"
	"io"
	"net/http"
	"os"
	"os/exec"
	"path/filepath"
	"runtime"
	"strconv"
	"strings"
	"sync"
	"syscall"
	"time"
	"unsafe"
)

const (
	appName       = "Plaz Proxy"
	windowClass   = "PlazProxyTrayWindow"
	msgTray       = 0x8001
	msgOpen       = 0x8002
	msgExit       = 0x8003
	menuOpen      = 1
	menuRestart   = 2
	menuQuit      = 3
	menuFix       = 4
	menuProvider  = 100
	maxProviders  = 60
	createNoWin   = 0x08000000
	errExists     = syscall.Errno(183)
	trayID        = 1
	mbError       = 0x10
	mbTopmost     = 0x40000
	launchTimeout = 90 * time.Second
)

type point struct{ x, y int32 }

type message struct {
	hwnd    uintptr
	message uint32
	wParam  uintptr
	lParam  uintptr
	time    uint32
	pt      point
	private uint32
}

type windowClassEx struct {
	size, style         uint32
	wndProc             uintptr
	clsExtra, wndExtra  int32
	instance, icon      uintptr
	cursor, background  uintptr
	menuName, className *uint16
	iconSm              uintptr
}

type guid struct {
	a    uint32
	b, c uint16
	d    [8]byte
}

type notifyIconData struct {
	size            uint32
	hwnd            uintptr
	id, flags       uint32
	callbackMessage uint32
	icon            uintptr
	tip             [128]uint16
	state           uint32
	stateMask       uint32
	info            [256]uint16
	version         uint32
	infoTitle       [64]uint16
	infoFlags       uint32
	guidItem        guid
	balloonIcon     uintptr
}

var (
	_ [48]byte  = [unsafe.Sizeof(message{})]byte{}
	_ [80]byte  = [unsafe.Sizeof(windowClassEx{})]byte{}
	_ [976]byte = [unsafe.Sizeof(notifyIconData{})]byte{}

	user32   = syscall.NewLazyDLL("user32.dll")
	shell32  = syscall.NewLazyDLL("shell32.dll")
	kernel32 = syscall.NewLazyDLL("kernel32.dll")

	appendMenu        = user32.NewProc("AppendMenuW")
	createPopupMenu   = user32.NewProc("CreatePopupMenu")
	createWindowEx    = user32.NewProc("CreateWindowExW")
	defWindowProc     = user32.NewProc("DefWindowProcW")
	destroyMenu       = user32.NewProc("DestroyMenu")
	dispatchMessage   = user32.NewProc("DispatchMessageW")
	findWindow        = user32.NewProc("FindWindowW")
	getCursorPos      = user32.NewProc("GetCursorPos")
	getMessage        = user32.NewProc("GetMessageW")
	getSystemMetrics  = user32.NewProc("GetSystemMetrics")
	loadIcon          = user32.NewProc("LoadIconW")
	loadImage         = user32.NewProc("LoadImageW")
	messageBox        = user32.NewProc("MessageBoxW")
	postMessage       = user32.NewProc("PostMessageW")
	postQuitMessage   = user32.NewProc("PostQuitMessage")
	registerClassEx   = user32.NewProc("RegisterClassExW")
	registerWindowMsg = user32.NewProc("RegisterWindowMessageW")
	setDPIAware       = user32.NewProc("SetProcessDPIAware")
	setForeground     = user32.NewProc("SetForegroundWindow")
	showWindow        = user32.NewProc("ShowWindow")
	trackPopupMenu    = user32.NewProc("TrackPopupMenu")
	translateMessage  = user32.NewProc("TranslateMessage")
	shellExecute      = shell32.NewProc("ShellExecuteW")
	shellNotifyIcon   = shell32.NewProc("Shell_NotifyIconW")
	createMutex       = kernel32.NewProc("CreateMutexW")

	installDir     string
	tray           notifyIconData
	taskbarCreated uintptr
	busy           sync.Mutex
)

func text(s string) *uint16 {
	p, err := syscall.UTF16PtrFromString(s)
	if err != nil {
		p, _ = syscall.UTF16PtrFromString("")
	}
	return p
}

func ptr(p *uint16) uintptr { return uintptr(unsafe.Pointer(p)) }

func showError(msg string) {
	messageBox.Call(0, ptr(text(msg)), ptr(text(appName)), mbError|mbTopmost)
}

func runLauncher(action string) (string, error) {
	node := filepath.Join(installDir, "runtime", "node.exe")
	if _, err := os.Stat(node); err != nil {
		return "", errors.New("Some Plaz Proxy files are missing. Run Plaz-Proxy-Setup.exe again.")
	}
	cmd := exec.Command(node, filepath.Join(installDir, "launcher.mjs"), action)
	cmd.Dir = installDir
	cmd.SysProcAttr = &syscall.SysProcAttr{HideWindow: true, CreationFlags: createNoWin}
	timer := time.AfterFunc(launchTimeout, func() {
		if cmd.Process != nil {
			cmd.Process.Kill()
		}
	})
	defer timer.Stop()
	cmd.WaitDelay = 2 * time.Second
	out, err := cmd.Output()
	result := strings.TrimSpace(string(out))
	if err != nil && !errors.Is(err, exec.ErrWaitDelay) {
		if result == "" {
			result = "Plaz Proxy could not start. Restart the computer, then try again."
		}
		return "", errors.New(result)
	}
	return result, nil
}

func readRegistry(root syscall.Handle, key string) string {
	var h syscall.Handle
	if syscall.RegOpenKeyEx(root, text(key), 0, syscall.KEY_READ, &h) != nil {
		return ""
	}
	defer syscall.RegCloseKey(h)
	var kind uint32
	buf := make([]uint16, 1024)
	size := uint32(len(buf) * 2)
	if syscall.RegQueryValueEx(h, nil, nil, &kind, (*byte)(unsafe.Pointer(&buf[0])), &size) != nil || kind != syscall.REG_SZ {
		return ""
	}
	return syscall.UTF16ToString(buf)
}

func findBrowser() string {
	var found []string
	for _, name := range []string{"msedge.exe", "chrome.exe"} {
		for _, root := range []syscall.Handle{syscall.HKEY_LOCAL_MACHINE, syscall.HKEY_CURRENT_USER} {
			found = append(found, readRegistry(root, `SOFTWARE\Microsoft\Windows\CurrentVersion\App Paths\`+name))
		}
		if name == "msedge.exe" {
			for _, env := range []string{"ProgramFiles(x86)", "ProgramFiles"} {
				found = append(found, filepath.Join(os.Getenv(env), `Microsoft\Edge\Application\msedge.exe`))
			}
		}
	}
	for _, path := range found {
		path = strings.Trim(path, `"`)
		if path == "" || !filepath.IsAbs(path) {
			continue
		}
		if info, err := os.Stat(path); err == nil && !info.IsDir() {
			return path
		}
	}
	return ""
}

func openWindow(url string) {
	if hwnd, _, _ := findWindow.Call(ptr(text("Chrome_WidgetWin_1")), ptr(text(appName))); hwnd != 0 {
		showWindow.Call(hwnd, 9)
		setForeground.Call(hwnd)
		return
	}
	if browser := findBrowser(); browser != "" {
		profile := filepath.Join(os.Getenv("LOCALAPPDATA"), "PlazProxy", "window")
		cmd := exec.Command(browser, "--app="+url, "--user-data-dir="+profile, "--window-size=1280,860", "--no-first-run", "--no-default-browser-check", "--disable-extensions", "--disable-sync")
		if cmd.Start() == nil {
			cmd.Process.Release()
			return
		}
	}
	shellExecute.Call(0, ptr(text("open")), ptr(text(url)), 0, 0, 1)
}

func closeWindow() {
	find := func() uintptr {
		hwnd, _, _ := findWindow.Call(ptr(text("Chrome_WidgetWin_1")), ptr(text(appName)))
		return hwnd
	}
	for i := 0; i < 30; i++ {
		hwnd := find()
		if hwnd == 0 {
			return
		}
		if i%10 == 0 {
			postMessage.Call(hwnd, 0x0010, 0, 0)
		}
		time.Sleep(100 * time.Millisecond)
	}
}

func startAndOpen(show bool) {
	if !busy.TryLock() {
		return
	}
	defer busy.Unlock()
	url, err := runLauncher("--start")
	if err != nil {
		showError(err.Error())
		return
	}
	if show {
		openWindow(url)
	}
}

func restart() {
	if !busy.TryLock() {
		return
	}
	_, err := runLauncher("--stop")
	busy.Unlock()
	if err != nil {
		showError(err.Error())
		return
	}
	startAndOpen(false)
}

func quit(hwnd uintptr) {
	busy.Lock()
	_, err := runLauncher("--stop")
	busy.Unlock()
	if err != nil {
		showError(err.Error())
	}
	postMessage.Call(hwnd, msgExit, 0, 0)
}

type provider struct {
	Name   string
	Active bool
	Backup bool
}

var localClient = &http.Client{Timeout: 900 * time.Millisecond, Transport: &http.Transport{Proxy: nil}}

func proxyAddress(path string) string {
	var config struct{ Port int }
	if data, err := os.ReadFile(filepath.Join(installDir, "config.json")); err == nil {
		json.Unmarshal(bytes.TrimPrefix(data, []byte("\xef\xbb\xbf")), &config)
	}
	if config.Port < 1 || config.Port > 65535 {
		config.Port = 8787
	}
	return "http://127.0.0.1:" + strconv.Itoa(config.Port) + "/__chatflowai/" + path
}

func listProviders() ([]provider, string) {
	response, err := localClient.Get(proxyAddress("providers"))
	if err != nil {
		return nil, ""
	}
	defer response.Body.Close()
	var info struct {
		Modes   []provider
		Sharing string
	}
	if response.StatusCode != 200 || json.NewDecoder(io.LimitReader(response.Body, 4<<20)).Decode(&info) != nil {
		return nil, ""
	}
	if len(info.Modes) > maxProviders {
		info.Modes = info.Modes[:maxProviders]
	}
	return info.Modes, info.Sharing
}

func useProvider(name string) {
	body, _ := json.Marshal(map[string]string{"name": name})
	response, err := localClient.Post(proxyAddress("mode"), "application/json", bytes.NewReader(body))
	if err != nil || response.StatusCode != 200 {
		showAlert("Could not switch provider", "Open Plaz Proxy and switch it there.")
	} else {
		showAlert("Now using "+name, "Connected apps use it from their next message.")
	}
	if response != nil {
		response.Body.Close()
	}
}

func addProviderMenu(menu uintptr, providers []provider, sharing string) {
	if len(providers) == 0 {
		return
	}
	submenu, _, _ := createPopupMenu.Call()
	if submenu == 0 {
		return
	}
	title := "Provider"
	sharers := 0
	for i, p := range providers {
		flags := uintptr(0)
		if p.Active {
			flags = 0x8
			title = "Provider: " + p.Name
		}
		if p.Active || p.Backup {
			sharers++
		}
		appendMenu.Call(submenu, flags, menuProvider+uintptr(i), ptr(text(strings.ReplaceAll(p.Name, "&", "&&"))))
	}
	if sharing != "" && sharing != "off" && sharers > 1 {
		appendMenu.Call(submenu, 0x800, 0, 0)
		appendMenu.Call(submenu, 0x1, 0, ptr(text("Sharing the load between "+strconv.Itoa(sharers))))
	}
	appendMenu.Call(menu, 0x10, submenu, ptr(text(strings.ReplaceAll(title, "&", "&&"))))
}

func showMenu(hwnd uintptr) {
	providers, sharing := listProviders()
	menu, _, _ := createPopupMenu.Call()
	if menu == 0 {
		return
	}
	defer destroyMenu.Call(menu)
	if now := currentStatus(); now.State == "bad" || now.State == "warn" {
		appendMenu.Call(menu, 0, menuFix, ptr(text(strings.ReplaceAll(now.Title, "&", "&&"))))
		appendMenu.Call(menu, 0x800, 0, 0)
	} else if now.State == "ok" {
		appendMenu.Call(menu, 0x1, 0, ptr(text(now.Title)))
		appendMenu.Call(menu, 0x800, 0, 0)
	}
	appendMenu.Call(menu, 0, menuOpen, ptr(text("Open Plaz Proxy")))
	addProviderMenu(menu, providers, sharing)
	appendMenu.Call(menu, 0, menuRestart, ptr(text("Restart proxy")))
	appendMenu.Call(menu, 0x800, 0, 0)
	appendMenu.Call(menu, 0, menuQuit, ptr(text("Quit")))
	var p point
	getCursorPos.Call(uintptr(unsafe.Pointer(&p)))
	setForeground.Call(hwnd)
	choice, _, _ := trackPopupMenu.Call(menu, 0x0100|0x0002, uintptr(p.x), uintptr(p.y), 0, hwnd, 0)
	if i := int(choice) - menuProvider; i >= 0 && i < len(providers) {
		if !providers[i].Active {
			go useProvider(providers[i].Name)
		}
		return
	}
	switch choice {
	case menuOpen, menuFix:
		go startAndOpen(true)
	case menuRestart:
		go restart()
	case menuQuit:
		go quit(hwnd)
	}
}

func windowProc(hwnd, msg, wParam, lParam uintptr) uintptr {
	switch {
	case msg == msgTray:
		switch lParam & 0xffff {
		case 0x0202, 0x0405:
			go startAndOpen(true)
		case 0x0205:
			showMenu(hwnd)
		}
		return 0
	case msg == msgOpen:
		go startAndOpen(true)
		return 0
	case msg == msgExit:
		shellNotifyIcon.Call(2, uintptr(unsafe.Pointer(&tray)))
		postQuitMessage.Call(0)
		return 0
	case taskbarCreated != 0 && msg == taskbarCreated:
		shellNotifyIcon.Call(0, uintptr(unsafe.Pointer(&tray)))
		return 0
	}
	r, _, _ := defWindowProc.Call(hwnd, msg, wParam, lParam)
	return r
}

func createTray() (uintptr, error) {
	class := text(windowClass)
	wc := windowClassEx{wndProc: syscall.NewCallback(windowProc), className: class}
	wc.size = uint32(unsafe.Sizeof(wc))
	if atom, _, err := registerClassEx.Call(uintptr(unsafe.Pointer(&wc))); atom == 0 {
		return 0, err
	}
	taskbarCreated, _, _ = registerWindowMsg.Call(ptr(text("TaskbarCreated")))
	hwnd, _, err := createWindowEx.Call(0, ptr(class), ptr(text(appName)), 0, 0, 0, 0, 0, 0, 0, 0, 0)
	if hwnd == 0 {
		return 0, err
	}
	icon, _, _ := loadImage.Call(0, ptr(text(filepath.Join(installDir, "plaz.ico"))), 1, 0, 0, 0x10|0x40)
	if icon == 0 {
		icon, _, _ = loadIcon.Call(0, 32512)
	}
	tray = notifyIconData{hwnd: hwnd, id: trayID, flags: 1 | 2 | 4, callbackMessage: msgTray, icon: icon}
	tray.size = uint32(unsafe.Sizeof(tray))
	copy(tray.tip[:], syscall.StringToUTF16(appName))
	shellNotifyIcon.Call(0, uintptr(unsafe.Pointer(&tray)))
	return hwnd, nil
}

func setText(dst []uint16, value string) {
	encoded := syscall.StringToUTF16(value)
	if len(encoded) > len(dst) {
		encoded = append(encoded[:len(dst)-1:len(dst)-1], 0)
	}
	copy(dst, encoded)
}

func showAlert(title, body string) {
	note := tray
	note.flags = 0x10
	note.infoFlags = 4 | 0x80
	note.balloonIcon = tray.icon
	setText(note.infoTitle[:], title)
	setText(note.info[:], body)
	shellNotifyIcon.Call(1, uintptr(unsafe.Pointer(&note)))
}

func watchAlerts() {
	file := filepath.Join(installDir, "proxy-alerts.jsonl")
	var offset int64
	if info, err := os.Stat(file); err == nil {
		offset = info.Size()
	}
	for {
		time.Sleep(1500 * time.Millisecond)
		info, err := os.Stat(file)
		if err != nil {
			offset = 0
			continue
		}
		if info.Size() < offset {
			offset = 0
		}
		if info.Size() == offset {
			continue
		}
		handle, err := os.Open(file)
		if err != nil {
			continue
		}
		data, err := io.ReadAll(io.NewSectionReader(handle, offset, info.Size()-offset))
		handle.Close()
		end := bytes.LastIndexByte(data, '\n')
		if err != nil || end < 0 {
			continue
		}
		offset += int64(end + 1)
		for _, line := range bytes.Split(data[:end], []byte("\n")) {
			var alert struct{ Title, Text string }
			if json.Unmarshal(line, &alert) == nil && alert.Title != "" {
				showAlert(alert.Title, alert.Text)
				time.Sleep(6 * time.Second)
			}
		}
	}
}

func runningWindow() uintptr {
	hwnd, _, _ := findWindow.Call(ptr(text(windowClass)), 0)
	return hwnd
}

func stopEverything() {
	if hwnd := runningWindow(); hwnd != 0 {
		postMessage.Call(hwnd, msgExit, 0, 0)
		for i := 0; i < 50 && runningWindow() != 0; i++ {
			time.Sleep(100 * time.Millisecond)
		}
	}
	if _, err := runLauncher("--stop"); err != nil {
		os.Exit(1)
	}
}

func main() {
	runtime.LockOSThread()
	exe, err := os.Executable()
	if err != nil {
		showError("Plaz Proxy could not find its own folder. Run Plaz-Proxy-Setup.exe again.")
		return
	}
	installDir = filepath.Dir(exe)
	action := ""
	if len(os.Args) > 1 {
		action = os.Args[1]
	}
	if action == "--stop" {
		stopEverything()
		return
	}
	if action == "--running-apps" {
		json.NewEncoder(os.Stdout).Encode(runningApps())
		return
	}
	if action == "--restart-app" && len(os.Args) > 2 {
		if err := restartApp(os.Args[2]); err != nil {
			os.Stdout.WriteString(err.Error())
			os.Exit(1)
		}
		return
	}
	background := action == "--background"

	mutex, _, lastErr := createMutex.Call(0, 0, ptr(text(`Local\PlazProxyApp`)))
	if mutex != 0 && lastErr == errExists {
		for i := 0; i < 50 && !background; i++ {
			if hwnd := runningWindow(); hwnd != 0 {
				postMessage.Call(hwnd, msgOpen, 0, 0)
				return
			}
			time.Sleep(100 * time.Millisecond)
		}
		return
	}

	setDPIAware.Call()
	if _, err := createTray(); err != nil {
		showError("Plaz Proxy could not add its tray icon: " + err.Error())
		return
	}
	go watchAlerts()
	go watchStatus()
	go func() {
		if action == "--updated" {
			closeWindow()
		}
		startAndOpen(!background)
	}()

	var m message
	for {
		r, _, _ := getMessage.Call(uintptr(unsafe.Pointer(&m)), 0, 0, 0)
		if int32(r) <= 0 {
			return
		}
		translateMessage.Call(uintptr(unsafe.Pointer(&m)))
		dispatchMessage.Call(uintptr(unsafe.Pointer(&m)))
	}
}

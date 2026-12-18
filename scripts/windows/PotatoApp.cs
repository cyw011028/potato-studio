using System;
using System.Diagnostics;
using System.Drawing;
using System.IO;
using System.Net.NetworkInformation;
using System.Runtime.InteropServices;
using System.Threading.Tasks;
using System.Windows.Forms;
using Microsoft.Web.WebView2.Core;
using Microsoft.Web.WebView2.WinForms;

static class NativeWin {
    [DllImport("user32.dll")] public static extern bool SetProcessDPIAware();
    [DllImport("user32.dll")] public static extern bool SetProcessDpiAwarenessContext(IntPtr dpiContext);
    [DllImport("user32.dll", CharSet = CharSet.Unicode)]
    public static extern IntPtr LoadImage(IntPtr hInst, string name, uint type, int cx, int cy, uint fuLoad);
    [DllImport("user32.dll")] public static extern IntPtr SendMessage(IntPtr hWnd, uint msg, IntPtr wParam, IntPtr lParam);
    [DllImport("user32.dll")] public static extern int GetSystemMetrics(int nIndex);
    [DllImport("user32.dll")] public static extern bool SetForegroundWindow(IntPtr hWnd);
    [DllImport("user32.dll")] public static extern bool ShowWindow(IntPtr hWnd, int nCmdShow);
}

class PotatoMainForm : Form {
    private readonly WebView2 webView;
    private readonly string url;
    private readonly string userDataDir;
    private readonly string icoPath;
    private IntPtr hBig = IntPtr.Zero;
    private IntPtr hSm = IntPtr.Zero;

    public PotatoMainForm(string url, string userDataDir, string icoPath) {
        this.url = url;
        this.userDataDir = userDataDir;
        this.icoPath = icoPath;

        this.Text = "Potato Studio";
        this.Width = 1440;
        this.Height = 920;
        this.MinimumSize = new Size(1024, 680);
        this.StartPosition = FormStartPosition.CenterScreen;
        this.BackColor = Color.FromArgb(17, 17, 19);

        try {
            if (File.Exists(icoPath)) {
                this.Icon = new Icon(icoPath);
            } else {
                this.Icon = Icon.ExtractAssociatedIcon(Application.ExecutablePath);
            }
        } catch { }

        this.webView = new WebView2 { Dock = DockStyle.Fill };
        this.Controls.Add(this.webView);
        this.Shown += async (s, e) => {
            ApplyNativeTaskbarIcon();
            await InitWebViewAsync();
        };
    }

    private void ApplyNativeTaskbarIcon() {
        try {
            if (!File.Exists(icoPath)) return;
            int bigW = Math.Max(16, NativeWin.GetSystemMetrics(11));
            int bigH = Math.Max(16, NativeWin.GetSystemMetrics(12));
            int smW = Math.Max(16, NativeWin.GetSystemMetrics(49));
            int smH = Math.Max(16, NativeWin.GetSystemMetrics(50));
            hBig = NativeWin.LoadImage(IntPtr.Zero, icoPath, 1, bigW, bigH, 0x0010);
            hSm = NativeWin.LoadImage(IntPtr.Zero, icoPath, 1, smW, smH, 0x0010);
            if (hBig != IntPtr.Zero) NativeWin.SendMessage(this.Handle, 0x0080, (IntPtr)1, hBig);
            if (hSm != IntPtr.Zero) NativeWin.SendMessage(this.Handle, 0x0080, (IntPtr)0, hSm);
        } catch { }
    }

    private async Task InitWebViewAsync() {
        try {
            Directory.CreateDirectory(userDataDir);
            CoreWebView2Environment env;
            bool needFallback = false;
            try {
                env = await CoreWebView2Environment.CreateAsync(null, userDataDir);
                await webView.EnsureCoreWebView2Async(env);
            } catch (COMException comEx) {
                if ((uint)comEx.ErrorCode != 0x800700AA) throw;
                needFallback = true;
            }
            if (needFallback) {
                string fallbackDir = userDataDir + "-" + Process.GetCurrentProcess().Id;
                Directory.CreateDirectory(fallbackDir);
                env = await CoreWebView2Environment.CreateAsync(null, fallbackDir);
                await webView.EnsureCoreWebView2Async(env);
            }
            webView.CoreWebView2.Settings.AreDefaultContextMenusEnabled = true;
            webView.CoreWebView2.Settings.AreDevToolsEnabled = true;
            webView.CoreWebView2.Settings.IsStatusBarEnabled = false;
            webView.CoreWebView2.NewWindowRequested += (s, args) => {
                try {
                    string target = args.Uri ?? "";
                    if (target.StartsWith("http://127.0.0.1:3100") || target.StartsWith("http://localhost:3100")) {
                        args.Handled = true;
                        webView.CoreWebView2.Navigate(target);
                    } else if (target.StartsWith("http://") || target.StartsWith("https://")) {
                        args.Handled = true;
                        Process.Start(new ProcessStartInfo(target) { UseShellExecute = true });
                    }
                } catch { }
            };
            webView.Source = new Uri(url);
        } catch (Exception ex) {
            MessageBox.Show("Potato Studio 桌面视图初始化失败：" + ex.Message, "Potato Studio", MessageBoxButtons.OK, MessageBoxIcon.Error);
        }
    }
}

static class Program {
    private static bool IsPortListening(int port) {
        try {
            foreach (var ep in IPGlobalProperties.GetIPGlobalProperties().GetActiveTcpListeners()) {
                if (ep.Port == port) return true;
            }
        } catch { }
        return false;
    }

    private static string ResolveStartScript(string root) {
        string a = Path.Combine(root, "scripts", "windows", "start-windows.ps1");
        if (File.Exists(a)) return a;
        string b = Path.Combine(root, "scripts", "start-windows.ps1");
        if (File.Exists(b)) return b;
        return "";
    }

    private static void EnsureBackendStarted(string root) {
        if (IsPortListening(3100)) return;
        string ps1 = ResolveStartScript(root);
        if (string.IsNullOrEmpty(ps1)) return;
        var psi = new ProcessStartInfo {
            FileName = "powershell.exe",
            Arguments = "-NoProfile -ExecutionPolicy Bypass -File \"" + ps1 + "\" -NoBrowser",
            WorkingDirectory = root,
            UseShellExecute = true,
            WindowStyle = ProcessWindowStyle.Minimized
        };
        var p = Process.Start(psi);
        if (p != null) {
            for (int i = 0; i < 90; i++) {
                if (IsPortListening(3100)) break;
                if (p.HasExited) break;
                System.Threading.Thread.Sleep(500);
            }
        }
    }

    [STAThread]
    static void Main(string[] args) {
        try {
            if (!NativeWin.SetProcessDpiAwarenessContext((IntPtr)(-4))) {
                NativeWin.SetProcessDPIAware();
            }
        } catch {
            try { NativeWin.SetProcessDPIAware(); } catch { }
        }
        Application.EnableVisualStyles();
        Application.SetCompatibleTextRenderingDefault(false);

        string exeDir = AppDomain.CurrentDomain.BaseDirectory.TrimEnd('\\');
        string root = exeDir;
        if (string.IsNullOrEmpty(ResolveStartScript(root))) {
            DirectoryInfo parent = Directory.GetParent(exeDir);
            if (parent != null && !string.IsNullOrEmpty(ResolveStartScript(parent.FullName))) {
                root = parent.FullName;
            }
        }
        string url = (args.Length > 0 && args[0].StartsWith("http")) ? args[0] : "http://127.0.0.1:3100";
        string ico = Path.Combine(root, "branding", "potato-desktop.ico");
        string dataDir = Path.Combine(root, "data", "webview2-profile");

        bool isFirst;
        using (var singleMutex = new System.Threading.Mutex(true, "Local\\PotatoStudioDesktopSingleInstance", out isFirst)) {
            if (!isFirst) {
                try {
                    foreach (var proc in Process.GetProcessesByName(Process.GetCurrentProcess().ProcessName)) {
                        if (proc.Id != Process.GetCurrentProcess().Id && proc.MainWindowHandle != IntPtr.Zero) {
                            NativeWin.ShowWindow(proc.MainWindowHandle, 9);
                            NativeWin.SetForegroundWindow(proc.MainWindowHandle);
                            return;
                        }
                    }
                } catch { }
            }
            EnsureBackendStarted(root);
            Application.Run(new PotatoMainForm(url, dataDir, ico));
        }
    }
}

using System.Diagnostics;
using System.Runtime.InteropServices;
using Microsoft.Web.WebView2.Core;
using Microsoft.Web.WebView2.WinForms;

internal static class Program
{
    [STAThread]
    private static void Main()
    {
        using var instance = new Mutex(true, @"Local\KittyLegendDevelopmentWindow", out var isFirst);
        if (!isFirst) return;
        ApplicationConfiguration.Initialize();
        using var window = new KittyWindow();
        Application.Run(window);
    }
}

/// <summary>
/// 本地测试窗口. 通过标准输入管道通知子进程退出, 不影响其他开发服务.
/// </summary>
internal sealed class KittyWindow : Form
{
    private const int PinCommand = 0x1010;
    private const int SystemCommand = 0x0112;
    private readonly WebView2 browser = new() { Dock = DockStyle.Fill, DefaultBackgroundColor = Color.Black };
    private readonly Process server = new();
    private bool isStarted;
    private bool isClosing;

    [DllImport("user32.dll")]
    private static extern IntPtr GetSystemMenu(IntPtr window, bool reset);

    [DllImport("user32.dll", CharSet = CharSet.Unicode)]
    private static extern bool AppendMenu(IntPtr menu, uint flags, nuint id, string label);

    [DllImport("user32.dll")]
    private static extern uint CheckMenuItem(IntPtr menu, uint id, uint flags);

    internal KittyWindow()
    {
        Text = "Kitty - 启动中";
        Icon = System.Drawing.Icon.ExtractAssociatedIcon(Application.ExecutablePath);
        BackColor = Color.Black;
        StartPosition = FormStartPosition.CenterScreen;
        ClientSize = LogicalToDeviceUnits(new Size(420, 800));
        MinimumSize = SizeFromClientSize(LogicalToDeviceUnits(new Size(320, 420)));
        Height = Math.Min(Height, Screen.FromControl(this).WorkingArea.Height);
        Controls.Add(browser);
        AppendMenu(GetSystemMenu(Handle, false), 0, PinCommand, "窗口置顶");
        Shown += StartAsync;
    }

    protected override void WndProc(ref Message message)
    {
        if (message.Msg == SystemCommand && message.WParam == PinCommand)
        {
            TopMost = !TopMost;
            CheckMenuItem(GetSystemMenu(Handle, false), PinCommand, TopMost ? 8u : 0u);
            Text = TopMost ? "Kitty - 已置顶" : "Kitty";
            return;
        }
        base.WndProc(ref message);
    }

    private async void StartAsync(object? sender, EventArgs args)
    {
        try
        {
            var root = Path.GetFullPath(Path.Combine(AppContext.BaseDirectory, "..", ".."));
            server.StartInfo = new ProcessStartInfo("node", "--import tsx tools/desktop/server.ts")
            {
                WorkingDirectory = root,
                CreateNoWindow = true,
                UseShellExecute = false,
                RedirectStandardInput = true,
                RedirectStandardOutput = true,
                RedirectStandardError = true
            };
            server.Start();
            isStarted = true;
            var errors = server.StandardError.ReadToEndAsync();
            var address = await server.StandardOutput.ReadLineAsync().WaitAsync(TimeSpan.FromSeconds(30));
            if (isClosing) return;
            if (address == null) throw new InvalidOperationException(await errors);
            if (!Uri.TryCreate(address, UriKind.Absolute, out var origin) || !origin.IsLoopback)
                throw new InvalidOperationException("开发服务返回了无效的本地地址.");

            var data = Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData), "KittyLegend", "WebView2");
            var environment = await CoreWebView2Environment.CreateAsync(userDataFolder: data);
            if (isClosing) return;
            await browser.EnsureCoreWebView2Async(environment);
            if (isClosing) return;
            browser.CoreWebView2.NavigationStarting += (_, e) => e.Cancel = !origin.IsBaseOf(new Uri(e.Uri));
            browser.CoreWebView2.NewWindowRequested += (_, e) => e.Handled = true;
            browser.CoreWebView2.NavigationCompleted += (_, e) =>
            {
                Text = e.IsSuccess ? (TopMost ? "Kitty - 已置顶" : "Kitty") : "Kitty - " + e.WebErrorStatus;
            };
            browser.Source = new Uri(origin, "?desktop=1");
        }
        catch (Exception error)
        {
            if (isClosing) return;
            MessageBox.Show(this, error.Message, "Kitty 启动失败", MessageBoxButtons.OK, MessageBoxIcon.Error);
            Close();
        }
    }

    protected override void OnFormClosed(FormClosedEventArgs args)
    {
        isClosing = true;
        browser.Dispose();
        if (isStarted && !server.HasExited)
        {
            server.StandardInput.Close();
            if (!server.WaitForExit(2000)) server.Kill(entireProcessTree: true);
        }
        server.Dispose();
        base.OnFormClosed(args);
    }
}

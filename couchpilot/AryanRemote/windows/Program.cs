// Windows shell for the shared interface: a WebView2 window plus UDP. Built with the .NET Framework compiler (C# 5).
using System;
using System.Collections.Generic;
using System.Diagnostics;
using System.Drawing;
using System.IO;
using System.Net;
using System.Net.NetworkInformation;
using System.Net.Sockets;
using System.Runtime.InteropServices;
using System.Text;
using System.Threading;
using System.Web.Script.Serialization;
using System.Windows.Forms;
using Microsoft.Web.WebView2.Core;
using Microsoft.Web.WebView2.WinForms;

class RemoteForm : Form
{
    const int Port = 10030;
    readonly WebView2 web = new WebView2 { Dock = DockStyle.Fill };
    readonly JavaScriptSerializer json = new JavaScriptSerializer();
    Socket replies, sender;
    bool adapterKnown; // set once we know which adapter reaches the TV

    [DllImport("dwmapi.dll")] static extern int DwmSetWindowAttribute(IntPtr hwnd, int attribute, ref int value, int size);
    [DllImport("user32.dll")] static extern bool SetProcessDPIAware();

    [STAThread]
    static void Main()
    {
        SetProcessDPIAware();
        Application.EnableVisualStyles();
        Application.Run(new RemoteForm());
    }

    RemoteForm()
    {
        Text = "TV Remote";
        float scale;
        using (Graphics g = CreateGraphics()) scale = g.DpiX / 96f;
        int height = Math.Min((int)(820 * scale), Screen.PrimaryScreen.WorkingArea.Height - (int)(48 * scale));
        ClientSize = new Size((int)(400 * scale), height);
        MinimumSize = new Size((int)(360 * scale), (int)(560 * scale));
        StartPosition = FormStartPosition.CenterScreen;
        Icon = Icon.ExtractAssociatedIcon(Application.ExecutablePath);
        BackColor = Color.FromArgb(11, 11, 14);
        Controls.Add(web);
        OpenSockets(IPAddress.Any);
        Load += async delegate
        {
            try
            {
                string data = Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData), "AryanTvRemote");
                await web.EnsureCoreWebView2Async(await CoreWebView2Environment.CreateAsync(null, data));
                web.CoreWebView2.SetVirtualHostNameToFolderMapping("remote.app",
                    Path.Combine(Application.StartupPath, "ui"), CoreWebView2HostResourceAccessKind.Allow);
                web.CoreWebView2.Settings.AreDevToolsEnabled = false;
                web.CoreWebView2.Settings.AreDefaultContextMenusEnabled = false;
                web.CoreWebView2.Settings.IsZoomControlEnabled = false;
                web.CoreWebView2.NavigationStarting += delegate(object o, CoreWebView2NavigationStartingEventArgs e)
                {
                    if (!e.Uri.StartsWith("https://remote.app/")) e.Cancel = true;
                };
                web.CoreWebView2.WebMessageReceived += delegate(object o, CoreWebView2WebMessageReceivedEventArgs e)
                {
                    OnMessage(e.TryGetWebMessageAsString());
                };
                web.CoreWebView2.NavigationCompleted += delegate { web.Focus(); };
                web.CoreWebView2.Navigate("https://remote.app/index.html");
            }
            catch (Exception ex)
            {
                MessageBox.Show("Could not start the Microsoft Edge WebView2 runtime.\n\n" + ex.Message, Text);
                Close();
            }
        };
        FormClosing += delegate
        {
            if (replies != null) replies.Close();
            if (sender != null) sender.Close();
        };
    }

    static Socket Udp()
    {
        var s = new Socket(AddressFamily.InterNetwork, SocketType.Dgram, ProtocolType.Udp);
        s.EnableBroadcast = true;
        return s;
    }

    /// Commands leave from an ephemeral port on the adapter that reaches the TV; replies arrive on 10030.
    void OpenSockets(IPAddress local)
    {
        if (sender != null) sender.Close();
        sender = Udp();
        sender.Bind(new IPEndPoint(local, 0));
        if (replies != null) return;
        var rx = Udp();
        try { rx.Bind(new IPEndPoint(IPAddress.Any, Port)); }
        catch (SocketException) { rx.Close(); return; }
        replies = rx;
        new Thread(Receive) { IsBackground = true }.Start();
    }

    /// An unbound broadcast may leave on the wrong adapter, so until the TV is known try each one.
    void Broadcast(byte[] data)
    {
        var everyone = new IPEndPoint(IPAddress.Broadcast, Port);
        if (adapterKnown) { sender.SendTo(data, everyone); return; }
        foreach (var adapter in NetworkInterface.GetAllNetworkInterfaces())
        {
            if (adapter.OperationalStatus != OperationalStatus.Up || adapter.NetworkInterfaceType == NetworkInterfaceType.Loopback) continue;
            foreach (var address in adapter.GetIPProperties().UnicastAddresses)
            {
                if (address.Address.AddressFamily != AddressFamily.InterNetwork) continue;
                try
                {
                    using (var s = Udp())
                    {
                        s.Bind(new IPEndPoint(address.Address, 0));
                        s.SendTo(data, everyone);
                    }
                }
                catch (SocketException) { } // that adapter cannot broadcast
            }
        }
    }

    void Receive()
    {
        var buffer = new byte[65535];
        while (true)
        {
            EndPoint from = new IPEndPoint(IPAddress.Any, 0);
            try
            {
                int n = replies.ReceiveFrom(buffer, ref from);
                Emit("udp", "data", Encoding.UTF8.GetString(buffer, 0, n), "from", ((IPEndPoint)from).Address.ToString());
            }
            catch (ObjectDisposedException) { return; }
            catch (SocketException e)
            {
                if (e.SocketErrorCode != SocketError.ConnectionReset) return;
            }
        }
    }

    void Emit(string type, params object[] pairs)
    {
        var message = new Dictionary<string, object>();
        message["type"] = type;
        for (int i = 0; i < pairs.Length; i += 2) message[(string)pairs[i]] = pairs[i + 1];
        string text = json.Serialize(message);
        if (IsDisposed || !IsHandleCreated) return;
        BeginInvoke((Action)delegate { if (web.CoreWebView2 != null) web.CoreWebView2.PostWebMessageAsString(text); });
    }

    void OnMessage(string text)
    {
        var m = json.Deserialize<Dictionary<string, object>>(text);
        try
        {
            switch ((string)m["type"])
            {
                case "ready":
                    Emit("port", "ok", replies != null);
                    Emit("resume");
                    break;
                case "send":
                    Broadcast(Encoding.UTF8.GetBytes((string)m["data"]));
                    break;
                case "probe":
                    using (var probe = Udp())
                    {
                        probe.Connect(IPAddress.Parse((string)m["ip"]), Port);
                        var local = ((IPEndPoint)probe.LocalEndPoint).Address;
                        OpenSockets(local);
                        adapterKnown = true;
                        Emit("phoneIp", "ip", local.ToString());
                    }
                    break;
                case "cast":
                    Process.Start("ms-settings-connectabledevices:devicediscovery");
                    break;
                case "theme":
                    int dark = (bool)m["dark"] ? 1 : 0;
                    BackColor = dark == 1 ? Color.FromArgb(11, 11, 14) : Color.FromArgb(244, 244, 247);
                    DwmSetWindowAttribute(Handle, 20, ref dark, 4); // dark title bar
                    break;
            }
        }
        catch (Exception e)
        {
            if (!(e is SocketException || e is FormatException || e is System.ComponentModel.Win32Exception)) throw;
            MessageBox.Show(e.Message, Text);
        }
    }

}

// Schleimi-Helfer: Win32, UI Automation und Audio für den Electron-Teil.
// Protokoll: eine JSON-Zeile pro Nachricht auf stdin/stdout.
using System;
using System.Collections.Generic;
using System.Diagnostics;
using System.IO;
using System.Runtime.InteropServices;
using System.Text;
using System.Threading;
using System.Web.Script.Serialization;
using System.Windows.Automation;

static class Helper
{
    // ---------- Win32 ----------
    delegate bool EnumProc(IntPtr h, IntPtr l);
    [StructLayout(LayoutKind.Sequential)] struct RECT { public int L, T, R, B; }
    [StructLayout(LayoutKind.Sequential)] struct POINT { public int X, Y; }
    [StructLayout(LayoutKind.Sequential)] struct MONITORINFO { public int cb; public RECT mon, work; public uint flags; }
    [StructLayout(LayoutKind.Sequential)] struct KEYBDINPUT { public ushort vk, scan; public uint flags, time; public IntPtr extra; }
    [StructLayout(LayoutKind.Sequential)] struct MOUSEINPUT { public int dx, dy; public uint data, flags, time; public IntPtr extra; }
    [StructLayout(LayoutKind.Explicit)] struct UNION { [FieldOffset(0)] public MOUSEINPUT mi; [FieldOffset(0)] public KEYBDINPUT ki; }
    [StructLayout(LayoutKind.Sequential)] struct INPUT { public uint type; public UNION u; }

    [DllImport("user32.dll")] static extern bool EnumWindows(EnumProc p, IntPtr l);
    [DllImport("user32.dll")] static extern bool IsWindowVisible(IntPtr h);
    [DllImport("user32.dll")] static extern bool IsIconic(IntPtr h);
    [DllImport("user32.dll")] static extern bool IsZoomed(IntPtr h);
    [DllImport("user32.dll")] static extern bool IsWindow(IntPtr h);
    [DllImport("user32.dll")] static extern bool GetWindowRect(IntPtr h, out RECT r);
    [DllImport("user32.dll", CharSet = CharSet.Unicode)] static extern int GetWindowText(IntPtr h, StringBuilder s, int n);
    [DllImport("user32.dll", CharSet = CharSet.Unicode)] static extern int GetClassName(IntPtr h, StringBuilder s, int n);
    [DllImport("user32.dll")] static extern uint GetWindowThreadProcessId(IntPtr h, out uint pid);
    [DllImport("user32.dll")] static extern IntPtr GetForegroundWindow();
    [DllImport("user32.dll")] static extern bool SetForegroundWindow(IntPtr h);
    [DllImport("user32.dll")] static extern bool BringWindowToTop(IntPtr h);
    [DllImport("user32.dll")] static extern bool ShowWindowAsync(IntPtr h, int c);
    [DllImport("user32.dll")] static extern bool PostMessage(IntPtr h, uint m, IntPtr w, IntPtr l);
    [DllImport("user32.dll")] static extern bool SetWindowPos(IntPtr h, IntPtr a, int x, int y, int w, int hh, uint f);
    [DllImport("user32.dll", EntryPoint = "GetWindowLongPtrW")] static extern IntPtr GetWindowLongPtr(IntPtr h, int i);
    [DllImport("user32.dll")] static extern short GetAsyncKeyState(int vk);
    [DllImport("user32.dll")] static extern bool GetCursorPos(out POINT p);
    [DllImport("user32.dll")] static extern uint SendInput(uint n, INPUT[] i, int cb);
    [DllImport("user32.dll")] static extern uint MapVirtualKey(uint c, uint t);
    [DllImport("user32.dll")] static extern short VkKeyScan(char c);
    [DllImport("user32.dll")] static extern IntPtr MonitorFromWindow(IntPtr h, uint f);
    [DllImport("user32.dll")] static extern bool GetMonitorInfo(IntPtr m, ref MONITORINFO i);
    [DllImport("user32.dll")] static extern bool SetProcessDpiAwarenessContext(IntPtr c);
    [DllImport("user32.dll")] static extern bool LockWorkStation();
    [DllImport("dwmapi.dll")] static extern int DwmGetWindowAttribute(IntPtr h, int a, out RECT r, int s);
    [DllImport("dwmapi.dll")] static extern int DwmGetWindowAttribute(IntPtr h, int a, out int r, int s);
    [DllImport("winmm.dll")] static extern uint timeBeginPeriod(uint p);

    // ---------- Core Audio ----------
    [ComImport, Guid("BCDE0395-E52F-467C-8E3D-C4579291692E")] class MMDeviceEnumerator { }
    [Guid("A95664D2-9614-4F35-A746-DE8DB63617E6"), InterfaceType(ComInterfaceType.InterfaceIsIUnknown)]
    interface IMMDeviceEnumerator { int NotImpl1(); [PreserveSig] int GetDefaultAudioEndpoint(int flow, int role, out IMMDevice d); }
    [Guid("D666063F-1587-4E43-81F1-B948E807363F"), InterfaceType(ComInterfaceType.InterfaceIsIUnknown)]
    interface IMMDevice { [PreserveSig] int Activate(ref Guid id, int ctx, IntPtr p, [MarshalAs(UnmanagedType.IUnknown)] out object o); }
    [Guid("5CDF2C82-841E-4546-9722-0CF74078229A"), InterfaceType(ComInterfaceType.InterfaceIsIUnknown)]
    interface IAudioEndpointVolume
    {
        int a(); int b(); int c(); int d();
        [PreserveSig] int SetMasterVolumeLevelScalar(float v, ref Guid g);
        int e();
        [PreserveSig] int GetMasterVolumeLevelScalar(out float v);
        int f(); int g(); int h(); int i();
        [PreserveSig] int SetMute([MarshalAs(UnmanagedType.Bool)] bool m, ref Guid g);
        [PreserveSig] int GetMute([MarshalAs(UnmanagedType.Bool)] out bool m);
    }
    [Guid("C02216F6-8C67-4B5B-9D00-D008E73E0064"), InterfaceType(ComInterfaceType.InterfaceIsIUnknown)]
    interface IAudioMeterInformation { [PreserveSig] int GetPeakValue(out float p); }

    static object Audio(string iid)
    {
        IMMDevice d; object o; var g = new Guid(iid);
        var en = (IMMDeviceEnumerator)new MMDeviceEnumerator();
        if (en.GetDefaultAudioEndpoint(0, 1, out d) != 0) throw new Exception("Kein Ausgabegerät");
        Marshal.ThrowExceptionForHR(d.Activate(ref g, 23, IntPtr.Zero, out o));
        return o;
    }
    static IAudioEndpointVolume Vol() { return (IAudioEndpointVolume)Audio("5CDF2C82-841E-4546-9722-0CF74078229A"); }

    // ---------- Protokoll ----------
    static readonly object outLock = new object();
    static StreamWriter stdout;
    static readonly int self = Process.GetCurrentProcess().Id;
    static int parentPid;
    static JavaScriptSerializer Js() { return new JavaScriptSerializer { MaxJsonLength = 64 * 1024 * 1024 }; }
    static void Send(object o)
    {
        string s = Js().Serialize(o);
        lock (outLock) { stdout.WriteLine(s); stdout.Flush(); }
    }
    static Dictionary<string, object> D(params object[] kv)
    {
        var d = new Dictionary<string, object>();
        for (int i = 0; i < kv.Length; i += 2) d[(string)kv[i]] = kv[i + 1];
        return d;
    }

    // ---------- Fenster ----------
    static readonly Dictionary<uint, string> procNames = new Dictionary<uint, string>();
    static string ProcName(uint pid)
    {
        string n;
        lock (procNames)
        {
            if (procNames.TryGetValue(pid, out n)) return n;
            try { n = Process.GetProcessById((int)pid).ProcessName; } catch { n = ""; }
            if (procNames.Count > 800) procNames.Clear();
            procNames[pid] = n; return n;
        }
    }
    static RECT Frame(IntPtr h)
    {
        RECT r; if (DwmGetWindowAttribute(h, 9, out r, 16) != 0) GetWindowRect(h, out r); return r;
    }
    static string Title(IntPtr h) { var s = new StringBuilder(512); GetWindowText(h, s, 512); return s.ToString(); }
    static string Cls(IntPtr h) { var s = new StringBuilder(128); GetClassName(h, s, 128); return s.ToString(); }

    static List<object> Windows(bool all)
    {
        var list = new List<object>();
        EnumWindows((h, l) =>
        {
            if (!IsWindowVisible(h)) return true;
            bool min = IsIconic(h);
            if (min && !all) return true;
            uint pid; GetWindowThreadProcessId(h, out pid);
            if (pid == parentPid || pid == self) return true;
            int cloaked; if (DwmGetWindowAttribute(h, 14, out cloaked, 4) == 0 && cloaked != 0) return true;
            long ex = GetWindowLongPtr(h, -20).ToInt64();
            string cls = Cls(h);
            if (cls == "Progman" || cls == "WorkerW" || cls == "Shell_TrayWnd" || cls == "Shell_SecondaryTrayWnd") return true;
            if ((ex & 0x20) != 0 || (ex & 0x80) != 0 || (ex & 0x08000000) != 0) return true; // durchklickbar / Toolfenster / nie aktiv
            string t = Title(h); if (t.Length == 0) return true;
            RECT r = Frame(h);
            if (!min && (r.R - r.L < 120 || r.B - r.T < 60)) return true;
            bool full = false;
            if (!min)
            {
                var mi = new MONITORINFO(); mi.cb = Marshal.SizeOf(mi);
                GetMonitorInfo(MonitorFromWindow(h, 2), ref mi);
                long style = GetWindowLongPtr(h, -16).ToInt64();
                full = r.L <= mi.mon.L && r.T <= mi.mon.T && r.R >= mi.mon.R && r.B >= mi.mon.B && (style & 0x00C00000) != 0x00C00000;
            }
            list.Add(D("h", h.ToInt64(), "x", r.L, "y", r.T, "w", r.R - r.L, "hh", r.B - r.T, "t", t,
                "p", ProcName(pid), "min", min, "max", IsZoomed(h), "full", full));
            return true;
        }, IntPtr.Zero);
        return list;
    }

    static volatile int watchMs = 0;
    static volatile int[] watchKeys = new int[0];
    static volatile bool meterOn = false;

    static void WatchLoop()
    {
        string last = "";
        while (true)
        {
            int ms = watchMs;
            if (ms <= 0) { Thread.Sleep(200); continue; }
            try
            {
                var w = Windows(false);
                var msg = D("event", "windows", "fg", GetForegroundWindow().ToInt64(), "list", w);
                string s = Js().Serialize(msg);
                if (s != last) { last = s; lock (outLock) { stdout.WriteLine(s); stdout.Flush(); } }
            }
            catch { }
            Thread.Sleep(ms);
        }
    }
    static void KeyLoop()
    {
        var state = new Dictionary<int, bool>();
        while (true)
        {
            foreach (int vk in watchKeys)
            {
                bool down = (GetAsyncKeyState(vk) & 0x8000) != 0, was;
                state.TryGetValue(vk, out was);
                if (down != was) { state[vk] = down; Send(D("event", "key", "vk", vk, "down", down)); }
            }
            Thread.Sleep(12);
        }
    }
    static void MeterLoop()
    {
        IAudioMeterInformation m = null; int n = 0;
        while (true)
        {
            if (!meterOn) { m = null; Thread.Sleep(400); continue; }
            try
            {
                if (m == null || ++n > 300) { m = (IAudioMeterInformation)Audio("C02216F6-8C67-4B5B-9D00-D008E73E0064"); n = 0; }
                float p; m.GetPeakValue(out p);
                Send(D("event", "peak", "v", Math.Round(p, 3)));
            }
            catch { m = null; Thread.Sleep(2000); }
            Thread.Sleep(50);
        }
    }

    // ---------- Eingaben ----------
    static INPUT Key(ushort vk, ushort scan, uint flags)
    {
        var i = new INPUT(); i.type = 1; i.u.ki.vk = vk; i.u.ki.scan = scan; i.u.ki.flags = flags; return i;
    }
    static bool Ext(int vk) { return (vk >= 0x21 && vk <= 0x2E) || vk == 0x5B || vk == 0x5C || (vk >= 0xA6 && vk <= 0xB7); }
    static void Combo(int[] vks)
    {
        var l = new List<INPUT>();
        foreach (int v in vks) l.Add(Key((ushort)v, (ushort)MapVirtualKey((uint)v, 0), Ext(v) ? 1u : 0u));
        for (int i = vks.Length - 1; i >= 0; i--) l.Add(Key((ushort)vks[i], (ushort)MapVirtualKey((uint)vks[i], 0), 2u | (Ext(vks[i]) ? 1u : 0u)));
        SendInput((uint)l.Count, l.ToArray(), Marshal.SizeOf(typeof(INPUT)));
    }
    static void TypeText(string s)
    {
        foreach (char c in s)
        {
            if (c == '\n') { Combo(new[] { 0x10, 0x0D }); Thread.Sleep(8); continue; } // Umschalt+Enter: neue Zeile ohne Absenden
            var a = new[] { Key(0, c, 4), Key(0, c, 6) };
            SendInput(2, a, Marshal.SizeOf(typeof(INPUT)));
            Thread.Sleep(4);
        }
    }
    static bool Focus(IntPtr h)
    {
        if (!IsWindow(h)) return false;
        if (IsIconic(h)) { ShowWindowAsync(h, 9); Thread.Sleep(180); }
        for (int i = 0; i < 6; i++)
        {
            if (GetForegroundWindow() == h) return true;
            // Ein kurzer Tastendruck einer unbelegten Taste erlaubt den Fokuswechsel.
            Combo(new[] { 0xE8 });
            SetForegroundWindow(h); BringWindowToTop(h);
            Thread.Sleep(70);
        }
        return GetForegroundWindow() == h;
    }

    // ---------- UI Automation ----------
    static List<AutomationElement> cache = new List<AutomationElement>();
    static readonly ControlType[] Interesting = {
        ControlType.Button, ControlType.Hyperlink, ControlType.Edit, ControlType.ListItem, ControlType.TreeItem, ControlType.MenuItem,
        ControlType.TabItem, ControlType.CheckBox, ControlType.RadioButton, ControlType.ComboBox, ControlType.SplitButton, ControlType.DataItem, ControlType.Document };
    static object UiList(IntPtr h, bool text, int max)
    {
        var root = AutomationElement.FromHandle(h);
        var conds = new List<Condition>();
        foreach (var c in Interesting) conds.Add(new PropertyCondition(AutomationElement.ControlTypeProperty, c));
        if (text) { conds.Add(new PropertyCondition(AutomationElement.ControlTypeProperty, ControlType.Text)); conds.Add(new PropertyCondition(AutomationElement.ControlTypeProperty, ControlType.Header)); }
        var cr = new CacheRequest();
        cr.Add(AutomationElement.NameProperty); cr.Add(AutomationElement.ControlTypeProperty); cr.Add(AutomationElement.BoundingRectangleProperty);
        cr.Add(AutomationElement.IsOffscreenProperty); cr.Add(AutomationElement.IsEnabledProperty); cr.Add(AutomationElement.AutomationIdProperty);
        cr.Add(AutomationElement.HasKeyboardFocusProperty); cr.Add(AutomationElement.IsPasswordProperty);
        cr.AutomationElementMode = AutomationElementMode.Full;
        AutomationElementCollection found;
        using (cr.Activate()) found = root.FindAll(TreeScope.Descendants, new OrCondition(conds.ToArray()));
        var list = new List<object>(); var els = new List<AutomationElement>();
        foreach (AutomationElement e in found)
        {
            if (els.Count >= max) break;
            try
            {
                var r = e.Cached.BoundingRectangle; bool empty = r.IsEmpty || double.IsInfinity(r.X);
                list.Add(D("i", els.Count, "n", e.Cached.Name ?? "", "c", e.Cached.ControlType.ProgrammaticName.Replace("ControlType.", ""), "a", e.Cached.AutomationId ?? "",
                    "x", empty ? 0 : (int)r.X, "y", empty ? 0 : (int)r.Y, "w", empty ? 0 : (int)r.Width, "h", empty ? 0 : (int)r.Height,
                    "off", empty || e.Cached.IsOffscreen, "en", e.Cached.IsEnabled, "foc", e.Cached.HasKeyboardFocus, "pw", e.Cached.IsPassword));
                els.Add(e);
            }
            catch { }
        }
        cache = els;
        return list;
    }
    static string UiInvoke(int i)
    {
        var e = cache[i]; object p;
        if (e.TryGetCurrentPattern(InvokePattern.Pattern, out p)) { ((InvokePattern)p).Invoke(); return "invoke"; }
        if (e.TryGetCurrentPattern(SelectionItemPattern.Pattern, out p)) { ((SelectionItemPattern)p).Select(); return "select"; }
        if (e.TryGetCurrentPattern(TogglePattern.Pattern, out p)) { ((TogglePattern)p).Toggle(); return "toggle"; }
        if (e.TryGetCurrentPattern(ExpandCollapsePattern.Pattern, out p)) { ((ExpandCollapsePattern)p).Expand(); return "expand"; }
        e.SetFocus(); Combo(new[] { 0x0D }); return "enter";
    }
    static bool UiFocus(int i)
    {
        var e = cache[i]; e.SetFocus(); // Browser melden den Fokus verzögert: warten, bis er wirklich da ist
        for (int k = 0; k < 40; k++) { if (e.Current.HasKeyboardFocus) { Thread.Sleep(120); return true; } Thread.Sleep(30); if (k == 15) e.SetFocus(); }
        return false;
    }
    static string UiValue(int i)
    {
        object p; var e = cache[i];
        if (e.Current.IsPassword) return "";
        if (e.TryGetCurrentPattern(ValuePattern.Pattern, out p)) return ((ValuePattern)p).Current.Value ?? "";
        return e.Current.Name ?? "";
    }

    // ---------- Vormachen und merken: nur Klicks und fertige Feldinhalte, nie Tasten und nie Passwörter ----------
    static volatile bool recOn = false;
    static bool IsEdit(AutomationElement e) { var c = e.Current.ControlType; return c == ControlType.Edit || c == ControlType.ComboBox; }
    static string EditText(AutomationElement e) { object p; if (e.TryGetCurrentPattern(ValuePattern.Pattern, out p)) return ((ValuePattern)p).Current.Value ?? ""; return ""; }
    static void RecordLoop()
    {
        bool was = false, wasE = false; AutomationElement ed = null; string first = "", val = ""; int n = 0;
        Action<bool> flush = delegate(bool enter)
        {
            if (ed == null) return;
            if (val.Length > 0 && val != first)
                try { Send(D("event", "rec", "k", "input", "n", ed.Current.Name ?? "", "a", ed.Current.AutomationId ?? "", "v", val, "enter", enter, "p", ProcName((uint)ed.Current.ProcessId))); } catch { }
            first = val; if (enter) { first = ""; val = ""; }
        };
        while (true)
        {
            if (!recOn) { if (ed != null) { flush(false); ed = null; } was = wasE = true; Thread.Sleep(120); continue; }
            bool d = (GetAsyncKeyState(1) & 0x8000) != 0, e = (GetAsyncKeyState(13) & 0x8000) != 0;
            try
            {
                if (e && !wasE) flush(true);
                if (d && !was)
                {
                    POINT pt; GetCursorPos(out pt); var x = AutomationElement.FromPoint(new System.Windows.Point(pt.X, pt.Y));
                    for (int k = 0; k < 7 && x != null; k++) { if (Array.IndexOf(Interesting, x.Current.ControlType) >= 0 && !string.IsNullOrEmpty(x.Current.Name)) break; x = TreeWalker.ControlViewWalker.GetParent(x); }
                    if (x != null && x.Current.ControlType != ControlType.Document)
                    {
                        flush(false);
                        if (Array.IndexOf(Interesting, x.Current.ControlType) >= 0 && !string.IsNullOrEmpty(x.Current.Name))
                            Send(D("event", "rec", "k", x.Current.IsPassword ? "pw" : "click", "n", x.Current.Name, "a", x.Current.AutomationId ?? "", "c", x.Current.ControlType.ProgrammaticName.Replace("ControlType.", ""), "p", ProcName((uint)x.Current.ProcessId)));
                    }
                }
                if (++n % 9 == 0)
                {
                    var f = AutomationElement.FocusedElement;
                    if (f != null && IsEdit(f))
                    {
                        if (f.Current.IsPassword) { flush(false); ed = null; }
                        else if (ed == null || !Automation.Compare(f, ed)) { flush(false); ed = f; first = val = EditText(f); }
                        else { string v = EditText(ed); if (v.Length > 0) val = v; }
                    }
                    else if (ed != null) { flush(false); ed = null; }
                }
            }
            catch { }
            was = d; wasE = e; Thread.Sleep(10);
        }
    }

    // ---------- Befehle ----------
    static long L(Dictionary<string, object> m, string k) { return Convert.ToInt64(m[k]); }
    static int[] Ints(object o) { var l = new List<int>(); foreach (var x in (System.Collections.IEnumerable)o) l.Add(Convert.ToInt32(x)); return l.ToArray(); }

    static object Run(Dictionary<string, object> m)
    {
        var none = Guid.Empty;
        switch ((string)m["cmd"])
        {
            case "init": parentPid = (int)L(m, "pid"); return true;
            case "watch": watchMs = (int)L(m, "ms"); return true;
            case "keys": watchKeys = Ints(m["vks"]); return true;
            case "record": recOn = (bool)m["on"]; return true;
            case "meter": meterOn = (bool)m["on"]; return true;
            case "windows": return Windows(true);
            case "foreground": { var h = GetForegroundWindow(); uint pid; GetWindowThreadProcessId(h, out pid); return D("h", h.ToInt64(), "t", Title(h), "p", ProcName(pid)); }
            case "title": return Title(new IntPtr(L(m, "h")));
            case "focus": return Focus(new IntPtr(L(m, "h")));
            case "show": return ShowWindowAsync(new IntPtr(L(m, "h")), (int)L(m, "how"));
            case "close": return PostMessage(new IntPtr(L(m, "h")), 0x0010, IntPtr.Zero, IntPtr.Zero);
            case "nudge":
                {
                    var h = new IntPtr(L(m, "h")); if (IsZoomed(h) || IsIconic(h) || (GetAsyncKeyState(1) & 0x8000) != 0) return false;
                    RECT r; GetWindowRect(h, out r); int amp = (int)L(m, "amp");
                    int[] off = { amp / 2, amp, amp * 2 / 3, -amp / 4, 0 };
                    foreach (int o in off)
                    {
                        if ((GetAsyncKeyState(1) & 0x8000) != 0 && o != 0) continue;
                        SetWindowPos(h, IntPtr.Zero, r.L, r.T + o, 0, 0, 0x4000 | 0x10 | 0x4 | 0x1); Thread.Sleep(22);
                    }
                    return true;
                }
            case "combo": Combo(Ints(m["vks"])); return true;
            case "type": TypeText((string)m["text"]); return true;
            case "charvk": return (int)VkKeyScan(((string)m["ch"])[0]);
            case "lock": return LockWorkStation();
            case "volget": { float v; bool mu; var a = Vol(); a.GetMasterVolumeLevelScalar(out v); a.GetMute(out mu); return D("v", Math.Round(v * 100), "mute", mu); }
            case "volset": { var a = Vol(); a.SetMasterVolumeLevelScalar((float)Math.Max(0, Math.Min(1, Convert.ToDouble(m["v"]) / 100)), ref none); a.SetMute(false, ref none); return true; }
            case "mute": { Vol().SetMute((bool)m["on"], ref none); return true; }
            case "ui": return UiList(new IntPtr(L(m, "h")), m.ContainsKey("text") && (bool)m["text"], m.ContainsKey("max") ? (int)L(m, "max") : 3000);
            case "uiinvoke": return UiInvoke((int)L(m, "i"));
            case "uifocus": return UiFocus((int)L(m, "i"));
            case "uivalue": return UiValue((int)L(m, "i"));
        }
        throw new Exception("Unbekannt: " + m["cmd"]);
    }

    static void Spawn(ThreadStart t) { var th = new Thread(t); th.IsBackground = true; th.Start(); }

    [MTAThread]
    static void Main()
    {
        SetProcessDpiAwarenessContext(new IntPtr(-4));
        timeBeginPeriod(1);
        var enc = new UTF8Encoding(false);
        stdout = new StreamWriter(Console.OpenStandardOutput(), enc);
        var stdin = new StreamReader(Console.OpenStandardInput(), enc);
        Spawn(WatchLoop); Spawn(KeyLoop); Spawn(RecordLoop); Spawn(MeterLoop);
        // Langsame Befehle (UI, Tippen) laufen nacheinander in einem eigenen Faden.
        var q = new Queue<Dictionary<string, object>>();
        Spawn(() =>
        {
            while (true)
            {
                Dictionary<string, object> m;
                lock (q) { while (q.Count == 0) Monitor.Wait(q); m = q.Dequeue(); }
                Handle(m);
            }
        });
        string line;
        while ((line = stdin.ReadLine()) != null)
        {
            Dictionary<string, object> m;
            try { m = Js().Deserialize<Dictionary<string, object>>(line); } catch { continue; }
            string c = (string)m["cmd"];
            if (c.StartsWith("ui") || c == "type" || c == "combo" || c == "focus" || c == "nudge") lock (q) { q.Enqueue(m); Monitor.Pulse(q); }
            else Handle(m);
        }
        Environment.Exit(0); // Eltern-Prozess ist weg
    }
    static void Handle(Dictionary<string, object> m)
    {
        object id; m.TryGetValue("id", out id);
        try { Send(D("id", id, "ok", true, "r", Run(m))); }
        catch (Exception e) { Send(D("id", id, "ok", false, "err", e.GetType().Name + ": " + e.Message)); }
    }
}

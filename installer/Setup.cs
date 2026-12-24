// Installer und Deinstallation für Schleimi (WPF, .NET Framework 4 aus Windows, C# 5).
// Mit angehängtem Paket ist diese Datei der Installer, ohne Paket (Uninstall.exe im App-Ordner) die Deinstallation.
// Schalter: /S = ohne Fenster, /D=Ordner, /pack <App-Ordner> <Ziel.exe> = Installer bauen, /shot <Ordner> = Bilder der Seiten
using System; using System.Collections.Generic; using System.Diagnostics; using System.Globalization; using System.IO; using System.IO.Compression; using System.Linq; using System.Reflection; using System.Text; using System.Threading;
using System.Windows; using System.Windows.Controls; using System.Windows.Markup; using System.Windows.Media; using System.Windows.Media.Animation; using System.Windows.Media.Imaging; using Microsoft.Win32;
[assembly: AssemblyTitle("Schleimi Setup")] [assembly: AssemblyProduct("Schleimi")] [assembly: AssemblyCompany("Schleimi")] [assembly: AssemblyVersion("1.0.0.0")]

class Part : Stream { // Ausschnitt einer Datei
  readonly Stream s; readonly long a, n; long p; public Part(Stream s, long a, long n) { this.s = s; this.a = a; this.n = n; }
  public override bool CanRead { get { return true; } } public override bool CanSeek { get { return true; } } public override bool CanWrite { get { return false; } } public override long Length { get { return n; } }
  public override long Position { get { return p; } set { p = value; } } public override void Flush() { } public override void SetLength(long v) { throw new NotSupportedException(); } public override void Write(byte[] b, int o, int c) { throw new NotSupportedException(); }
  public override int Read(byte[] b, int o, int c) { c = (int)Math.Min(c, n - p); if (c <= 0) return 0; s.Position = a + p; int r = s.Read(b, o, c); p += r; return r; }
  public override long Seek(long o, SeekOrigin w) { p = w == SeekOrigin.Begin ? o : w == SeekOrigin.Current ? p + o : n + o; return p; }
}

class Problem : Exception { public Problem(string m) : base(m) { } }

static class Core {
  public static readonly bool De = CultureInfo.CurrentUICulture.TwoLetterISOLanguageName == "de"; public static string L(string de, string en) { return Lang ?? De ? de : en; } public static bool? Lang;
  public static readonly string Me = Assembly.GetExecutingAssembly().Location, Test = Environment.GetEnvironmentVariable("SCHLEIMI_SETUP_TEST"); // Test: Verknüpfungen dorthin, eigener Registry-Name
  const string Magic = "SCHLEIM1"; public const string List = "install.txt"; const string RunName = "schleimi.desktopmate";
  static string UninstKey { get { return @"Software\Microsoft\Windows\CurrentVersion\Uninstall\Schleimi" + (Test != null ? "-Test" : ""); } }
  static string RunKey { get { return Test != null ? @"Software\Schleimi-Test" : @"Software\Microsoft\Windows\CurrentVersion\Run"; } }
  static string Folder(Environment.SpecialFolder f) { return Test != null ? Path.Combine(Test, f.ToString()) : Environment.GetFolderPath(f); }
  public static string DeskLnk { get { return Path.Combine(Folder(Environment.SpecialFolder.DesktopDirectory), "Schleimi.lnk"); } } public static string MenuLnk { get { return Path.Combine(Folder(Environment.SpecialFolder.Programs), "Schleimi.lnk"); } }
  public static string DataDir { get { return Environment.GetEnvironmentVariable("SCHLEIMI_DATA") ?? Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.UserProfile), ".schleimi"); } }

  // ---- Paket ----
  static long stub = -1, zipLen; public static bool HasPack { get { Find(); return zipLen > 0; } }
  static void Find() { if (stub >= 0) return; using (var f = File.OpenRead(Me)) { stub = f.Length; if (f.Length < 32) return; var b = new byte[16]; f.Position = f.Length - 16; f.Read(b, 0, 16); if (Encoding.ASCII.GetString(b, 8, 8) != Magic) return; stub = BitConverter.ToInt64(b, 0); zipLen = f.Length - 16 - stub; } }
  public static void Pack(string src, string target) {
    src = Path.GetFullPath(src).TrimEnd('\\'); if (File.Exists(target)) File.Delete(target);
    using (var o = new FileStream(target, FileMode.CreateNew)) { using (var i = File.OpenRead(Me)) i.CopyTo(o); long at = o.Length; var tmp = target + ".zip"; int longest = 0;
      using (var z = new ZipArchive(File.Create(tmp), ZipArchiveMode.Create)) foreach (var f in Directory.GetFiles(src, "*", SearchOption.AllDirectories).OrderBy(x => x, StringComparer.Ordinal)) { var rel = f.Substring(src.Length + 1); longest = Math.Max(longest, rel.Length); z.CreateEntryFromFile(f, rel.Replace('\\', '/'), new FileInfo(f).Length > 300e6 ? CompressionLevel.NoCompression : CompressionLevel.Optimal); }
      using (var i = File.OpenRead(tmp)) i.CopyTo(o); File.Delete(tmp); o.Write(BitConverter.GetBytes(at), 0, 8); o.Write(Encoding.ASCII.GetBytes(Magic), 0, 8); Console.WriteLine("Installer: {0:0} MB, längster Pfad {1}", o.Length / 1e6, longest); }
  }
  public static long Size() { using (var f = File.OpenRead(Me)) { Find(); using (var z = new ZipArchive(new Part(f, stub, zipLen))) return z.Entries.Sum(e => e.Length); } }

  // ---- Installieren ----
  public static string DefaultDir() { try { using (var k = Registry.CurrentUser.OpenSubKey(UninstKey)) { var d = k == null ? null : k.GetValue("InstallLocation") as string; if (d != null && IsApp(d)) return d; } } catch { } return Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData), "Programs", "Schleimi"); }
  public static bool IsApp(string d) { return File.Exists(Path.Combine(d, "Schleimi.exe")) && File.Exists(Path.Combine(d, List)); }
  public static string Fix(string d) { d = Path.GetFullPath(d.Trim().Trim('"')); if (!string.Equals(Path.GetFileName(d.TrimEnd('\\')), "Schleimi", StringComparison.OrdinalIgnoreCase)) d = Path.Combine(d, "Schleimi"); return d.TrimEnd('\\'); }
  static void Wipe(string d) { for (int i = 0; Directory.Exists(d); i++) try { Directory.Delete(d, true); } catch { if (i > 15) throw; Thread.Sleep(300); } }
  static void Move(string a, string b) { for (int i = 0; ; i++) try { if (Directory.Exists(a)) Directory.Move(a, b); else File.Move(a, b); return; } catch { if (i > 15) throw; Thread.Sleep(300); } }

  public static void Install(string dir, bool desktop, bool autostart, Action<double> progress, Func<bool> cancel) {
    if (!Environment.Is64BitOperatingSystem || Environment.OSVersion.Version.Major < 10) throw new Problem(L("Schleimi braucht Windows 10 oder 11 mit 64 Bit.", "Schleimi needs 64-bit Windows 10 or 11."));
    if (Directory.Exists(dir) && Directory.EnumerateFileSystemEntries(dir).Any() && !IsApp(dir)) throw new Problem(L("In diesem Ordner liegen schon andere Dateien. Bitte wähle einen anderen.", "This folder already contains other files. Please choose another one."));
    string neu = dir + ".neu", alt = dir + ".alt";
    long size = Size(); try { var free = new DriveInfo(Path.GetPathRoot(dir)).AvailableFreeSpace; if (free < size * 1.08) throw new Problem(string.Format(L("Zu wenig Platz: Es werden {0:0.0} GB gebraucht, frei sind {1:0.0} GB.", "Not enough space: {0:0.0} GB needed, {1:0.0} GB free."), size * 1.08 / 1e9, free / 1e9)); } catch (ArgumentException) { }
    bool ours = false; try {
      if (Directory.Exists(neu)) { if (!File.Exists(Path.Combine(neu, List))) throw new Problem(L("Der Ordner ist gerade nicht frei: ", "This folder is in the way: ") + neu); Wipe(neu); }
      Directory.CreateDirectory(neu); ours = true; File.WriteAllText(Path.Combine(neu, List), ""); var made = new HashSet<string>(); long done = 0; var buf = new byte[1 << 20]; var root = Path.GetFullPath(neu) + "\\";
      using (var f = File.OpenRead(Me)) using (var z = new ZipArchive(new Part(f, stub, zipLen))) foreach (var e in z.Entries) {
        var p = Path.GetFullPath(Path.Combine(neu, e.FullName)); if (!p.StartsWith(root, StringComparison.OrdinalIgnoreCase)) throw new InvalidDataException(e.FullName); var d = Path.GetDirectoryName(p); if (made.Add(d)) Directory.CreateDirectory(d); long n = 0;
        using (var i = e.Open()) using (var o = new FileStream(p, FileMode.Create, FileAccess.Write, FileShare.None, 4096)) for (int r; (r = i.Read(buf, 0, buf.Length)) > 0; ) { if (cancel()) throw new OperationCanceledException(); o.Write(buf, 0, r); n += r; done += r; progress(0.96 * done / size); }
        if (n != e.Length) throw new InvalidDataException(e.FullName); }
      using (var f = File.OpenRead(Me)) using (var o = File.Create(Path.Combine(neu, "Uninstall.exe"))) { var b = new byte[stub]; f.Read(b, 0, b.Length); o.Write(b, 0, b.Length); }
      var names = Directory.GetFileSystemEntries(neu).Select(Path.GetFileName).ToArray(); File.WriteAllLines(Path.Combine(neu, List), names);
      if (IsApp(dir)) Quit(dir); Directory.CreateDirectory(dir); if (Directory.Exists(alt) && File.Exists(Path.Combine(alt, List))) Wipe(alt); Directory.CreateDirectory(alt); var log = new List<string>();
      var old = IsApp(dir) ? Mine(dir) : new string[0]; var gone = new List<string>();
      try { foreach (var x in old) { Move(Path.Combine(dir, x), Path.Combine(alt, x)); gone.Add(x); } foreach (var x in names) { Move(Path.Combine(neu, x), Path.Combine(dir, x)); log.Add(x); } }
      catch { foreach (var x in log) try { Move(Path.Combine(dir, x), Path.Combine(neu, x)); } catch { } foreach (var x in gone) try { Move(Path.Combine(alt, x), Path.Combine(dir, x)); } catch { } throw; }
      try { Wipe(alt); } catch { }
    } finally { if (ours) try { Wipe(neu); } catch { } }
    progress(0.98); Link(MenuLnk, dir); if (desktop) Link(DeskLnk, dir);
    using (var k = Registry.CurrentUser.CreateSubKey(UninstKey)) { var u = "\"" + Path.Combine(dir, "Uninstall.exe") + "\""; k.SetValue("DisplayName", "Schleimi"); k.SetValue("Publisher", "Schleimi"); k.SetValue("DisplayIcon", Path.Combine(dir, "Schleimi.exe")); k.SetValue("InstallLocation", dir); k.SetValue("UninstallString", u); k.SetValue("QuietUninstallString", u + " /S"); k.SetValue("URLInfoAbout", "https://github.com/cmmielhcs/schleimi"); k.SetValue("EstimatedSize", (int)(size / 1024), RegistryValueKind.DWord); k.SetValue("NoModify", 1, RegistryValueKind.DWord); k.SetValue("NoRepair", 1, RegistryValueKind.DWord); }
    if (autostart) using (var k = Registry.CurrentUser.CreateSubKey(RunKey)) k.SetValue(RunName, "\"" + Path.Combine(dir, "Schleimi.exe") + "\" --autostart"); progress(1);
  }
  static string[] Mine(string dir) { return File.ReadAllLines(Path.Combine(dir, List)).Where(x => x.Length > 0 && x != "." && x != ".." && x.IndexOfAny(Path.GetInvalidFileNameChars()) < 0 && (File.Exists(Path.Combine(dir, x)) || Directory.Exists(Path.Combine(dir, x)))).ToArray(); }
  static void Link(string lnk, string dir) { Directory.CreateDirectory(Path.GetDirectoryName(lnk)); dynamic sh = Activator.CreateInstance(Type.GetTypeFromProgID("WScript.Shell")); dynamic s = sh.CreateShortcut(lnk); s.TargetPath = Path.Combine(dir, "Schleimi.exe"); s.WorkingDirectory = dir; s.Description = L("Dein Schleim für den Desktop", "Your desktop slime"); s.Save(); }
  static bool Points(string lnk, string dir) { try { if (!File.Exists(lnk)) return false; dynamic sh = Activator.CreateInstance(Type.GetTypeFromProgID("WScript.Shell")); string t = sh.CreateShortcut(lnk).TargetPath; return t.StartsWith(dir + "\\", StringComparison.OrdinalIgnoreCase); } catch { return false; } }

  // Bittet Schleimi, sich zu beenden, und wartet; nur Programme aus dem App-Ordner werden notfalls beendet.
  static List<Process> Running(string dir) { var l = new List<Process>(); foreach (var n in new[] { "Schleimi", "SchleimiHelper" }) foreach (var p in Process.GetProcessesByName(n)) try { if (p.MainModule.FileName.StartsWith(dir + "\\", StringComparison.OrdinalIgnoreCase)) l.Add(p); } catch { } return l; }
  public static void Quit(string dir) { if (Running(dir).Count == 0) return; Ask(dir); for (int i = 0; i < 25 && Running(dir).Count > 0; i++) Thread.Sleep(300); foreach (var p in Running(dir)) try { p.Kill(); p.WaitForExit(3000); } catch { } }
  static void Ask(string dir) { try { using (var p = Process.Start(new ProcessStartInfo(Path.Combine(dir, "Schleimi.exe"), "--quit") { UseShellExecute = false, WorkingDirectory = dir })) p.WaitForExit(6000); } catch { } }
  public static void Start(string dir) { Ask(dir); Thread.Sleep(1500); Process.Start(new ProcessStartInfo(Path.Combine(dir, "Schleimi.exe")) { UseShellExecute = false, WorkingDirectory = dir }); }

  // ---- Entfernen ----
  public static void Uninstall(string dir, bool data, Action<double> progress) {
    if (!IsApp(dir)) throw new Problem(L("Hier ist Schleimi nicht installiert.", "Schleimi is not installed here.")); Quit(dir); progress(0.2);
    foreach (var l in new[] { DeskLnk, MenuLnk }) if (Points(l, dir)) File.Delete(l);
    using (var k = Registry.CurrentUser.OpenSubKey(RunKey, true)) if (k != null) { var v = k.GetValue(RunName) as string; if (v != null && v.IndexOf(dir + "\\", StringComparison.OrdinalIgnoreCase) >= 0) k.DeleteValue(RunName); }
    var names = Mine(dir); int i = 0; foreach (var n in names.Where(x => x != List)) { var p = Path.Combine(dir, n); if (Directory.Exists(p)) Wipe(p); else for (int t = 0; ; t++) try { File.Delete(p); break; } catch { if (t > 15) throw; Thread.Sleep(300); } progress(0.2 + 0.7 * ++i / names.Length); }
    File.Delete(Path.Combine(dir, List)); try { Directory.Delete(dir); } catch (IOException) { } // eigene Dateien des Nutzers bleiben liegen
    if (Test == null) { var cls = @"Software\Classes\schleimi"; bool mine; using (var k = Registry.CurrentUser.OpenSubKey(cls + @"\shell\open\command")) { var v = k == null ? null : k.GetValue("") as string; mine = v != null && v.IndexOf(dir + "\\", StringComparison.OrdinalIgnoreCase) >= 0; } if (mine) Registry.CurrentUser.DeleteSubKeyTree(cls, false); } // Einladungslinks schleimi://
    using (var k = Registry.CurrentUser.OpenSubKey(UninstKey)) if (k == null || !string.Equals(k.GetValue("InstallLocation") as string, dir, StringComparison.OrdinalIgnoreCase)) data = data && k != null; else { k.Close(); Registry.CurrentUser.DeleteSubKeyTree(UninstKey, false); }
    if (data && File.Exists(Path.Combine(DataDir, "settings.json"))) Wipe(DataDir); progress(1);
  }

  static string Arg(string[] a, string n) { var x = a.FirstOrDefault(s => s.StartsWith(n, StringComparison.OrdinalIgnoreCase)); return x == null ? null : x.Substring(n.Length); }
  [STAThread] static int Main(string[] a) {
    try {
      if (a.Length == 3 && a[0] == "/pack") { Pack(a[1], a[2]); return 0; }
      if (a.Length == 2 && a[0] == "/shot") { UI.Shots(a[1]); return 0; }
      bool silent = a.Contains("/S", StringComparer.OrdinalIgnoreCase); var from = Arg(a, "/from=");
      if (HasPack) { var d = Fix(Arg(a, "/D=") ?? DefaultDir()); if (silent) { Install(d, true, a.Contains("/autostart"), p => { }, () => false); return 0; } return UI.Run(false, d); }
      if (from == null) { var dir = Path.GetDirectoryName(Me); if (!IsApp(dir)) throw new Problem(L("Das Installationspaket fehlt oder ist unvollständig. Bitte lade den Installer noch einmal herunter.", "The setup package is missing or incomplete. Please download the installer again."));
        var t = Path.Combine(Path.GetTempPath(), "Schleimi-Uninstall-" + Guid.NewGuid().ToString("N").Substring(0, 8) + ".exe"); File.Copy(Me, t); var c = Process.Start(new ProcessStartInfo(t, "\"/from=" + dir + "\"" + (silent ? " /S" : "")) { UseShellExecute = false, WorkingDirectory = Path.GetTempPath() }); return 0; }
      try { Thread.Sleep(400); if (silent) { Uninstall(from, false, p => { }); return 0; } return UI.Run(true, from); }
      finally { Process.Start(new ProcessStartInfo("cmd.exe", "/d /c ping -n 3 127.0.0.1 >nul & del \"" + Me + "\"") { CreateNoWindow = true, UseShellExecute = false }); }
    } catch (Exception e) { if (a.Contains("/S") || a.Contains("/pack") || a.Contains("/shot")) { Console.Error.WriteLine(e); try { File.WriteAllText(Path.Combine(Path.GetTempPath(), "Schleimi-Setup.log"), e.ToString()); } catch { } } else UI.Error(Say(e)); return 1; }
  }
  public static string Say(Exception e) { if (e is Problem) return e.Message; if (e is UnauthorizedAccessException) return L("Auf diesen Ordner darf ich nicht schreiben. Bitte wähle einen anderen.", "I'm not allowed to write to this folder. Please choose another one."); if (e is InvalidDataException) return L("Der Installer ist beschädigt. Bitte lade ihn noch einmal herunter.", "The installer is damaged. Please download it again."); return e.Message; }
}

static class UI {
  const string X = @"<Window xmlns='http://schemas.microsoft.com/winfx/2006/xaml/presentation' xmlns:x='http://schemas.microsoft.com/winfx/2006/xaml' Title='Schleimi' Width='560' SizeToContent='Height' ResizeMode='CanMinimize' WindowStartupLocation='CenterScreen' Background='#F3F0FA' Foreground='#2B2440' FontFamily='Segoe UI Variable Text, Segoe UI' FontSize='14.5' UseLayoutRounding='True'>
<Window.Resources>
 <Style TargetType='Button'><Setter Property='Foreground' Value='#2B2440'/><Setter Property='FontWeight' Value='Bold'/><Setter Property='Background' Value='White'/><Setter Property='Cursor' Value='Hand'/><Setter Property='Template'><Setter.Value><ControlTemplate TargetType='Button'>
  <Grid><Border CornerRadius='13' Background='#2B2440' Margin='0,3,0,0'/><Border x:Name='b' CornerRadius='13' BorderThickness='2.5' BorderBrush='#2B2440' Background='{TemplateBinding Background}' Margin='0,0,0,3' Padding='18,8'><ContentPresenter HorizontalAlignment='Center' VerticalAlignment='Center'/></Border><Border x:Name='f' CornerRadius='16' BorderThickness='2' BorderBrush='#7A5AE0' Margin='-4' Visibility='Hidden'/></Grid>
  <ControlTemplate.Triggers><Trigger Property='IsPressed' Value='True'><Setter TargetName='b' Property='Margin' Value='0,3,0,0'/></Trigger><Trigger Property='IsMouseOver' Value='True'><Setter TargetName='b' Property='Opacity' Value='0.93'/></Trigger><Trigger Property='IsKeyboardFocused' Value='True'><Setter TargetName='f' Property='Visibility' Value='Visible'/></Trigger><Trigger Property='IsEnabled' Value='False'><Setter Property='Opacity' Value='0.5'/></Trigger></ControlTemplate.Triggers></ControlTemplate></Setter.Value></Setter></Style>
 <Style TargetType='CheckBox'><Setter Property='Foreground' Value='#2B2440'/><Setter Property='Cursor' Value='Hand'/><Setter Property='Margin' Value='0,11'/><Setter Property='Template'><Setter.Value><ControlTemplate TargetType='CheckBox'>
  <DockPanel Background='Transparent'><Border x:Name='t' DockPanel.Dock='Right' Width='50' Height='28' CornerRadius='14' BorderThickness='2.5' BorderBrush='#2B2440' Background='#CFC7E2'><Border x:Name='k' Width='18' Height='18' CornerRadius='9' Background='White' BorderThickness='2' BorderBrush='#2B2440' HorizontalAlignment='Left' Margin='2,0'/></Border><ContentPresenter VerticalAlignment='Center' Margin='0,0,14,0'/></DockPanel>
  <ControlTemplate.Triggers><Trigger Property='IsChecked' Value='True'><Setter TargetName='t' Property='Background' Value='#54D8A5'/><Setter TargetName='k' Property='HorizontalAlignment' Value='Right'/></Trigger><Trigger Property='IsKeyboardFocused' Value='True'><Setter TargetName='t' Property='BorderBrush' Value='#7A5AE0'/></Trigger></ControlTemplate.Triggers></ControlTemplate></Setter.Value></Setter></Style>
 <Style x:Key='line' TargetType='Border'><Setter Property='Height' Value='1'/><Setter Property='Background' Value='#DDD6EC'/></Style>
</Window.Resources>
<StackPanel x:Name='root' Margin='40,22,40,30' Background='#F3F0FA'>
 <Image x:Name='img' Width='136' Height='136' RenderOptions.BitmapScalingMode='HighQuality' RenderTransformOrigin='0.5,0.94'><Image.RenderTransform><ScaleTransform/></Image.RenderTransform></Image>
 <TextBlock x:Name='title' FontSize='27' FontWeight='Bold' TextAlignment='Center' TextWrapping='Wrap' Margin='0,8,0,4'/>
 <TextBlock x:Name='sub' Foreground='#6A6285' TextAlignment='Center' TextWrapping='Wrap' Margin='0,0,0,18' LineHeight='21'/>
 <Border x:Name='card' Background='#FFFDF9' BorderBrush='#DDD6EC' BorderThickness='2' CornerRadius='18' Padding='18,4' Margin='0,0,0,20'><StackPanel>
  <DockPanel x:Name='dirRow' Margin='0,10'><Button x:Name='pick' DockPanel.Dock='Right' VerticalAlignment='Center'/><StackPanel Margin='0,0,14,0'><TextBlock x:Name='dirCap'/><TextBlock x:Name='dir' Foreground='#6A6285' FontSize='12.5' TextWrapping='Wrap'/></StackPanel></DockPanel>
  <Border x:Name='l1' Style='{StaticResource line}'/><CheckBox x:Name='c1'/><Border x:Name='l2' Style='{StaticResource line}'/><CheckBox x:Name='c2'/></StackPanel></Border>
 <ProgressBar x:Name='bar' Height='26' Maximum='1' Margin='0,0,0,20'><ProgressBar.Template><ControlTemplate TargetType='ProgressBar'><Border CornerRadius='13' BorderThickness='2.5' BorderBrush='#2B2440' Background='White'><Grid x:Name='PART_Track' Margin='2'><Border x:Name='PART_Indicator' HorizontalAlignment='Left' CornerRadius='8' Background='#54D8A5'/></Grid></Border></ControlTemplate></ProgressBar.Template></ProgressBar>
 <StackPanel Orientation='Horizontal' HorizontalAlignment='Center'><Button x:Name='no' MinWidth='130' Margin='0,0,12,0'/><Button x:Name='go' MinWidth='170' Background='#54D8A5' IsDefault='True'/></StackPanel>
</StackPanel></Window>";
  static string L(string a, string b) { return Core.L(a, b); }
  class V { public Window w; public T G<T>(string n) where T : class { return (T)w.FindName(n); } public void T(string n, string t) { G<TextBlock>(n).Text = t; } public void Show(string n, bool v) { ((UIElement)w.FindName(n)).Visibility = v ? Visibility.Visible : Visibility.Collapsed; } }
  static V Make() { var v = new V { w = (Window)XamlReader.Parse(X) }; var i = new BitmapImage(); i.BeginInit(); i.CacheOption = BitmapCacheOption.OnLoad; i.StreamSource = Assembly.GetExecutingAssembly().GetManifestResourceStream("slime.png"); i.EndInit(); v.G<Image>("img").Source = i; v.w.Icon = i; return v; }
  static void Page(V v, string t, string s, bool card, bool bar, string no, string go) { v.T("title", t); v.T("sub", s); v.Show("card", card); v.Show("bar", bar); v.Show("no", no != null); v.Show("go", go != null); v.G<Button>("no").Content = no; v.G<Button>("go").Content = go; }
  static void Start(V v, bool un, string dir) {
    v.T("dirCap", L("Ordner", "Folder")); v.T("dir", dir); v.G<Button>("pick").Content = L("Ändern", "Change");
    if (un) { v.Show("dirRow", false); v.Show("l1", false); v.Show("l2", false); v.Show("c2", false); v.G<CheckBox>("c1").Content = L("Auch Einstellungen, Notizen und Timer löschen", "Also delete settings, notes and timers"); Page(v, L("Schleimi entfernen?", "Remove Schleimi?"), L("Er packt dann seine Sachen und verlässt deinen PC.", "He'll pack his things and leave your PC."), true, false, L("Behalten", "Keep him"), L("Entfernen", "Remove")); return; }
    bool up = Core.IsApp(dir); v.G<CheckBox>("c1").Content = L("Verknüpfung auf dem Desktop", "Desktop shortcut"); v.G<CheckBox>("c1").IsChecked = true; v.G<CheckBox>("c2").Content = L("Mit Windows starten", "Start with Windows");
    Page(v, up ? L("Schleimi erneuern", "Refresh Schleimi") : L("Schleimi zieht ein", "Schleimi is moving in"), up ? L("Er ist schon da. Deine Einstellungen bleiben erhalten.", "He's already here. Your settings are kept.") : L("Ein Schleim für deinen Desktop, der auf deine Stimme hört. Braucht etwa 1 GB Platz.", "A slime for your desktop that listens to your voice. Needs about 1 GB of space."), true, false, null, up ? L("Erneuern", "Refresh") : L("Installieren", "Install"));
  }
  static void Work(V v, bool un) { Page(v, un ? L("Er packt …", "He's packing …") : L("Er macht es sich gemütlich …", "He's settling in …"), un ? L("Gleich ist er weg.", "He'll be gone in a moment.") : L("Das dauert meist unter einer Minute.", "This usually takes less than a minute."), false, true, un ? null : L("Abbrechen", "Cancel"), null); }
  static void Done(V v, bool un) { if (un) Page(v, L("Mach's gut!", "Goodbye!"), L("Schleimi ist ausgezogen. Er kommt jederzeit gern zurück.", "Schleimi has moved out. He'd love to come back anytime."), false, false, null, L("Schließen", "Close")); else Page(v, L("Schleimi ist da!", "Schleimi is here!"), L("Mit einem Rechtsklick auf ihn öffnest du sein Menü. Mikrofon und Namen stellst du in den Einstellungen ein.", "Right-click him to open his menu. Set up your microphone and his name in the settings."), false, false, L("Später", "Later"), L("Los geht's", "Let's go")); }
  static void Fail(V v, string m) { Page(v, L("Das hat nicht geklappt", "That didn't work"), m, false, false, L("Schließen", "Close"), L("Nochmal", "Try again")); }

  public static void Error(string m) { var app = Application.Current ?? new Application(); var v = Make(); Page(v, L("Das hat nicht geklappt", "That didn't work"), m, false, false, null, L("Schließen", "Close")); v.G<Button>("go").Click += (s, e) => v.w.Close(); v.w.ShowDialog(); }
  public static int Run(bool un, string dir) {
    var app = new Application(); var v = Make(); int state = 0; bool cancel = false; int code = 1; string at = "start"; Start(v, un, dir); var d = v.w.Dispatcher;
    v.w.Loaded += (s, e) => { var a = new DoubleAnimation(1, 1.05, TimeSpan.FromSeconds(.75)) { AutoReverse = true, RepeatBehavior = RepeatBehavior.Forever, EasingFunction = new SineEase { EasingMode = EasingMode.EaseInOut } }; var b = a.Clone(); b.To = .95; var t = (ScaleTransform)((Image)v.w.FindName("img")).RenderTransform; if (SystemParameters.ClientAreaAnimation) { t.BeginAnimation(ScaleTransform.ScaleXProperty, a); t.BeginAnimation(ScaleTransform.ScaleYProperty, b); } v.w.Activate(); };
    v.G<Button>("pick").Click += (s, e) => { using (var f = new System.Windows.Forms.FolderBrowserDialog { Description = L("Wo soll Schleimi wohnen?", "Where should Schleimi live?") }) if (f.ShowDialog() == System.Windows.Forms.DialogResult.OK) try { dir = Core.Fix(f.SelectedPath); Start(v, false, dir); } catch (Exception x) { Fail(v, Core.Say(x)); at = "fail"; } };
    Action work = () => { bool c1 = v.G<CheckBox>("c1").IsChecked == true, c2 = v.G<CheckBox>("c2").IsChecked == true; state = 1; at = "work"; cancel = false; v.G<ProgressBar>("bar").Value = 0; v.G<Button>("no").IsEnabled = true; Work(v, un); double last = 0;
      Action<double> pr = p => { if (p - last < .004 && p < 1) return; last = p; d.BeginInvoke((Action)(() => { v.G<ProgressBar>("bar").Value = p; if (p > .955) v.G<Button>("no").IsEnabled = false; })); };
      new Thread(() => { Exception er = null; try { if (un) Core.Uninstall(dir, c1, pr); else Core.Install(dir, c1, c2, pr, () => cancel); } catch (Exception x) { er = x; }
        d.BeginInvoke((Action)(() => { state = 0; if (er is OperationCanceledException) { at = "start"; v.w.Close(); } else if (er != null) { at = "fail"; Fail(v, Core.Say(er)); } else { code = 0; at = "done"; Done(v, un); } v.G<Button>("go").Focus(); })); }) { IsBackground = false }.Start(); };
    v.G<Button>("go").Click += (s, e) => { if (at == "start") work(); else if (at == "fail") { at = "start"; Start(v, un, dir); } else { v.w.Hide(); if (!un) try { Core.Start(dir); } catch (Exception x) { MessageBox.Show(Core.Say(x), "Schleimi"); } v.w.Close(); } };
    v.G<Button>("no").Click += (s, e) => { if (state == 1) { cancel = true; v.G<Button>("no").IsEnabled = false; } else v.w.Close(); };
    v.w.Closing += (s, e) => { if (state == 1) { e.Cancel = true; if (!un) { cancel = true; v.G<Button>("no").IsEnabled = false; } } };
    app.Run(v.w); return code;
  }
  public static void Shots(string o) { Directory.CreateDirectory(o); foreach (var de in new[] { true, false }) { Core.Lang = de; int i = 0;
      foreach (var f in new Action<V>[] { v => Start(v, false, @"C:\Users\Name\AppData\Local\Programs\Schleimi"), v => { Work(v, false); v.G<ProgressBar>("bar").Value = .62; }, v => Done(v, false), v => Fail(v, L("Auf diesen Ordner darf ich nicht schreiben. Bitte wähle einen anderen.", "I'm not allowed to write to this folder. Please choose another one.")), v => Start(v, true, "x"), v => Done(v, true) }) {
        var v = Make(); f(v); v.w.ShowInTaskbar = false; v.w.ShowActivated = false; v.w.WindowStartupLocation = WindowStartupLocation.Manual; v.w.Left = -9000; v.w.Top = -9000; v.w.Show(); v.w.UpdateLayout(); var r = v.G<StackPanel>("root"); var c = (FrameworkElement)v.w.Content; var b = new RenderTargetBitmap((int)v.w.ActualWidth, (int)(c.ActualHeight + 52), 96, 96, PixelFormats.Pbgra32); var dv = new DrawingVisual(); using (var g = dv.RenderOpen()) g.DrawRectangle(v.w.Background, null, new Rect(0, 0, 2000, 2000)); b.Render(dv); b.Render(c); var p = new PngBitmapEncoder(); p.Frames.Add(BitmapFrame.Create(b)); using (var s = File.Create(Path.Combine(o, (de ? "de" : "en") + i++ + ".png"))) p.Save(s); v.w.Close(); } } }
}

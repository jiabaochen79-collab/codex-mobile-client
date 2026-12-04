using System;
using System.Web.Script.Serialization;

internal static class DesktopStartupFixture {
    private static int Main(string[] args) {
        if (args.Length == 1 && args[0] == "--protect") {
            Console.In.ReadToEnd(); System.Threading.Thread.Sleep(250);
            Console.Write("protected-startup-descriptor"); return 0;
        }
        Console.Write(new JavaScriptSerializer().Serialize(new {
            appServerVersion = "fixture-version",
            configRequirements = new { requirements = new { managed = true } },
            args = args,
            cliOverride = Environment.GetEnvironmentVariable("CODEX_CLI_PATH")
        }));
        Console.Error.Write("startup diagnostic");
        return Array.IndexOf(args, "--startup-sign-out") >= 0 ? 9 : 0;
    }
}

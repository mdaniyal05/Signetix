using System;
using System.Diagnostics;
using System.IO;
using System.Net;
using System.Threading;

namespace Signetix
{
    static class Launcher
    {
        const string AppUrl = "http://localhost:5173/";
        const string BackendHealth = "http://localhost:8080/";
        const string MlHealth = "http://localhost:8000/health";
        const string FrontendHealth = "http://localhost:5173/";

        static int Main(string[] args)
        {
            bool stop = false;
            foreach (string arg in args)
            {
                string value = arg.ToLowerInvariant();
                if (value == "--stop" || value == "-stop" || value == "/stop") stop = true;
            }

            string repoRoot = FindRepoRoot();
            if (repoRoot == null)
            {
                Console.WriteLine("Could not find docker-compose.yml above " + BaseDir() + ".");
                Console.WriteLine("Keep Signetix.exe inside the Signetix repository.");
                return Hold(1);
            }

            if (stop)
            {
                Console.WriteLine("Stopping Signetix...");
                int stopCode = RunInherited("docker", "compose down", repoRoot);
                return Hold(stopCode);
            }

            Console.WriteLine("Signetix launcher");
            Console.WriteLine("Repository: " + repoRoot);
            Console.WriteLine();

            Console.WriteLine("[1/4] Checking Docker...");
            if (!EnsureDocker())
            {
                Console.WriteLine("Docker is not available. Start Docker Desktop and try again.");
                return Hold(1);
            }

            Console.WriteLine("[2/4] Building and starting services...");
            int upCode = RunInherited("docker", "compose up -d --build", repoRoot);
            if (upCode != 0)
            {
                Console.WriteLine("docker compose failed. See the output above.");
                return Hold(upCode);
            }

            Console.WriteLine("[3/4] Waiting for services to become healthy...");
            bool backend = WaitForHttp("backend", BackendHealth, 180);
            bool ml = WaitForHttp("ml", MlHealth, 180);
            bool frontend = WaitForHttp("frontend", FrontendHealth, 180);

            if (backend && ml && frontend)
            {
                Console.WriteLine("[4/4] All services healthy. Opening " + AppUrl);
                OpenBrowser(AppUrl);
                return Hold(0);
            }

            Console.WriteLine("Some services did not become healthy in time:");
            Console.WriteLine("  backend  " + (backend ? "ok" : "not ready"));
            Console.WriteLine("  ml       " + (ml ? "ok" : "not ready"));
            Console.WriteLine("  frontend " + (frontend ? "ok" : "not ready"));
            Console.WriteLine("Check logs with: docker compose logs");
            return Hold(1);
        }

        static bool EnsureDocker()
        {
            if (DockerReady()) return true;

            string desktop = FindDockerDesktop();
            if (desktop == null)
            {
                Console.WriteLine("  Docker Desktop was not found in its default location.");
                return false;
            }

            Console.WriteLine("  Docker is not running. Starting Docker Desktop...");
            try
            {
                Process process = new Process();
                process.StartInfo.FileName = desktop;
                process.StartInfo.UseShellExecute = true;
                process.Start();
            }
            catch (Exception ex)
            {
                Console.WriteLine("  Could not start Docker Desktop: " + ex.Message);
                return false;
            }

            DateTime deadline = DateTime.UtcNow.AddSeconds(150);
            while (DateTime.UtcNow < deadline)
            {
                Thread.Sleep(5000);
                if (DockerReady())
                {
                    Console.WriteLine("  Docker is ready.");
                    return true;
                }
            }
            return false;
        }

        static bool DockerReady()
        {
            try
            {
                Process process = new Process();
                process.StartInfo.FileName = "docker";
                process.StartInfo.Arguments = "info";
                process.StartInfo.UseShellExecute = false;
                process.StartInfo.RedirectStandardOutput = true;
                process.StartInfo.RedirectStandardError = true;
                process.StartInfo.CreateNoWindow = true;
                process.Start();
                process.StandardOutput.ReadToEnd();
                process.StandardError.ReadToEnd();
                process.WaitForExit();
                return process.ExitCode == 0;
            }
            catch
            {
                return false;
            }
        }

        static string FindDockerDesktop()
        {
            string[] candidates = new string[]
            {
                Combine(Environment.GetEnvironmentVariable("ProgramFiles"), "Docker\\Docker\\Docker Desktop.exe"),
                Combine(Environment.GetEnvironmentVariable("ProgramW6432"), "Docker\\Docker\\Docker Desktop.exe"),
                Combine(Environment.GetEnvironmentVariable("LocalAppData"), "Docker\\Docker Desktop.exe")
            };
            foreach (string candidate in candidates)
            {
                if (!string.IsNullOrEmpty(candidate) && File.Exists(candidate)) return candidate;
            }
            return null;
        }

        static string Combine(string root, string tail)
        {
            if (string.IsNullOrEmpty(root)) return null;
            return Path.Combine(root, tail);
        }

        static int RunInherited(string file, string arguments, string workingDir)
        {
            try
            {
                Process process = new Process();
                process.StartInfo.FileName = file;
                process.StartInfo.Arguments = arguments;
                process.StartInfo.WorkingDirectory = workingDir;
                process.StartInfo.UseShellExecute = false;
                process.Start();
                process.WaitForExit();
                return process.ExitCode;
            }
            catch (Exception ex)
            {
                Console.WriteLine("  Failed to run " + file + " " + arguments + ": " + ex.Message);
                return 1;
            }
        }

        static bool WaitForHttp(string name, string url, int timeoutSeconds)
        {
            DateTime deadline = DateTime.UtcNow.AddSeconds(timeoutSeconds);
            while (DateTime.UtcNow < deadline)
            {
                if (HttpOk(url))
                {
                    Console.WriteLine("  " + name + " ready");
                    return true;
                }
                Thread.Sleep(3000);
            }
            return false;
        }

        static bool HttpOk(string url)
        {
            try
            {
                HttpWebRequest request = (HttpWebRequest)WebRequest.Create(url);
                request.Method = "GET";
                request.Timeout = 5000;
                request.AllowAutoRedirect = true;
                using (HttpWebResponse response = (HttpWebResponse)request.GetResponse())
                {
                    int code = (int)response.StatusCode;
                    return code >= 200 && code < 400;
                }
            }
            catch
            {
                return false;
            }
        }

        static void OpenBrowser(string url)
        {
            try
            {
                Process process = new Process();
                process.StartInfo.FileName = url;
                process.StartInfo.UseShellExecute = true;
                process.Start();
            }
            catch (Exception ex)
            {
                Console.WriteLine("  Open " + url + " manually: " + ex.Message);
            }
        }

        static string FindRepoRoot()
        {
            DirectoryInfo current = new DirectoryInfo(BaseDir());
            while (current != null)
            {
                if (File.Exists(Path.Combine(current.FullName, "docker-compose.yml"))) return current.FullName;
                current = current.Parent;
            }
            return null;
        }

        static string BaseDir()
        {
            return AppDomain.CurrentDomain.BaseDirectory;
        }

        static int Hold(int code)
        {
            Console.WriteLine();
            Console.WriteLine("Press Enter to close.");
            try { Console.ReadLine(); } catch { }
            return code;
        }
    }
}

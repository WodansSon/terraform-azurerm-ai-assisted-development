using System;
using System.Diagnostics;
using System.Globalization;
using System.IO;
using System.Linq;
using System.Runtime.InteropServices;
using System.Threading;
using Microsoft.Win32.SafeHandles;

public static class WorkbenchLinuxProcess
{
    [DllImport("libc", SetLastError = true)]
    private static extern int open(string path, int flags);
    [DllImport("libc", SetLastError = true)]
    private static extern int kill(int pid, int signal);
    [DllImport("libc", SetLastError = true)]
    private static extern int pidfd_send_signal(int fd, int signal, IntPtr info, uint flags);
    [DllImport("libc", SetLastError = true)]
    private static extern long syscall(long number, int fd, int signal, IntPtr info, uint flags);

    private static (char State, int Parent, ulong Start) Stat(string directory)
    {
        string stat = File.ReadAllText(directory + "/stat");
        // comm (field 2) may contain spaces, newlines, and closing parentheses.
        string[] fields = stat.Substring(stat.LastIndexOf(')') + 2).Split(' ');
        return (fields[0].Single(), int.Parse(fields[1], CultureInfo.InvariantCulture),
            ulong.Parse(fields[19], CultureInfo.InvariantCulture));
    }

    private static string Identity(string directory)
    {
        var boot = Guid.ParseExact(File.ReadAllText("/proc/sys/kernel/random/boot_id").Trim(), "D");
        return $"linux:{boot:D}:{Stat(directory).Start.ToString(CultureInfo.InvariantCulture)}";
    }

    public static string OwnerStart(int pid)
    {
        try { return Identity("/proc/" + pid); }
        catch (IOException) when (kill(pid, 0) == -1 && Marshal.GetLastPInvokeError() == 3) { return null; }
    }

    private static SafeFileHandle Pin(int pid)
    {
        int fd = open("/proc/" + pid, 0);
        if (fd < 0) throw new IOException("Cannot pin the process identity.");
        return new SafeFileHandle((IntPtr)fd, true);
    }

    private static string DirectoryOf(SafeFileHandle handle) => "/proc/self/fd/" + handle.DangerousGetHandle().ToInt32();

    private static void Signal(SafeFileHandle handle, int signal)
    {
        int fd = handle.DangerousGetHandle().ToInt32();
        long result;
        try { result = pidfd_send_signal(fd, signal, IntPtr.Zero, 0); }
        catch (EntryPointNotFoundException) when (RuntimeInformation.ProcessArchitecture is Architecture.X64 or Architecture.Arm64)
        {
            // Older libc on these Linux ABIs lacks the wrapper for SYS_pidfd_send_signal.
            result = syscall(424, fd, signal, IntPtr.Zero, 0);
        }
        if (result != 0 && Marshal.GetLastPInvokeError() != 3) throw new IOException("Cannot signal the verified process.");
    }

    private static void CancelChildren(string directory, int parent, Stopwatch timer)
    {
        var children = Directory.GetDirectories(directory + "/task")
            .SelectMany(task => File.ReadAllText(task + "/children").Split(' ', StringSplitOptions.RemoveEmptyEntries))
            .Select(value => int.Parse(value, CultureInfo.InvariantCulture)).Distinct().ToArray();
        foreach (int child in children)
        {
            if (child == Environment.ProcessId) continue;
            using var handle = Pin(child);
            string pinned = DirectoryOf(handle);
            var stat = Stat(pinned);
            if (stat.Parent != parent) throw new IOException("Cancellation child ownership changed.");
            if (stat.State == 'Z') continue;
            bool resume = stat.State != 'T' && stat.State != 't';
            try
            {
                // Stop the verified child before discovering its descendants. Signal the
                // same kernel handle throughout, never a PID that could be recycled.
                Signal(handle, 19);
                while (!Directory.GetDirectories(pinned + "/task").All(task => Stat(task).State is 'T' or 't' or 'Z'))
                {
                    if (timer.Elapsed.TotalSeconds > 5) throw new IOException("The verified child did not stop.");
                    Thread.Sleep(5);
                }
                CancelChildren(pinned, child, timer);
                Signal(handle, 9);
                resume = false;
            }
            finally { if (resume) Signal(handle, 18); }
        }
    }

    public static void CancelOwnedChildren(int owner, string expectedIdentity)
    {
        using var root = Pin(owner);
        string directory = DirectoryOf(root);
        if (Stat("/proc/self").Parent != owner || Identity(directory) != expectedIdentity)
            throw new IOException("Cancellation requires the current execution owner.");
        CancelChildren(directory, owner, Stopwatch.StartNew());
    }
}

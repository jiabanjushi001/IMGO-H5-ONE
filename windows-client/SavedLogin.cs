using System.ComponentModel;
using System.Runtime.InteropServices;

namespace Imgo.Desktop;

internal static class SavedLogin
{
    private const uint GenericCredential = 1;
    private const uint PersistOnThisComputer = 2;
    private const int NotFound = 1168;

    private static string ServerTarget(Uri server) => "IMGO/Login/" + server.GetLeftPart(UriPartial.Authority);

    private static string AccountTarget(Uri server, string account) => ServerTarget(server) + "/" +
        Convert.ToHexString(System.Security.Cryptography.SHA256.HashData(System.Text.Encoding.UTF8.GetBytes(account)));

    public static string[] ListAccounts(Uri server)
    {
        var prefix = ServerTarget(server) + "/";
        var accounts = new List<(string Account, long Written)>();
        if (CredEnumerate(prefix + "*", 0, out var count, out var pointer))
        {
            try
            {
                for (var i = 0; i < count; i++)
                {
                    var item = Marshal.PtrToStructure<Credential>(Marshal.ReadIntPtr(pointer, checked((int)i * nint.Size)));
                    if (item.Type == GenericCredential && item.UserName is { Length: > 0 } account)
                        accounts.Add((account, ((long)item.LastWritten.dwHighDateTime << 32) | (uint)item.LastWritten.dwLowDateTime));
                }
            }
            finally { CredFree(pointer); }
        }
        else
        {
            var error = Marshal.GetLastWin32Error();
            if (error != NotFound) throw new Win32Exception(error);
        }

        var sorted = accounts.OrderByDescending(item => item.Written).Select(item => item.Account).ToList();
        if (ReadTarget(ServerTarget(server)) is { } legacy && !sorted.Contains(legacy.Account, StringComparer.Ordinal))
            sorted.Add(legacy.Account);
        return sorted.ToArray();
    }

    public static string? Read(Uri server, string account)
    {
        if (ReadTarget(AccountTarget(server, account)) is { } saved && saved.Account == account) return saved.Password;
        return ReadTarget(ServerTarget(server)) is { } legacy && legacy.Account == account ? legacy.Password : null;
    }

    private static (string Account, string Password)? ReadTarget(string target)
    {
        if (!CredRead(target, GenericCredential, 0, out var pointer))
        {
            var error = Marshal.GetLastWin32Error();
            if (error == NotFound) return null;
            throw new Win32Exception(error);
        }
        try
        {
            var credential = Marshal.PtrToStructure<Credential>(pointer);
            return credential.UserName is { Length: > 0 } account && credential.BlobSize > 0 &&
                credential.BlobSize % sizeof(char) == 0 && credential.Blob != nint.Zero
                ? (account, Marshal.PtrToStringUni(credential.Blob, checked((int)credential.BlobSize / sizeof(char)))!)
                : null;
        }
        finally { CredFree(pointer); }
    }

    public static void Write(Uri server, string account, string password)
    {
        var pointer = Marshal.StringToCoTaskMemUni(password);
        try
        {
            var credential = new Credential
            {
                Type = GenericCredential,
                TargetName = AccountTarget(server, account),
                BlobSize = checked((uint)(password.Length * sizeof(char))),
                Blob = pointer,
                Persist = PersistOnThisComputer,
                UserName = account
            };
            if (!CredWrite(ref credential, 0)) throw new Win32Exception(Marshal.GetLastWin32Error());
        }
        finally { Marshal.ZeroFreeCoTaskMemUnicode(pointer); }
    }

    public static void Forget(Uri server, string account)
    {
        DeleteTarget(AccountTarget(server, account));
        if (ReadTarget(ServerTarget(server)) is { } legacy && legacy.Account == account)
            DeleteTarget(ServerTarget(server));
    }

    private static void DeleteTarget(string target)
    {
        if (CredDelete(target, GenericCredential, 0)) return;
        var error = Marshal.GetLastWin32Error();
        if (error != NotFound) throw new Win32Exception(error);
    }

    [StructLayout(LayoutKind.Sequential, CharSet = CharSet.Unicode)]
    private struct Credential
    {
        public uint Flags;
        public uint Type;
        public string TargetName;
        public string? Comment;
        public System.Runtime.InteropServices.ComTypes.FILETIME LastWritten;
        public uint BlobSize;
        public nint Blob;
        public uint Persist;
        public uint AttributeCount;
        public nint Attributes;
        public string? TargetAlias;
        public string UserName;
    }

    [DllImport("advapi32.dll", EntryPoint = "CredReadW", CharSet = CharSet.Unicode, SetLastError = true)]
    [return: MarshalAs(UnmanagedType.Bool)]
    private static extern bool CredRead(string target, uint type, uint flags, out nint credential);

    [DllImport("advapi32.dll", EntryPoint = "CredEnumerateW", CharSet = CharSet.Unicode, SetLastError = true)]
    [return: MarshalAs(UnmanagedType.Bool)]
    private static extern bool CredEnumerate(string filter, uint flags, out uint count, out nint credentials);

    [DllImport("advapi32.dll", EntryPoint = "CredWriteW", CharSet = CharSet.Unicode, SetLastError = true)]
    [return: MarshalAs(UnmanagedType.Bool)]
    private static extern bool CredWrite(ref Credential credential, uint flags);

    [DllImport("advapi32.dll", EntryPoint = "CredDeleteW", CharSet = CharSet.Unicode, SetLastError = true)]
    [return: MarshalAs(UnmanagedType.Bool)]
    private static extern bool CredDelete(string target, uint type, uint flags);

    [DllImport("advapi32.dll")]
    private static extern void CredFree(nint credential);
}

# 8. Não provado, e o roteiro do Windows (para o chief)

Parte da pesquisa [Ler a coleção do Anki com o Anki fechado, e saber se ele está aberto](../ponte-ler-a-colecao.md).

Três pontos não foram provados.

- `F_GETLK` no Mac: o mesmo código com o `struct flock` do Mac, contra o Anki de verdade. No Linux, foi contra a lib `anki` 26.11.
- A falha de substituição no Windows (W1).
- `RmGetList` como sinal de "perfil aberto" no Windows (W2).

**W1. Substituir um arquivo aberto como o SQLite abre.** Não precisa do Anki. Em PowerShell, numa pasta vazia:

```powershell
$d = Join-Path $env:TEMP ("ponte-w1-" + [guid]::NewGuid()); New-Item -ItemType Directory $d | Out-Null
$alvo = Join-Path $d "alvo.bin"; $novo = Join-Path $d "novo.bin"
Set-Content $alvo "velho"; Set-Content $novo "novo"
Add-Type -Namespace W -Name K -MemberDefinition '[DllImport("kernel32.dll", SetLastError=true, CharSet=CharSet.Unicode)] public static extern bool MoveFileExW(string a, string b, int f);'
# Abre como o SQLite abre: leitura, compartilhando leitura e escrita, sem compartilhar apagar/renomear
$h = [IO.File]::Open($alvo, 'Open', 'Read', [IO.FileShare]'ReadWrite')
$ok = [W.K]::MoveFileExW($novo, $alvo, 1); "com o arquivo aberto: ok=$ok erro=$([Runtime.InteropServices.Marshal]::GetLastWin32Error())"
$h.Close()
$ok = [W.K]::MoveFileExW($novo, $alvo, 1); "depois de fechar: ok=$ok conteudo=$(Get-Content $alvo)"
Remove-Item -Recurse $d
```

Espera-se `ok=False erro=5` (ou `32`) com o arquivo aberto e `ok=True conteudo=novo` depois de fechar. Se der `ok=True` com o arquivo aberto, a hipótese da [parte 7](7-riscos-dado-velho-e-corrupcao.md) cai.

**W2. `RmGetList` diz quem usa o `collection.anki2`.** Precisa de um **perfil de teste** e nunca de um perfil da pessoa. Crie um perfil "Teste Ponte" no Anki e rode o bloco abaixo com `$arquivo` apontando para `%APPDATA%\Anki2\Teste Ponte\collection.anki2`, em quatro estados:

- (a) o Anki fechado;
- (b) o Anki na tela de perfis;
- (c) o Anki com o perfil "Teste Ponte" aberto;
- (d) o Anki com outro perfil aberto.

```powershell
$arquivo = Join-Path $env:APPDATA "Anki2\Teste Ponte\collection.anki2"
Add-Type -TypeDefinition @'
using System; using System.Text; using System.Collections.Generic; using System.Runtime.InteropServices;
public static class Rm {
  [StructLayout(LayoutKind.Sequential)] public struct UP { public int Pid; public System.Runtime.InteropServices.ComTypes.FILETIME Inicio; }
  [StructLayout(LayoutKind.Sequential, CharSet=CharSet.Unicode)] public struct PI {
    public UP Processo; [MarshalAs(UnmanagedType.ByValTStr, SizeConst=256)] public string App;
    [MarshalAs(UnmanagedType.ByValTStr, SizeConst=64)] public string Servico; public int Tipo; public uint Estado; public uint Sessao;
    [MarshalAs(UnmanagedType.Bool)] public bool Reiniciavel; }
  [DllImport("rstrtmgr.dll", CharSet=CharSet.Unicode)] static extern int RmStartSession(out uint h, int f, StringBuilder k);
  [DllImport("rstrtmgr.dll")] static extern int RmEndSession(uint h);
  [DllImport("rstrtmgr.dll", CharSet=CharSet.Unicode)] static extern int RmRegisterResources(uint h, uint n, string[] a, uint na, UP[] p, uint ns, string[] s);
  [DllImport("rstrtmgr.dll")] static extern int RmGetList(uint h, out uint precisa, ref uint n, [In, Out] PI[] i, ref uint motivo);
  public static List<string> Quem(string caminho) {
    var r = new List<string>(); uint h; var k = new StringBuilder(64);
    int e = RmStartSession(out h, 0, k); if (e != 0) throw new Exception("RmStartSession " + e);
    try {
      e = RmRegisterResources(h, 1, new[] { caminho }, 0, null, 0, null); if (e != 0) throw new Exception("RmRegisterResources " + e);
      uint precisa = 0, n = 0, motivo = 0; e = RmGetList(h, out precisa, ref n, null, ref motivo);
      if (e == 234) { var i = new PI[precisa]; n = precisa; e = RmGetList(h, out precisa, ref n, i, ref motivo);
        if (e != 0) throw new Exception("RmGetList " + e);
        for (int j = 0; j < n; j++) r.Add(i[j].Processo.Pid + " | " + i[j].App); }
      else if (e != 0) throw new Exception("RmGetList " + e);
    } finally { RmEndSession(h); }
    return r; } }
'@
$quem = [Rm]::Quem($arquivo)
if ($quem.Count -eq 0) { "ninguém usa o arquivo" } else { $quem | ForEach-Object { $_; (Get-Process -Id ([int]($_ -split ' ')[0])).Path } }
```

Espera-se o seguinte. Em (a), (b) e (d), "ninguém usa o arquivo". Em (c), um PID cujo caminho é o programa do Anki: o `pythonw.exe` do `.venv` ou o filho do `aqt.run()` que o conserto já reconhece. Anote também quanto tempo a chamada leva. Se (c) vier vazio, o `RmGetList` não serve, e o plano B é `LockFileEx` com `LOCKFILE_FAIL_IMMEDIATELY` seguido de `UnlockFileEx`. O plano B tem uma janela de microssegundos em que um Anki abrindo falharia.


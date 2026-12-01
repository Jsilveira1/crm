# Servidor local do CRM (so para testar no seu computador). Nao precisa instalar nada.
# Uso:  powershell -ExecutionPolicy Bypass -File servidor-local.ps1 [-Porta 5500]
# Ou no VS Code: Terminal > Run Task > "CRM: servidor local"  (ou F5, que ja abre o navegador).
param([int]$Porta = 5500)
$raiz = $PSScriptRoot
Write-Host "Iniciando servidor do CRM..."
$l = New-Object System.Net.HttpListener
$l.Prefixes.Add("http://localhost:$Porta/")
try { $l.Start() } catch { Write-Host "Nao consegui abrir a porta $Porta (ja em uso?). Feche o outro servidor ou use -Porta 5501."; exit 1 }
Write-Host "Servindo $raiz em http://localhost:$Porta/  (Ctrl+C para parar)"
$tipos = @{ ".html" = "text/html; charset=utf-8"; ".js" = "application/javascript; charset=utf-8"; ".css" = "text/css; charset=utf-8";
  ".svg" = "image/svg+xml"; ".webmanifest" = "application/manifest+json"; ".png" = "image/png"; ".ico" = "image/x-icon" }
$raizCheia = [IO.Path]::GetFullPath($raiz).TrimEnd('\') + '\'
while ($l.IsListening) {
  $ctx = $l.GetContext()
  try {
    $p = [Uri]::UnescapeDataString($ctx.Request.Url.AbsolutePath.TrimStart('/'))
    if (-not $p) { $p = "index.html" }
    $f = [IO.Path]::GetFullPath((Join-Path $raiz $p))
    $ext = [IO.Path]::GetExtension($f).ToLower()
    # so entrega arquivos de dentro desta pasta e dos tipos do site (nada de .ps1, .md, .json etc.)
    if ($f.StartsWith($raizCheia, [StringComparison]::OrdinalIgnoreCase) -and $tipos.ContainsKey($ext) -and (Test-Path $f -PathType Leaf)) {
      $b = [IO.File]::ReadAllBytes($f)
      $ctx.Response.ContentType = $tipos[$ext]
      $ctx.Response.Headers.Add("Cache-Control", "no-store")
      $ctx.Response.OutputStream.Write($b, 0, $b.Length)
    } else { $ctx.Response.StatusCode = 404 }
    Write-Host ("{0} {1} {2}" -f (Get-Date -Format HH:mm:ss), $ctx.Response.StatusCode, $ctx.Request.Url.AbsolutePath)
  } catch { $ctx.Response.StatusCode = 500 } finally { $ctx.Response.Close() }
}

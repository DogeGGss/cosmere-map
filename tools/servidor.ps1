# Servidor local mínimo para probar el sitio sin instalar nada.
# Uso:  powershell -ExecutionPolicy Bypass -File tools/servidor.ps1   (luego abrir http://localhost:8080)
# Con -Guardar acepta además los terrenos de tools/relieves.html y las fotos de tools/fotos.html (sólo esos archivos).
param([int]$Port = 8080, [switch]$Guardar)

$root = (Resolve-Path (Join-Path $PSScriptRoot '..')).Path
$mime = @{
  '.html' = 'text/html; charset=utf-8'; '.js' = 'text/javascript; charset=utf-8'; '.css' = 'text/css; charset=utf-8'
  '.svg' = 'image/svg+xml'; '.json' = 'application/json'; '.png' = 'image/png'; '.jpg' = 'image/jpeg'
  '.webp' = 'image/webp'; '.ico' = 'image/x-icon'; '.md' = 'text/plain; charset=utf-8'
}

$listener = [System.Net.HttpListener]::new()
$listener.Prefixes.Add("http://localhost:$Port/")
$listener.Start()
Write-Host "Sirviendo $root en http://localhost:$Port/"

while ($listener.IsListening) {
  $ctx = $listener.GetContext()
  $res = $ctx.Response
  try {
    $path = [Uri]::UnescapeDataString($ctx.Request.Url.AbsolutePath.TrimStart('/'))
    if ($ctx.Request.HttpMethod -eq 'PUT') {
      # el encabezado propio impide que otra página web escriba acá: el navegador se lo bloquea
      if ($Guardar -and $ctx.Request.Headers['X-Relieves'] -eq '1' -and $path -cmatch '^(img/(terreno|ciudades)/[a-z0-9-]+\.webp|js/art/baked\.js)$') {
        $dest = Join-Path $root $path
        [void](New-Item -ItemType Directory -Force (Split-Path $dest))
        $out = [System.IO.File]::Create($dest)
        try { $ctx.Request.InputStream.CopyTo($out) } finally { $out.Close() }
        $res.StatusCode = 204
      } else { $res.StatusCode = 403 }
      continue
    }
    if ($path -eq '' -or $path.EndsWith('/')) { $path += 'index.html' }
    $file = [System.IO.Path]::GetFullPath((Join-Path $root $path))
    if ($file.StartsWith($root, [StringComparison]::OrdinalIgnoreCase) -and (Test-Path -LiteralPath $file -PathType Leaf)) {
      $ext = [System.IO.Path]::GetExtension($file).ToLower()
      $type = $mime[$ext]
      if (-not $type) { $type = 'application/octet-stream' }
      $res.ContentType = $type
      $res.Headers.Add('Cache-Control', 'no-store')
      $bytes = [System.IO.File]::ReadAllBytes($file)
    } else {
      $res.StatusCode = 404
      $bytes = [System.Text.Encoding]::UTF8.GetBytes('404')
    }
    $res.OutputStream.Write($bytes, 0, $bytes.Length)
  } catch {
    Write-Host $_
  } finally {
    $res.Close()
  }
}

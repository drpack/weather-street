$ErrorActionPreference = 'Stop'
Add-Type -AssemblyName System.Drawing
$root = Split-Path -Parent $PSScriptRoot
$source = [System.Drawing.Image]::FromFile((Join-Path $root 'assets/icon-512.png'))
try {
    foreach ($entry in @(@('mdpi',48,108),@('hdpi',72,162),@('xhdpi',96,216),@('xxhdpi',144,324),@('xxxhdpi',192,432))) {
        $directory = Join-Path $root ('android/app/src/main/res/mipmap-' + $entry[0])
        foreach ($kind in @('ic_launcher','ic_launcher_round','ic_launcher_foreground')) {
            $size = if ($kind -eq 'ic_launcher_foreground') { [int]$entry[2] } else { [int]$entry[1] }
            $bitmap = [System.Drawing.Bitmap]::new($size,$size)
            $graphics = [System.Drawing.Graphics]::FromImage($bitmap)
            $graphics.InterpolationMode = [System.Drawing.Drawing2D.InterpolationMode]::HighQualityBicubic
            $graphics.Clear([System.Drawing.Color]::Transparent)
            if ($kind -eq 'ic_launcher_foreground') {
                $inner = [int]($size * .72); $offset = [int](($size - $inner) / 2)
                $graphics.DrawImage($source,$offset,$offset,$inner,$inner)
            } else { $graphics.DrawImage($source,0,0,$size,$size) }
            $graphics.Dispose()
            $bitmap.Save((Join-Path $directory ($kind + '.png')),[System.Drawing.Imaging.ImageFormat]::Png)
            $bitmap.Dispose()
        }
    }
} finally { $source.Dispose() }

$ErrorActionPreference = 'Stop'
Add-Type -AssemblyName System.Drawing
[xml]$svg = Get-Content -Raw (Join-Path $PSScriptRoot 'assets/icon.svg')
$nodes = $svg.SelectNodes('//*[local-name()="path"]')
$canvas = [System.Drawing.Bitmap]::new(1024, 1024)
$graphics = [System.Drawing.Graphics]::FromImage($canvas)
$graphics.SmoothingMode = [System.Drawing.Drawing2D.SmoothingMode]::AntiAlias
$graphics.Clear([System.Drawing.Color]::Transparent)
$graphics.ScaleTransform(2, 2)
$rotation = [System.Drawing.Drawing2D.Matrix]::new()
$rotation.RotateAt(-12, [System.Drawing.PointF]::new(256, 256))
$scale = [System.Drawing.Drawing2D.Matrix]::new()
$scale.Translate(-256, -256, [System.Drawing.Drawing2D.MatrixOrder]::Append)
$scale.Scale(1.3, 1.3, [System.Drawing.Drawing2D.MatrixOrder]::Append)
$scale.Translate(256, 256, [System.Drawing.Drawing2D.MatrixOrder]::Append)
foreach ($node in $nodes) {
    $tokens = [regex]::Matches($node.GetAttribute('d'), '[MLCZ]|-?\d+(?:\.\d+)?') | ForEach-Object { $_.Value }
    $shape = [System.Drawing.Drawing2D.GraphicsPath]::new()
    $point = [System.Drawing.PointF]::new(0, 0)
    $i = 0
    while ($i -lt $tokens.Count) {
        $command = $tokens[$i]; $i++
        switch ($command) {
            'M' {
                $point = [System.Drawing.PointF]::new([float]$tokens[$i], [float]$tokens[$i+1]); $i += 2
                $shape.StartFigure()
            }
            'L' {
                $end = [System.Drawing.PointF]::new([float]$tokens[$i], [float]$tokens[$i+1]); $i += 2
                $shape.AddLine($point, $end); $point = $end
            }
            'C' {
                $a = [System.Drawing.PointF]::new([float]$tokens[$i], [float]$tokens[$i+1])
                $b = [System.Drawing.PointF]::new([float]$tokens[$i+2], [float]$tokens[$i+3])
                $end = [System.Drawing.PointF]::new([float]$tokens[$i+4], [float]$tokens[$i+5]); $i += 6
                $shape.AddBezier($point, $a, $b, $end); $point = $end
            }
            'Z' { $shape.CloseFigure() }
            default { throw "Unsupported SVG command $command" }
        }
    }
    $shape.Transform($scale)
    $shape.Transform($rotation)
    $fill = $node.GetAttribute('fill')
    if ($fill -and $fill -ne 'none') {
        $brush = [System.Drawing.SolidBrush]::new([System.Drawing.ColorTranslator]::FromHtml($fill))
        $graphics.FillPath($brush, $shape); $brush.Dispose()
    }
    $stroke = $node.GetAttribute('stroke')
    if ($stroke) {
        $pen = [System.Drawing.Pen]::new([System.Drawing.ColorTranslator]::FromHtml($stroke), [float]$node.GetAttribute('stroke-width'))
        $pen.LineJoin = [System.Drawing.Drawing2D.LineJoin]::Round
        $pen.StartCap = [System.Drawing.Drawing2D.LineCap]::Round
        $pen.EndCap = [System.Drawing.Drawing2D.LineCap]::Round
        $graphics.DrawPath($pen, $shape); $pen.Dispose()
    }
    $shape.Dispose()
}
$graphics.Dispose(); $rotation.Dispose(); $scale.Dispose()
foreach ($size in @(192, 512)) {
    $output = [System.Drawing.Bitmap]::new($size, $size)
    $draw = [System.Drawing.Graphics]::FromImage($output)
    $draw.InterpolationMode = [System.Drawing.Drawing2D.InterpolationMode]::HighQualityBicubic
    $draw.DrawImage($canvas, 0, 0, $size, $size)
    $draw.Dispose()
    $output.Save((Join-Path $PSScriptRoot "assets/icon-$size.png"), [System.Drawing.Imaging.ImageFormat]::Png)
    $output.Dispose()
}
$canvas.Dispose()

[CmdletBinding()]
param(
    [ValidateSet('Blender', 'Blender52', 'Krita', 'Rhubarb')]
    [string[]]$Tools = @('Blender', 'Blender52', 'Krita', 'Rhubarb')
)

$ErrorActionPreference = 'Stop'
$localRoot = Join-Path $PSScriptRoot 'runtime'
New-Item -ItemType Directory -Path $localRoot -Force | Out-Null
$packages = @(
    @{
        Tool = 'Blender'
        Name = 'blender-4.5.17'
        Url = 'https://download.blender.org/release/Blender4.5/blender-4.5.17-windows-x64.zip'
        TotalBytes = 398351060
        Sha256 = '282b9bfc14065d6341c0d70d83992f80bde09d99e0099bff260c94bbec93803d'
        Exe = 'blender-4.5.17-windows-x64/blender.exe'
    },
    @{
        Tool = 'Blender52'
        Name = 'blender-5.2.5'
        Url = 'https://download.blender.org/release/Blender5.2/blender-5.2.5-windows-x64.zip'
        TotalBytes = 405726688
        Sha256 = '1fad54a676c3bb08fdcb5a2ae1eaaf02f8c492af02bd5ca292bcdbb28b6bb29a'
        Exe = 'blender-5.2.5-windows-x64/blender.exe'
    },
    @{
        Tool = 'Krita'
        Name = 'krita-5.3.5'
        Url = 'https://download.kde.org/stable/krita/5.3.5/krita-x64-5.3.5.zip'
        TotalBytes = 227826063
        Sha256 = '9a14d5c6330516d803f8a67c7edde50a49261064ec1e0f8318c75f35dfcf3e50'
        Exe = 'krita-x64-5.3.5/bin/krita.exe'
    },
    @{
        Tool = 'Rhubarb'
        Name = 'rhubarb-1.14.0'
        Url = 'https://github.com/DanielSWolf/rhubarb-lip-sync/releases/download/v1.14.0/Rhubarb-Lip-Sync-1.14.0-Windows.zip'
        TotalBytes = 87374842
        Exe = 'Rhubarb-Lip-Sync-1.14.0-Windows/rhubarb.exe'
    }
)

foreach ($package in $packages) {
    if ($package.Tool -notin $Tools) { continue }
    $destination = Join-Path $localRoot $package.Name
    $exe = Join-Path $destination $package.Exe
    if (Test-Path -LiteralPath $exe -PathType Leaf) {
        Write-Output $exe
        continue
    }
    if (Test-Path -LiteralPath $destination) {
        throw "The installation folder is incomplete: $destination"
    }

    $stage = Join-Path $localRoot ('.stage-' + [guid]::NewGuid().ToString('N'))
    New-Item -ItemType Directory -Path $stage | Out-Null
    $archive = Join-Path $stage 'download.zip'
    $expanded = Join-Path $stage 'expanded'
    Write-Host "Downloading $($package.Name)"
    curl.exe --http1.1 --fail --location --silent --show-error --retry 2 --connect-timeout 15 --max-time 900 --speed-limit 1024 --speed-time 35 --output $archive $package.Url
    if ($LASTEXITCODE -ne 0) { throw "Download failed. Staging folder: $stage" }
    if ((Get-Item -LiteralPath $archive).Length -ne $package.TotalBytes) { throw "Unexpected ZIP size. Staging folder: $stage" }
    if ($package.Sha256 -and (Get-FileHash -LiteralPath $archive -Algorithm SHA256).Hash -ne $package.Sha256) {
        throw "SHA-256 mismatch. Staging folder: $stage"
    }

    New-Item -ItemType Directory -Path $expanded | Out-Null
    tar.exe -xf $archive -C $expanded
    if ($LASTEXITCODE -ne 0) { throw "Extraction failed. Staging folder: $stage" }
    if (!(Test-Path -LiteralPath (Join-Path $expanded $package.Exe) -PathType Leaf)) {
        throw "Expected executable missing. Staging folder: $stage"
    }
    Move-Item -LiteralPath $expanded -Destination $destination
    Remove-Item -LiteralPath $archive
    Remove-Item -LiteralPath $stage
    Write-Output $exe
}



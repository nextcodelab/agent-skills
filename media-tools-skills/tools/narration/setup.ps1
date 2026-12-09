param(
    [ValidateSet('Kokoro10', 'Kokoro11', 'Pocket', 'Piper', 'PiperLJSpeech', 'MetaTagalog', 'Runtime')]
    [Parameter(Mandatory)][string]$Component
)

$ErrorActionPreference = 'Stop'
$base = 'https://github.com/k2-fsa/sherpa-onnx/releases/download'
if ($Component -eq 'Runtime') {
    & (Join-Path $PSScriptRoot '..\python\setup-packages.ps1') -Component Narration
    return
}

function Save-PinnedFile([string]$Url, [string]$Path, [string]$Hash) {
    if (Test-Path -LiteralPath $Path) {
        if ((Get-FileHash -LiteralPath $Path).Hash -eq $Hash) { return }
        throw "Existing file failed verification: $Path"
    }
    $partial = "$Path.download"
    if (!(Test-Path -LiteralPath $partial) -or (Get-FileHash -LiteralPath $partial).Hash -ne $Hash) {
        & curl.exe --http1.1 --fail --location --silent --show-error --retry 2 --connect-timeout 15 --max-time 5400 --output $partial "$($Url)?request=$([DateTimeOffset]::UtcNow.ToUnixTimeSeconds())"
        if ($LASTEXITCODE -ne 0) { throw "Download failed: $Url" }
    }
    if ((Get-FileHash -LiteralPath $partial).Hash -ne $Hash) { throw "Download failed verification: $Url" }
    Move-Item -LiteralPath $partial -Destination $Path
}

if ($Component -eq 'MetaTagalog') {
    $directory = Join-Path $PSScriptRoot 'models\meta-mms-tagalog'
    $source = 'https://huggingface.co/Symmetris-labs/tts-mms/resolve/db31931381cdbd67379cce74410e8b33fe44aa99/tgl'
    New-Item -ItemType Directory -Path $directory -Force | Out-Null
    Save-PinnedFile "$source/tokens.txt" (Join-Path $directory 'tokens.txt') '5f4883ec7ba2128b7467cda01aa875d02bee8d600dc5822843216d8a14224ab0'
    Save-PinnedFile "$source/model.onnx" (Join-Path $directory 'model.onnx') '13d8569af7a1cb3eaf94d3019b9353b57e6096c1c40839709c28626ebfccb64a'
    Write-Output "Installed and verified: $directory"
    return
}

$package = switch ($Component) {
    Kokoro10 { @{
        Name = 'kokoro-multi-lang-v1_0'; Release = 'tts-models'; Folder = 'models'
        Hash = '60703707bc05ccd48d60e1eb723f38b07d6e474795a0b6a588d7220400e0f7a4'; Check = 'model.onnx'
    } }
    Kokoro11 { @{
        Name = 'kokoro-multi-lang-v1_1'; Release = 'tts-models'; Folder = 'models'
        Hash = 'b78e1ac42b852e839cceaafbe88f66806bf5860992d1d7b9a3f2ad1198427aed'; Check = 'model.onnx'
    } }
    Piper { @{
        Name = 'vits-piper-en_US-libritts-high'; Release = 'tts-models'; Folder = 'models'
        Hash = 'd9d35056703fd38ed38e95c202a50f603fefdc8a92a7b6332c4f1a41616eac72'; Check = 'en_US-libritts-high.onnx'
    } }
    PiperLJSpeech { @{
        Name = 'vits-piper-en_US-ljspeech-high'; Release = 'tts-models'; Folder = 'models'
        Hash = '00c6408d2409050312193b0d40ae07fde28af7d3d45a56efcc55440db516b935'; Check = 'en_US-ljspeech-high.onnx'
    } }
    Pocket { @{
        Name = 'sherpa-onnx-pocket-tts-2026-01-26'; Release = 'tts-models'; Folder = 'models'
        Hash = 'cb2eab02aa70db813129d6d601cd5134ab0fcf55b557d0ee12460f2332200321'; Check = 'lm_main.onnx'
    } }
}
$parent = Join-Path $PSScriptRoot $package.Folder
$installed = Join-Path $parent $package.Name
if (Test-Path -LiteralPath (Join-Path $installed $package.Check) -PathType Leaf) {
    Write-Output "Already installed: $installed"
    exit
}

New-Item -ItemType Directory -Path $parent -Force | Out-Null
$archive = Join-Path $parent ($package.Name + '.tar.bz2.download')
$stage = Join-Path $parent ('.stage-' + $package.Name + '-' + [Guid]::NewGuid().ToString('N'))
$url = "$base/$($package.Release)/$($package.Name).tar.bz2"
if (!(Test-Path -LiteralPath $archive) -or (Get-FileHash -LiteralPath $archive -Algorithm SHA256).Hash -ne $package.Hash) {
    & curl.exe --http1.1 --fail --location --silent --show-error --retry 2 --connect-timeout 15 --speed-limit 16384 --speed-time 25 --max-time 5400 --output $archive "$($url)?request=$([DateTimeOffset]::UtcNow.ToUnixTimeSeconds())"
    if ($LASTEXITCODE -ne 0) { throw "Download failed: $url" }
}
if ((Get-FileHash -LiteralPath $archive -Algorithm SHA256).Hash -ne $package.Hash) {
    throw "SHA-256 mismatch: $archive"
}
New-Item -ItemType Directory -Path $stage | Out-Null
& tar.exe -xf $archive -C $stage
if ($LASTEXITCODE -ne 0) { throw "Extraction failed: $archive" }
$extracted = Join-Path $stage $package.Name
if (!(Test-Path -LiteralPath (Join-Path $extracted $package.Check) -PathType Leaf)) {
    throw "Expected file missing from extracted package: $($package.Check)"
}
if (Test-Path -LiteralPath $installed) { throw "Installation folder already exists: $installed" }
Move-Item -LiteralPath $extracted -Destination $installed
Remove-Item -LiteralPath $archive, $stage
Write-Output "Installed and verified: $installed"


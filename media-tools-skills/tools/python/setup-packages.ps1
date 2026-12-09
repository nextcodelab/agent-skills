param(
    [Parameter(Mandatory)][ValidateSet('Graphify', 'Narration', 'Production')][string]$Component
)

$ErrorActionPreference = 'Stop'
$python = Join-Path $PSScriptRoot '3.12.10-embed-amd64\python.exe'
$packages = Join-Path $PSScriptRoot 'packages'
$target = Join-Path $packages $Component.ToLowerInvariant()
$dependency = switch ($Component) {
    Graphify { @{ Pip = 'graphifyy==0.9.106'; Module = 'graphify' } }
    Narration { @{
        Pip = @(
            'sherpa-onnx==2.0.3',
            'https://github.com/csukuangfj/piper-phonemize/releases/download/v1.5.9/piper_phonemize-1.5.9-cp312-cp312-win_amd64.whl#sha256=539277e3dec9fd665be6faf67cfe3eb6cedad54fbde50a108fa13ff25869d434'
        )
        Module = 'sherpa_onnx,piper_phonemize'
    } }
    Production { @{ Pip = @('--no-deps', '-r', (Join-Path $PSScriptRoot 'production-requirements.txt')); Module = 'cv2,av,scipy,soundfile,pyloudnorm,pysubs2,scenedetect,matplotlib,moviepy,PIL' } }
}
$probe = 'import importlib,sys; sys.path.insert(0,sys.argv[1]); [importlib.import_module(module) for module in sys.argv[2].split(",")]'
$installArgs = $dependency.Pip
if (Test-Path -LiteralPath $target) {
    & $python -B -c $probe $target $dependency.Module
    if ($LASTEXITCODE -ne 0) { throw "The existing $Component runtime failed to import from $target" }
    Write-Output "Already installed: $target"
    return
}

New-Item -ItemType Directory -Path $packages -Force | Out-Null
$wheel = Join-Path $packages 'pip-25.3-py3-none-any.whl'
$hash = '9655943313a94722b7774661c21049070f6bbb0a1516bf02f7c8d5d9201514cd'
if (!(Test-Path -LiteralPath $wheel) -or (Get-FileHash -LiteralPath $wheel).Hash -ne $hash) {
    $url = 'https://files.pythonhosted.org/packages/44/3c/d717024885424591d5376220b5e836c2d5293ce2011523c9de23ff7bf068/pip-25.3-py3-none-any.whl'
    & curl.exe --http1.1 --fail --silent --show-error --retry 2 --max-time 240 --output $wheel $url
    if ($LASTEXITCODE -ne 0 -or (Get-FileHash -LiteralPath $wheel).Hash -ne $hash) {
        throw 'The pip bootstrap download failed verification.'
    }
}
$stage = Join-Path $packages ('.stage-' + $Component + '-' + [Guid]::NewGuid().ToString('N'))
$bootstrap = 'import runpy,sys; sys.path.insert(0,sys.argv.pop(1)); runpy.run_module("pip",run_name="__main__",alter_sys=True)'
& $python -B -c $bootstrap $wheel --disable-pip-version-check install --no-cache-dir --only-binary=:all: --target $stage @installArgs
if ($LASTEXITCODE -ne 0) { throw "Installation failed: $($dependency.Pip)" }
& $python -B -c $probe $stage $dependency.Module
if ($LASTEXITCODE -ne 0) { throw "Import check failed: $($dependency.Module)" }
if (Test-Path -LiteralPath $target) { throw "Another setup created $target" }
Move-Item -LiteralPath $stage -Destination $target
Write-Output "Installed: $target"


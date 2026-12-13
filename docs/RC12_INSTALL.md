# RC12 | Install beside RC11

Keep the working RC11 code, data, browser origin and credentials unchanged. RC12 uses **http://127.0.0.1:8112/** and its own private ledger. This separates the PWA cache and browser save. The old session and saved copy do not migrate. Use the same browser profile, exact address and data folder each time you return to RC12.

Use the source ZIP supplied with the release. The independently packaged GitHub Actions artifact has its own archive digest and the same source layout. Compare each only to its own SHA-256. Save it in Downloads as `Sahaya_Vaani_RC12.zip`. Compare the SHA-256 printed below with the release digest before extracting. Stop if the digest differs. GitHub’s separate Code download uses a different archive layout and checksum.

Use the installed Node.js 22.8 or later, npm and the same server-side model settings where they work. No new runtime library or subscription is required. Use synthetic evidence only. Install in the user’s private home folder. Do not serve API keys in the browser, paste them into commands, upload an environment file, or project the terminal while configuring it.

## Galaxy A15 | Termux and Chrome

In Termux use Bash. Only if storage access or the packages are missing, run `termux-setup-storage`, allow storage, and run `pkg install nodejs-lts unzip coreutils`.

```bash
node --version
zip="$HOME/storage/downloads/Sahaya_Vaani_RC12.zip"
sha256sum "$zip"
```

After comparing the digest, run this in the same shell. Each installation uses a new directory.

```bash
umask 077
mkdir -p "$HOME/sahaya-releases"
rc="$(mktemp -d "$HOME/sahaya-releases/rc12.XXXXXX")" &&
unzip -q "$zip" -d "$rc" &&
cd "$rc/sahaya-vaani-rc12" &&
npm ci --prefer-offline --omit=dev --ignore-scripts --no-audit --no-fund &&
export SAHAYA_DEMO_DIR="$HOME/.sahaya-vaani-rc12/data" &&
node eval/check-demo-storage.mjs &&
printf '%s\n' "$PWD" > "$HOME/.sahaya-vaani-rc12-app-path"
```

Expect RC12 receipt publication and reload, plus disposable pension key reload, to pass. The RC9 hard-link line may report a permission problem. RC12 does not use hard links. Stop if either RC12 check fails. Optional key-free verification in the same shell is `PREVIEW_PORT=8112 npm run preview`. Open **http://127.0.0.1:8112/** and choose assisted text. Stop the preview with Ctrl+C before cloud mode.

Start or restart the real local server in Termux. Existing environment variables are retained. Enter an existing key only at the hidden local prompt when absent.

```bash
cd "$(cat "$HOME/.sahaya-vaani-rc12-app-path")" &&
export SAHAYA_DEMO_DIR="$HOME/.sahaya-vaani-rc12/data"
if [ -z "${SARVAM_API_KEY:-}" ]; then
  read -rsp 'Existing Sarvam key (hidden) ' SARVAM_API_KEY
  printf '\n'
fi
if [ -z "${GEMINI_API_KEY:-}" ]; then
  read -rsp 'Existing Gemini key (hidden) ' GEMINI_API_KEY
  printf '\n'
fi
export SARVAM_API_KEY GEMINI_API_KEY
export GEMINI_CONVERSATION_MODEL="${GEMINI_CONVERSATION_MODEL:-${GEMINI_MODEL:-gemini-3.5-flash-lite}}"
export GEMINI_VISION_MODEL="${GEMINI_VISION_MODEL:-${GEMINI_MODEL:-gemini-3.5-flash-lite}}"
export SARVAM_TTS_MODEL='bulbul:v4-flash'
export SARVAM_TTS_SPEAKER_TE='kavitha_te_conversation'
export SARVAM_TTS_PACE='1.00' SARVAM_TTS_PREPROCESS=true
test -f public/guided-camera.js && HOST=127.0.0.1 PORT=8112 npm start
```

Keep Termux running in the background and Chrome in the foreground. If Android pauses the server, return to Termux, check the process and restart with the same folder and variables. Switching apps stops voice capture and closes the guided preview.

## Windows | PowerShell and Chrome or Edge

Use a regular PowerShell window. The commands use `npm.cmd` so a local PowerShell script policy need not change.

```powershell
node --version
$zip = Join-Path $HOME 'Downloads\Sahaya_Vaani_RC12.zip'
Get-FileHash -Algorithm SHA256 -LiteralPath $zip
```

After comparing the digest, in the same window run the following.

```powershell
$ErrorActionPreference = 'Stop'
$root = Join-Path $env:LOCALAPPDATA 'SahayaVaani\RC12'
$release = Join-Path $root ([guid]::NewGuid().ToString('N'))
New-Item -ItemType Directory -Force -Path $release | Out-Null
Expand-Archive -LiteralPath $zip -DestinationPath $release
$app = Join-Path $release 'sahaya-vaani-rc12'
Set-Location -LiteralPath $app
npm.cmd ci --prefer-offline --omit=dev --ignore-scripts --no-audit --no-fund
if ($LASTEXITCODE -ne 0) { throw 'Dependency install failed' }
$env:SAHAYA_DEMO_DIR = Join-Path $root 'data'
node eval/check-demo-storage.mjs
if ($LASTEXITCODE -ne 0) { throw 'Storage check failed' }
Set-Content -Encoding UTF8 -LiteralPath (Join-Path $root 'app-path.txt') -Value $app
```

Expect the Windows directory-sync warning along with both RC12 passes. The receipt file is flushed and its directory is published by rename. A sudden power loss can lose a newly published entry because Windows directory sync is skipped. Optional key-free check in this window is `$env:PREVIEW_PORT='8112'`, followed by `npm.cmd run preview`. Stop the preview with Ctrl+C before cloud mode.

Start or restart in PowerShell. The private prompts do not echo keys. Node receives them only in the process environment.

```powershell
$ErrorActionPreference = 'Stop'
$root = Join-Path $env:LOCALAPPDATA 'SahayaVaani\RC12'
Set-Location -LiteralPath (Get-Content -LiteralPath (Join-Path $root 'app-path.txt') -First 1)
$env:SAHAYA_DEMO_DIR = Join-Path $root 'data'
if (-not $env:SARVAM_API_KEY) {
  $secure = Read-Host 'Existing Sarvam key' -AsSecureString
  $env:SARVAM_API_KEY = [System.Net.NetworkCredential]::new('', $secure).Password
  $secure.Dispose()
}
if (-not $env:GEMINI_API_KEY) {
  $secure = Read-Host 'Existing Gemini key' -AsSecureString
  $env:GEMINI_API_KEY = [System.Net.NetworkCredential]::new('', $secure).Password
  $secure.Dispose()
}
$model = if ($env:GEMINI_MODEL) { $env:GEMINI_MODEL } else { 'gemini-3.5-flash-lite' }
if (-not $env:GEMINI_CONVERSATION_MODEL) { $env:GEMINI_CONVERSATION_MODEL = $model }
if (-not $env:GEMINI_VISION_MODEL) { $env:GEMINI_VISION_MODEL = $model }
$env:SARVAM_TTS_MODEL = 'bulbul:v4-flash'
$env:SARVAM_TTS_SPEAKER_TE = 'kavitha_te_conversation'
$env:SARVAM_TTS_PACE = '1.00'
$env:SARVAM_TTS_PREPROCESS = 'true'
$env:HOST = '127.0.0.1'
$env:PORT = '8112'
npm.cmd start
```

## Phone or laptop preflight

1. Use **http://127.0.0.1:8112/api/config**. Check `release` is RC12. For the cloud demo expect `contextual`, `sarvam` and `vision` to be true. These only indicate configuration. Only a real turn and photo prove authorization and provider availability.
2. Open **http://127.0.0.1:8112/**. Start a cloud session and speak about the electricity bill. Allow microphone access. The camera permission is separate, after **Start guided camera**. Do not access a laptop server via a LAN address from the phone. Run the server on the device being tested.
3. Run the [short acceptance checklist](RC12_GATE.md). If npm cannot reach its registry, retry the install with `--offline` in place of `--prefer-offline` only if the RC11 packages are cached. Do not delete the working RC11 install or install unrelated packages during the demo.

## Rollback

Stop RC12 with Ctrl+C. Use the preserved RC11 terminal, original private data path, and original address. If that server is still running simply reopen it. For the earlier standard Termux install the following works in a shell with your existing variables.

```bash
cd "$(cat "$HOME/.sahaya-vaani-rc11-app-path")" &&
SAHAYA_DEMO_DIR="$HOME/.sahaya-vaani-rc11/data" HOST=127.0.0.1 PORT=8111 npm start
```

On Windows return to the original RC11 window, or use the [RC11 PowerShell restart block](RC11_INSTALL.md) with its existing credentials. On either device the rollback checkpoint is `296e3e5bcc7c78f9c28851dace62ad6845b08b07`. Use its original port and folder. Saved copies and DEMO references belong to the installation that created them.

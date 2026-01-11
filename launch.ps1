# Unset ELECTRON_RUN_AS_NODE to allow Electron to load properly
$env:ELECTRON_RUN_AS_NODE = $null
Remove-Item Env:ELECTRON_RUN_AS_NODE -ErrorAction SilentlyContinue

# Launch Electron
& "$PSScriptRoot\node_modules\.bin\electron.cmd" .

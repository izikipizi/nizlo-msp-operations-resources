[pscustomobject]@{
  Executable = [Diagnostics.Process]::GetCurrentProcess().ProcessName
  Edition = $PSVersionTable.PSEdition
  Version = $PSVersionTable.PSVersion.ToString()
  Is64BitProcess = [Environment]::Is64BitProcess
} | ConvertTo-Json -Compress

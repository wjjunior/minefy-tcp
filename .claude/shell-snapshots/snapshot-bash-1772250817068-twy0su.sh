# Snapshot file
# Unset all aliases to avoid conflicts with functions
unalias -a 2>/dev/null || true
shopt -s expand_aliases
# Check for rg availability
if ! (unalias rg 2>/dev/null; command -v rg) >/dev/null 2>&1; then
  alias rg='/data/.local/share/claude/versions/2.1.62 --ripgrep'
fi
export PATH=/data/.local/bin\:/data/bin\:/data/linuxbrew/.linuxbrew/bin\:/data/.local/bin\:/usr/local/bin\:/home/linuxbrew/.linuxbrew/bin\:/home/linuxbrew/.linuxbrew/sbin\:/data/.local/bin\:/data/.local/share/pnpm\:/usr/bin\:/bin\:/data/.npm-global/bin\:/data/linuxbrew/.linuxbrew/bin\:/data/linuxbrew/.linuxbrew/sbin\:/usr/local/sbin\:/usr/sbin\:/sbin

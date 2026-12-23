#!/usr/bin/env bash
# Barra o que não pode entrar em um repositório público. Uso: higiene.sh [base]
#   base: commit a partir do qual os commits são conferidos (padrão: o upstream da branch).
set -uo pipefail
cd "$(git rev-parse --show-toplevel)"
falhas=0
falha() { echo "FALHA: $1"; falhas=1; }
git() { command git -c core.quotepath=off "$@"; } # nome com acento sairia entre aspas

# 0. Commits conferidos. Branch nova chega da CI com base zerada: vale o que falta na main.
base=${1:-$(git rev-parse -q --verify '@{upstream}' || true)}
if [ -z "$base" ] || ! git cat-file -e "$base^{commit}" 2>/dev/null; then
  base=$(git merge-base origin/main HEAD 2>/dev/null || true)
fi
if [ -z "$base" ]; then
  falha "sem base para conferir os commits: informe uma"
  exit 1
fi
faixa="$base..HEAD"
commits=$(git rev-list "$faixa")

# 1. Arquivos que nunca são versionados, nem em um commit do meio do caminho.
proibidos=$({ git ls-files; for c in $commits; do git show --format= --name-only --diff-filter=AMR "$c"; done; } | sort -u |
  grep -iE '(^|/)\.env|\.(pem|key|p8|p12|pfx|csv|xlsx)$|(^|/)id_(rsa|ecdsa|ed25519)$|(^|/)(pnpm-lock\.yaml|yarn\.lock|settings\.local\.json)$|\.(log|tmp|bak|orig)$' |
  grep -vE '(^|/)\.env\.example$')
[ -n "$proibidos" ] && falha "arquivo que não deve ser versionado: $(echo "$proibidos" | tr '\n' ' ')"

# Texto em UTF-16 conta como binário, e a busca abaixo não o leria.
ilegiveis=$(git ls-files --eol | grep '^i/-text' | cut -f2 | grep -viE '\.(png|jpe?g|webp|ico|woff2?)$')
[ -n "$ilegiveis" ] && falha "arquivo binário ou em UTF-16, que a varredura não lê: $(echo "$ilegiveis" | tr '\n' ' ')"

# 2. Conteúdo com cara de segredo ou de máquina local. Lista só o arquivo e a linha, ou o
#    commit, sem imprimir o valor: o log da CI é público.
padroes=(
  'eyJ[A-Za-z0-9_-]{20,}\.[A-Za-z0-9_-]{20,}'          # JWT, inclusive as chaves do Supabase
  'sb_(secret|publishable)_[A-Za-z0-9_-]{10,}'
  'sbp_[0-9a-f]{40}'                                   # token pessoal do Supabase
  'postgres(ql)?://[^:/@<[:space:]]+:[^@<[:space:]]+@' # conexão com senha
  '(gh[pousr]_[A-Za-z0-9]{30,}|github_pat_[A-Za-z0-9_]{30,})'
  'AKIA[0-9A-Z]{16}'
  'AIza[0-9A-Za-z_-]{35}'
  'GOCSPX-[A-Za-z0-9_-]{20,}'
  'sk-[A-Za-z0-9_-]{24,}'
  'BEGIN [A-Z ]*PRIVATE KEY'
  'https://[a-z]{20}\.supabase\.co'                    # referência de um projeto real
  '([A-Za-z]:(\\|/)+Users(\\|/)+[A-Za-z0-9]|/(home|Users)/[A-Za-z][A-Za-z0-9._-]+/|[A-Za-z]--Users-[A-Za-z0-9])'
)
onde=(. ':!*package-lock.json' ':!.github/scripts/higiene.sh')
for padrao in "${padroes[@]}"; do
  achados=$(git grep -InE -e "$padrao" -- "${onde[@]}" | cut -d: -f1,2)
  [ -n "$achados" ] && falha "conteúdo proibido em: $(echo "$achados" | tr '\n' ' ')"
done
# Apagar em um commit seguinte não tira o valor do histórico publicado.
todos=$(IFS='|'; echo "${padroes[*]}")
for c in $commits; do
  git show --format= --unified=0 "$c" -- "${onde[@]}" | grep -aE '^\+' | grep -aqE -e "$todos" &&
    falha "conteúdo proibido adicionado no commit ${c:0:7}"
done

# 3. Mensagens de commit sem crédito a ferramenta ou modelo (AGENTS.md).
autoria=$(git log --format=%B "$faixa" | grep -icE '^co-authored-by:|generated (with|by) .*(claude|copilot|gpt|cursor|gemini|codex)|^signed-off-by:.*(claude|copilot|gpt|cursor|gemini|codex|anthropic|openai|bot)')
[ "$autoria" -gt 0 ] && falha "$autoria linha(s) de autoria de IA em commits de $faixa"

[ "$falhas" -eq 0 ] && echo "Higiene ok ($(echo "$commits" | grep -c .) commits em $faixa)."
exit "$falhas"

#!/usr/bin/env bash
# Barra o que não pode entrar em um repositório público. Uso: higiene.sh [base]
#   base: commit a partir do qual as mensagens são conferidas (padrão: o upstream da branch).
set -uo pipefail
cd "$(git rev-parse --show-toplevel)"
falhas=0
falha() { echo "FALHA: $1"; falhas=1; }

# 1. Arquivos que nunca são versionados.
proibidos=$(git ls-files | grep -E '(^|/)\.env|\.(pem|key|p8|pfx)$|(^|/)(pnpm-lock\.yaml|yarn\.lock|settings\.local\.json)$|\.(log|tmp|bak|orig)$' | grep -vE '(^|/)\.env\.example$')
[ -n "$proibidos" ] && falha "arquivo que não deve ser versionado: $proibidos"

# 2. Conteúdo com cara de segredo ou de máquina local. Lista só o arquivo e a linha, sem
#    imprimir o valor: o log da CI é público.
padroes=(
  'eyJ[A-Za-z0-9_-]{20,}\.[A-Za-z0-9_-]{20,}'          # JWT, inclusive as chaves do Supabase
  'sb_(secret|publishable)_[A-Za-z0-9_-]{10,}'
  '(gh[pousr]_[A-Za-z0-9]{30,}|github_pat_[A-Za-z0-9_]{30,})'
  'AKIA[0-9A-Z]{16}'
  'GOCSPX-[A-Za-z0-9_-]{20,}'
  'sk-[A-Za-z0-9_-]{24,}'
  'BEGIN [A-Z ]*PRIVATE KEY'
  'https://[a-z]{20}\.supabase\.co'                    # referência de um projeto real
  '([A-Za-z]:(\\|/)+Users(\\|/)+[A-Za-z0-9]|/(home|Users)/[a-z][A-Za-z0-9._-]+/)'
)
for padrao in "${padroes[@]}"; do
  achados=$(git grep -InE -e "$padrao" -- . ':!*package-lock.json' ':!.github/scripts/higiene.sh' | cut -d: -f1,2)
  [ -n "$achados" ] && falha "conteúdo proibido em: $(echo "$achados" | tr '\n' ' ')"
done

# 3. Mensagens de commit sem crédito a ferramenta ou modelo (AGENTS.md).
base=${1:-$(git rev-parse -q --verify '@{upstream}' || true)}
if [ -n "$base" ] && git cat-file -e "$base^{commit}" 2>/dev/null; then faixa="$base..HEAD"; else faixa="-1"; fi
autoria=$(git log --format='%h%n%B' "$faixa" | grep -icE '^co-authored-by:|generated (with|by) .*(claude|copilot|gpt|cursor|gemini|codex)|^signed-off-by:.*(claude|copilot|gpt|cursor|gemini|codex|anthropic|openai|bot)')
[ "$autoria" -gt 0 ] && falha "$autoria linha(s) de autoria de IA em commits de $faixa"

[ "$falhas" -eq 0 ] && echo "Higiene ok (commits conferidos: $faixa)."
exit "$falhas"

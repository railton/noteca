#!/bin/sh
set -eu
cd "$(dirname "$0")/.."
target=all
case "${1:-}" in
    linux|windows|all|check) target=$1; shift ;;
    -h|--help) echo "Uso: $0 [all|linux|windows|check] [opções do docker buildx bake]"; exit 0 ;;
    ""|-*) ;;
    *) echo "Alvo desconhecido. Use all, linux, windows ou check." >&2; exit 2 ;;
esac
if ! docker buildx version >/dev/null 2>&1; then
    echo "Instale Docker com o plugin Buildx." >&2
    exit 1
fi
if [ "$target" = check ]; then
    for arg in "$@"; do
        case "$arg" in
            --print|--print=true|--list|--list=*) exec docker buildx bake check "$@" ;;
        esac
    done
    # O container conclui mesmo com falha no Playwright para exportar os
    # relatórios; o resultado real fica em e2e-exit-code.
    rm -f artifacts/check/test-results/e2e-exit-code
    docker buildx bake check "$@"
    status=$(cat artifacts/check/test-results/e2e-exit-code 2>/dev/null || echo 1)
    if [ "$status" != 0 ]; then
        echo "Playwright falhou (código $status); relatórios em artifacts/check/test-results/" >&2
        exit 1
    fi
    exit 0
fi
if [ "$target" != all ]; then
    exec docker buildx bake "$target" "$@"
fi

# Preserve a single JSON document for callers inspecting the build plan.
for arg in "$@"; do
    case "$arg" in
        --print|--print=true|--list|--list=*) exec docker buildx bake all "$@" ;;
    esac
done

# Separate solves so a failed target cannot cancel the other export.
linux=0
windows=0
echo "Compilando Linux..."
docker buildx bake linux "$@" || linux=$?
echo "Compilando Windows..."
docker buildx bake windows "$@" || windows=$?

summary() {
    if [ "$2" -eq 0 ]; then
        printf '%s concluído em build/%s/\n' "$1" "$1"
    else
        printf 'Falha em %s (código %s)\n' "$1" "$2" >&2
    fi
}
summary linux "$linux"
summary windows "$windows"
if [ "$linux" -ne 0 ]; then exit "$linux"; fi
exit "$windows"

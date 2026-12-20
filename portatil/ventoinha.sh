#!/usr/bin/env bash
# Ventoinha no máximo durante uns segundos (Lenovo com ideapad_laptop).
# Uso: ventoinha.sh [segundos=10]
set -euo pipefail

seg=${1:-10}
[[ $seg =~ ^[1-9][0-9]*$ ]] || { echo "Uso: ventoinha.sh [segundos]" >&2; exit 1; }

# escrever no fan_mode precisa de root
(( EUID == 0 )) || exec sudo -- "$(realpath "$0")" "$seg"

modo=$(echo /sys/bus/platform/drivers/ideapad_acpi/VPC*/fan_mode)
[[ -w $modo ]] || { echo "Este portátil não tem fan_mode" >&2; exit 1; }

# 2 = limpeza de pó (máximo), 1 = normal. Repõe também com Ctrl+C.
trap 'echo 1 > "$modo"; echo "Ventoinha em modo normal"' EXIT
trap 'exit 130' INT TERM
echo 2 > "$modo"
echo "Ventoinha no máximo durante ${seg}s"
sleep "$seg"

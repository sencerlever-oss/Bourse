#!/bin/bash
# planche.sh sortie vue... : colle plusieurs captures côte à côte
o=$1; shift; cd "$(dirname "$0")/vues"; convert $(printf '%s.png ' "$@") -resize 380x +append "$o"

#!/bin/bash
# Shrinks the ground scans (public/tex/*/*.jpg) and the plant normal maps (public/models/flora/n_*.webp) to AVIF, 4:4:4 so that normals keep their direction, and removes the big originals. Run it after new ones were made. Needs avifenc and dwebp.
set -e; cd "$(dirname "$0")/../public"
one() { case $1 in *.webp) p=$(mktemp).png; dwebp -quiet "$1" -o "$p"; q=88;; *) p=$1; q=78; [[ $1 == *nor.jpg ]] && q=86;; esac; avifenc -q $q -y 444 -s 4 -j 2 "$p" "${1%.*}.avif" > /dev/null && rm "$1"; }
export -f one; ls tex/*/*.jpg models/flora/n_*.webp 2> /dev/null | xargs -P 4 -I{} bash -c 'one {}'

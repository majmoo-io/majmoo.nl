set -eu

# Give only empty volumes a new owner. Legacy objects belong to root.
contents=$(ls -A /data)
if [ -z "$contents" ]; then
  chown 1000:1000 /data
fi
exec chroot --userspec="$(stat -c '%u:%g' /data)" / silo server /data

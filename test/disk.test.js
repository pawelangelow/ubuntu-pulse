import { test } from 'node:test';
import assert from 'node:assert/strict';
import { parseMounts } from '../src/collectors/disk.js';

test('parseMounts keeps real filesystems and dedupes devices', () => {
  const text = `sysfs /sys sysfs rw 0 0
proc /proc proc rw 0 0
/dev/mapper/ubuntu--vg-ubuntu--lv / ext4 rw,relatime 0 0
tmpfs /run tmpfs rw 0 0
/dev/loop0 /snap/core22/1 squashfs ro 0 0
/dev/nvme0n1p2 /boot ext4 rw 0 0
/dev/nvme0n1p1 /boot/efi vfat rw 0 0
/dev/mapper/ubuntu--vg-ubuntu--lv /var/lib/docker/bind ext4 rw 0 0
/dev/sdb1 /mnt/my\\040disk ext4 rw 0 0
overlay /var/lib/docker/overlay2/x/merged overlay rw 0 0`;
  assert.deepEqual(
    parseMounts(text).map((m) => m.mountpoint),
    ['/', '/boot', '/boot/efi', '/mnt/my disk'],
  );
});

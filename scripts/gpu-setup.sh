set -eu
export DEBIAN_FRONTEND=noninteractive
apt-get update -qq
apt-get install -y --no-install-recommends xz-utils libx11-6 libxrender1 libxi6 libxxf86vm1 libxfixes3 libxkbcommon0 libxext6 libsm6 libgl1 libegl1 libxrandr2 libxinerama1 libxcursor1 libgomp1 libpulse0
base=https://download.blender.org/release/Blender5.2
file=blender-5.2.6-linux-x64.tar.xz
curl --retry 3 -fsSL -o "$file" "$base/$file"
curl -fsSL "$base/blender-5.2.6.sha256" | grep "$file" | sha256sum -c -
tar -xf "$file"
ln -sfn blender-5.2.6-linux-x64/blender blender
./blender -b -t 4 --factory-startup --python-expr "import bpy; p=bpy.context.preferences.addons['cycles'].preferences; p.compute_device_type='OPTIX'; p.get_devices(); print([(d.name,d.type) for d in p.devices])"

# Data of the 3D model

Five steps that turn open data into `public/model/` and
`lib/model/places.generated.ts`. They are run by hand, not by the build, when a
garden is added or the city should be refreshed. Sources and licences are in
[`docs/3d-model.md`](../../docs/3d-model.md).

```sh
python3 -m venv /tmp/prague/v
/tmp/prague/v/bin/pip install numpy pillow scipy shapely pyarrow fsspec aiohttp
cd /tmp/prague                 # an empty folder outside the repository; about 100 MB
for step in 1_fetch_map 2_fetch_heights 3_buildings 4_masks 5_model; do
  v/bin/python <repository>/scripts/prague-model/$step.py
done
```

Then format the generated file (`npm run format`), build, and take the still
pictures again: `node scripts/build-model-stills.mjs`. The Overture release is
the constant `R` in `1_fetch_map.py`; old releases are removed after a while,
so a refresh starts by raising it. The same input gives the same files, byte
for byte.

`*.zpm` is gzip over little-endian arrays; `components/model/scene/data.ts`
reads it: a header, heights in 5 cm steps as differences, one byte of plants per
point, trees, then buildings (place, size, turn, height).
